import calendar
from collections import defaultdict
from datetime import date, datetime
from decimal import Decimal
import json
import logging
import sys
import threading
from urllib.error import URLError
from urllib.request import Request, urlopen

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Q, Sum
from django.db.models.functions import Coalesce
from rest_framework.exceptions import ValidationError

from .models import (
    Ambiente,
    Departamento,
    DisponibilidadAmbiente,
    DisponibilidadDocente,
    Docente,
    DocenteResultado,
    EstadoGeneral,
    EstadoSesion,
    Ficha,
    Municipio,
    ProgramacionSesion,
    RestriccionDocente,
    RolUsuario,
    SesionDocente,
    SesionResultado,
)

logger = logging.getLogger(__name__)

API_COLOMBIA_DEPARTAMENTOS_URL = "https://api-colombia.com/api/v1/Department"
API_COLOMBIA_MUNICIPIOS_URL = "https://api-colombia.com/api/v1/City"
_UBICACIONES_LOCK = threading.Lock()


class ErrorSincronizacionUbicacion(Exception):
    pass


def calcular_duracion_horas(fecha, hora_inicio, hora_fin) -> Decimal:
    if hora_fin <= hora_inicio:
        raise ValidationError({"hora_fin": "La hora de fin debe ser mayor a la hora de inicio."})
    segundos = Decimal(
        str((datetime.combine(fecha, hora_fin) - datetime.combine(fecha, hora_inicio)).total_seconds())
    )
    return (segundos / Decimal("3600")).quantize(Decimal("0.01"))


def _verificar_franjas_docente(docente, franjas, jornada, hora_inicio, hora_fin):
    if not franjas:
        return
    bloqueada = next(
        (f for f in franjas if not f.disponible and f.hora_inicio < hora_fin and f.hora_fin > hora_inicio),
        None,
    )
    if bloqueada:
        raise ValidationError(
            {
                "docentes": (
                    f"El docente {docente} marco no disponibilidad el dia seleccionado "
                    f"entre {bloqueada.hora_inicio:%H:%M} y {bloqueada.hora_fin:%H:%M}."
                )
            }
        )
    disponibles = [f for f in franjas if f.disponible and f.jornada == jornada]
    if disponibles and not any(
        f.hora_inicio <= hora_inicio and f.hora_fin >= hora_fin for f in disponibles
    ):
        raise ValidationError(
            {
                "docentes": (
                    f"El docente {docente} no tiene franja de disponibilidad activa que cubra "
                    f"{hora_inicio:%H:%M}-{hora_fin:%H:%M} en jornada {jornada}."
                )
            }
        )


def _verificar_disponibilidad_ambiente(ambiente, dia_semana, jornada, hora_inicio, hora_fin):
    franjas = list(
        DisponibilidadAmbiente.objects.filter(ambiente=ambiente, dia_semana=dia_semana)
    )
    if not franjas:
        return
    bloqueada = next(
        (f for f in franjas if not f.disponible and f.hora_inicio < hora_fin and f.hora_fin > hora_inicio),
        None,
    )
    if bloqueada:
        raise ValidationError(
            {
                "ambiente": (
                    f"El ambiente {ambiente} no esta disponible entre "
                    f"{bloqueada.hora_inicio:%H:%M} y {bloqueada.hora_fin:%H:%M}."
                )
            }
        )
    disponibles = [f for f in franjas if f.disponible and f.jornada == jornada]
    if disponibles and not any(
        f.hora_inicio <= hora_inicio and f.hora_fin >= hora_fin for f in disponibles
    ):
        raise ValidationError(
            {
                "ambiente": (
                    f"El ambiente {ambiente} no tiene disponibilidad configurada para "
                    f"{hora_inicio:%H:%M}-{hora_fin:%H:%M} en jornada {jornada}."
                )
            }
        )


def validar_sesion(
    *,
    ficha,
    ambiente,
    fecha,
    jornada,
    hora_inicio,
    hora_fin,
    docentes_data,
    resultados_data,
    estado=EstadoSesion.PROGRAMADA,
    sesion_id=None,
):
    duracion = calcular_duracion_horas(fecha, hora_inicio, hora_fin)

    if not docentes_data:
        raise ValidationError({"docentes": "Debe asignar al menos un docente a la sesion."})
    if not resultados_data:
        raise ValidationError({"resultados": "Debe asignar al menos un resultado de aprendizaje."})

    docente_ids = [item["docente"].id for item in docentes_data]
    if len(docente_ids) != len(set(docente_ids)):
        raise ValidationError({"docentes": "No se puede repetir el mismo docente en la sesion."})

    resultado_ids = [item["resultado"].id for item in resultados_data]
    if len(resultado_ids) != len(set(resultado_ids)):
        raise ValidationError({"resultados": "No se puede repetir el mismo resultado en la sesion."})

    suma_resultados = sum(
        (Decimal(item["horas_asignadas"]) for item in resultados_data), Decimal("0.00")
    )
    if suma_resultados != duracion:
        raise ValidationError(
            {
                "resultados": (
                    f"La suma de horas de los resultados ({suma_resultados} h) debe coincidir "
                    f"exactamente con la duracion de la sesion ({duracion} h)."
                )
            }
        )

    for item in docentes_data:
        if Decimal(item["horas_asignadas"]) > duracion:
            raise ValidationError(
                {
                    "docentes": (
                        f"Las horas asignadas al docente {item['docente']} "
                        f"({item['horas_asignadas']} h) exceden la duracion de la sesion ({duracion} h)."
                    )
                }
            )

    if ficha.estado != EstadoGeneral.ACTIVO:
        raise ValidationError({"ficha": f"La ficha {ficha.numero_ficha} se encuentra inactiva."})

    if fecha < ficha.fecha_inicio or fecha > ficha.fecha_fin:
        raise ValidationError(
            {
                "fecha": (
                    f"La fecha {fecha} esta fuera de la vigencia de la ficha {ficha.numero_ficha} "
                    f"({ficha.fecha_inicio} a {ficha.fecha_fin})."
                )
            }
        )

    if ambiente.estado != EstadoGeneral.ACTIVO:
        raise ValidationError({"ambiente": f"El ambiente {ambiente} se encuentra inactivo."})

    if ambiente.capacidad_aprendices < ficha.numero_aprendices:
        raise ValidationError(
            {
                "ambiente": (
                    f"Capacidad insuficiente en {ambiente} ({ambiente.capacidad_aprendices}) "
                    f"para la ficha {ficha.numero_ficha} ({ficha.numero_aprendices} aprendices)."
                )
            }
        )

    if estado == EstadoSesion.CANCELADA:
        return duracion

    # HU-04: every assigned instructor must be explicitly authorized for each learning outcome.
    autorizaciones = set(
        DocenteResultado.objects.filter(
            docente_id__in=docente_ids, resultado_id__in=resultado_ids, autorizado=True
        ).values_list("docente_id", "resultado_id")
    )
    for d_item in docentes_data:
        docente = d_item["docente"]
        for r_item in resultados_data:
            resultado = r_item["resultado"]
            if (docente.id, resultado.id) not in autorizaciones:
                raise ValidationError(
                    {
                        "docentes": (
                            f"El docente {docente} no esta habilitado para orientar "
                            f"el resultado {resultado.codigo} ({resultado.nombre})."
                        )
                    }
                )

    dia_semana = fecha.isoweekday()
    _verificar_disponibilidad_ambiente(ambiente, dia_semana, jornada, hora_inicio, hora_fin)

    sesiones_solapadas = ProgramacionSesion.objects.filter(
        fecha=fecha, hora_inicio__lt=hora_fin, hora_fin__gt=hora_inicio
    ).exclude(estado=EstadoSesion.CANCELADA)
    if sesion_id is not None:
        sesiones_solapadas = sesiones_solapadas.exclude(pk=sesion_id)

    cruce_ambiente = sesiones_solapadas.filter(ambiente=ambiente).select_related("ficha").first()
    if cruce_ambiente:
        raise ValidationError(
            {
                "ambiente": (
                    f"Cruce de ambiente: {ambiente} ya esta ocupado el {fecha} de "
                    f"{cruce_ambiente.hora_inicio:%H:%M} a {cruce_ambiente.hora_fin:%H:%M} "
                    f"por la ficha {cruce_ambiente.ficha.numero_ficha}."
                )
            }
        )

    cruce_ficha = sesiones_solapadas.filter(ficha=ficha).select_related("ambiente").first()
    if cruce_ficha:
        raise ValidationError(
            {
                "ficha": (
                    f"Cruce de ficha: la ficha {ficha.numero_ficha} ya tiene sesion el {fecha} "
                    f"de {cruce_ficha.hora_inicio:%H:%M} a {cruce_ficha.hora_fin:%H:%M} "
                    f"en el ambiente {cruce_ficha.ambiente}."
                )
            }
        )

    franjas_por_docente = defaultdict(list)
    for franja in DisponibilidadDocente.objects.filter(
        docente_id__in=docente_ids, dia_semana=dia_semana
    ):
        franjas_por_docente[franja.docente_id].append(franja)

    restricciones_por_docente = defaultdict(list)
    for restriccion in RestriccionDocente.objects.filter(
        docente_id__in=docente_ids, activo=True, fecha_inicio__lte=fecha, fecha_fin__gte=fecha
    ):
        restricciones_por_docente[restriccion.docente_id].append(restriccion)

    cruces_por_docente = {}
    for asig in (
        SesionDocente.objects.filter(docente_id__in=docente_ids, sesion__in=sesiones_solapadas)
        .select_related("sesion__ficha", "sesion__ambiente")
        .order_by("sesion__fecha", "sesion__hora_inicio")
    ):
        cruces_por_docente.setdefault(asig.docente_id, asig.sesion)

    for d_item in docentes_data:
        docente = d_item["docente"]
        if docente.estado != EstadoGeneral.ACTIVO:
            raise ValidationError({"docentes": f"El docente {docente} se encuentra inactivo."})

        _verificar_franjas_docente(
            docente, franjas_por_docente[docente.id], jornada, hora_inicio, hora_fin
        )

        for restriccion in restricciones_por_docente[docente.id]:
            cubre_todo_el_dia = restriccion.hora_inicio is None
            se_cruza_hora = (
                restriccion.hora_inicio is not None
                and restriccion.hora_inicio < hora_fin
                and restriccion.hora_fin > hora_inicio
            )
            if cubre_todo_el_dia or se_cruza_hora:
                raise ValidationError(
                    {
                        "docentes": (
                            f"El docente {docente} tiene una restriccion activa el {fecha}: "
                            f"{restriccion.motivo}."
                        )
                    }
                )

        cruce_docente = cruces_por_docente.get(docente.id)
        if cruce_docente:
            raise ValidationError(
                {
                    "docentes": (
                        f"Cruce de docente: {docente} ya tiene asignada la ficha "
                        f"{cruce_docente.ficha.numero_ficha} el {fecha} de "
                        f"{cruce_docente.hora_inicio:%H:%M} a {cruce_docente.hora_fin:%H:%M} "
                        f"en {cruce_docente.ambiente}."
                    )
                }
            )

    return duracion


@transaction.atomic
def guardar_sesion(
    *,
    validated_data,
    docentes_data,
    resultados_data,
    usuario=None,
    instance=None,
) -> ProgramacionSesion:
    # Lock ficha, target room and instructors in deterministic order to prevent concurrent double-booking.
    Ficha.objects.select_for_update().get(pk=validated_data["ficha"].id)
    Ambiente.objects.select_for_update().get(pk=validated_data["ambiente"].id)
    docente_ids = sorted({item["docente"].id for item in docentes_data})
    list(Docente.objects.select_for_update().filter(pk__in=docente_ids).order_by("pk"))

    validar_sesion(
        ficha=validated_data["ficha"],
        ambiente=validated_data["ambiente"],
        fecha=validated_data["fecha"],
        jornada=validated_data["jornada"],
        hora_inicio=validated_data["hora_inicio"],
        hora_fin=validated_data["hora_fin"],
        docentes_data=docentes_data,
        resultados_data=resultados_data,
        estado=validated_data.get("estado", EstadoSesion.PROGRAMADA),
        sesion_id=instance.pk if instance else None,
    )

    if instance is None:
        sesion = ProgramacionSesion.objects.create(**validated_data, creado_por=usuario)
    else:
        for campo, valor in validated_data.items():
            setattr(instance, campo, valor)
        instance.save()
        sesion = instance
        sesion.docentes_asignados.all().delete()
        sesion.resultados_asignados.all().delete()

    SesionDocente.objects.bulk_create(
        [
            SesionDocente(
                sesion=sesion,
                docente=item["docente"],
                horas_asignadas=item["horas_asignadas"],
            )
            for item in docentes_data
        ]
    )
    SesionResultado.objects.bulk_create(
        [
            SesionResultado(
                sesion=sesion,
                resultado=item["resultado"],
                horas_asignadas=item["horas_asignadas"],
            )
            for item in resultados_data
        ]
    )
    return sesion


def _rango_mes(anio: int, mes: int) -> tuple[date, date]:
    ultimo_dia = calendar.monthrange(anio, mes)[1]
    return date(anio, mes, 1), date(anio, mes, ultimo_dia)


def _formatear_carga_docente(docente: Docente, total: Decimal, anio: int, mes: int) -> dict:
    meta = docente.horas_meta_mensual
    if total < meta:
        estado = "Pendiente"
    elif total == meta:
        estado = "Cumplido"
    else:
        estado = "Excedido"

    return {
        "docente_id": docente.id,
        "identificacion": docente.identificacion,
        "docente_nombre": f"{docente.nombres} {docente.apellidos}",
        "anio": anio,
        "mes": mes,
        "horas_programadas": total,
        "horas_meta_mensual": meta,
        "diferencia": (total - meta).quantize(Decimal("0.01")),
        "estado": estado,
    }


def calcular_carga_mensual(docente: Docente, anio: int, mes: int) -> dict:
    inicio_mes, fin_mes = _rango_mes(anio, mes)
    total = (
        SesionDocente.objects.filter(
            docente=docente,
            sesion__fecha__range=(inicio_mes, fin_mes),
        )
        .exclude(sesion__estado=EstadoSesion.CANCELADA)
        .aggregate(total=Sum("horas_asignadas"))["total"]
        or Decimal("0.00")
    )
    return _formatear_carga_docente(docente, total, anio, mes)


def calcular_carga_mensual_general(queryset, anio: int, mes: int) -> list[dict]:
    inicio_mes, fin_mes = _rango_mes(anio, mes)
    docentes = queryset.annotate(
        horas_mes=Coalesce(
            Sum(
                "sesiones_asignadas__horas_asignadas",
                filter=Q(sesiones_asignadas__sesion__fecha__range=(inicio_mes, fin_mes))
                & ~Q(sesiones_asignadas__sesion__estado=EstadoSesion.CANCELADA),
            ),
            Decimal("0.00"),
        )
    )
    return [_formatear_carga_docente(d, d.horas_mes, anio, mes) for d in docentes]


def _consultar_json_externo(url: str, timeout: int = 15) -> list:
    req = Request(url, headers={"Accept": "application/json", "User-Agent": "EducaSync/1.0"})
    try:
        with urlopen(req, timeout=timeout) as resp:
            datos = json.loads(resp.read().decode("utf-8"))
    except (URLError, TimeoutError, OSError, ValueError) as exc:
        raise ErrorSincronizacionUbicacion(
            "No se pudo consultar la API externa de departamentos y municipios (api-colombia.com)."
        ) from exc
    if not isinstance(datos, list) or not datos:
        raise ErrorSincronizacionUbicacion(
            "La API externa devolvió un formato inválido o sin registros."
        )
    return datos


def sincronizar_ubicaciones_colombia(
    url_departamentos: str = API_COLOMBIA_DEPARTAMENTOS_URL,
    url_municipios: str = API_COLOMBIA_MUNICIPIOS_URL,
    timeout: int = 15,
) -> dict:
    datos_deptos = _consultar_json_externo(url_departamentos, timeout=timeout)
    datos_muns = _consultar_json_externo(url_municipios, timeout=timeout)

    deptos_api: dict[int, tuple[str, str]] = {}
    for item in datos_deptos:
        if not isinstance(item, dict):
            continue
        api_id = item.get("id")
        nombre = str(item.get("name") or "").strip()[:100]
        if api_id is None or not nombre:
            continue
        deptos_api[int(api_id)] = (f"CO-{api_id}"[:10], nombre)

    municipios_api: list[tuple[str, int, str]] = []
    for item in datos_muns:
        if not isinstance(item, dict):
            continue
        api_id = item.get("id")
        dep_api_id = item.get("departmentId")
        nombre = str(item.get("name") or "").strip()[:100]
        if api_id is None or dep_api_id is None or not nombre:
            continue
        if int(dep_api_id) not in deptos_api:
            continue
        municipios_api.append((f"CO-{api_id}"[:15], int(dep_api_id), nombre))

    if not deptos_api or not municipios_api:
        raise ErrorSincronizacionUbicacion(
            "La API externa no incluyó departamentos o municipios válidos."
        )

    with transaction.atomic():
        deptos_existentes = list(Departamento.objects.all())
        depto_por_codigo = {d.codigo: d for d in deptos_existentes}
        depto_por_nombre = {d.nombre.lower(): d for d in deptos_existentes}

        nuevos_deptos = []
        for cod_dep, nom_dep in deptos_api.values():
            if cod_dep in depto_por_codigo or nom_dep.lower() in depto_por_nombre:
                continue
            nuevos_deptos.append(Departamento(codigo=cod_dep, nombre=nom_dep))
            depto_por_nombre[nom_dep.lower()] = nuevos_deptos[-1]

        if nuevos_deptos:
            Departamento.objects.bulk_create(nuevos_deptos)
            for d in Departamento.objects.filter(codigo__in=[x.codigo for x in nuevos_deptos]):
                depto_por_codigo[d.codigo] = d
                depto_por_nombre[d.nombre.lower()] = d

        depto_por_api_id = {}
        for api_id, (cod_dep, nom_dep) in deptos_api.items():
            depto = depto_por_codigo.get(cod_dep) or depto_por_nombre.get(nom_dep.lower())
            if depto and depto.pk is not None:
                depto_por_api_id[api_id] = depto

        codigos_mun_existentes = set(Municipio.objects.values_list("codigo", flat=True))
        nombres_mun_existentes = {
            (dep_id, nom.lower())
            for dep_id, nom in Municipio.objects.values_list("departamento_id", "nombre")
        }

        nuevos_municipios = []
        for cod_mun, dep_api_id, nom_mun in municipios_api:
            depto = depto_por_api_id.get(dep_api_id)
            if not depto:
                continue
            clave_nombre = (depto.pk, nom_mun.lower())
            if cod_mun in codigos_mun_existentes or clave_nombre in nombres_mun_existentes:
                continue
            nuevos_municipios.append(
                Municipio(departamento=depto, codigo=cod_mun, nombre=nom_mun)
            )
            codigos_mun_existentes.add(cod_mun)
            nombres_mun_existentes.add(clave_nombre)

        if nuevos_municipios:
            Municipio.objects.bulk_create(nuevos_municipios)

    return {
        "departamentos_creados": len(nuevos_deptos),
        "municipios_creados": len(nuevos_municipios),
        "total_departamentos": Departamento.objects.count(),
        "total_municipios": Municipio.objects.count(),
    }


def asegurar_ubicaciones_cargadas() -> None:
    autosync = getattr(settings, "AUTOSYNC_UBICACIONES", "test" not in sys.argv)
    if not autosync:
        return
    if Departamento.objects.count() >= 32 and Municipio.objects.count() >= 1000:
        return
    with _UBICACIONES_LOCK:
        if Departamento.objects.count() >= 32 and Municipio.objects.count() >= 1000:
            return
        try:
            sincronizar_ubicaciones_colombia()
        except ErrorSincronizacionUbicacion as exc:
            logger.warning("No se pudo sincronizar ubicaciones desde api-colombia.com: %s", exc)


def _correo_docente_disponible(user, docente_actual_id=None) -> str:
    candidato = (user.email or "").strip()
    if candidato:
        qs = Docente.objects.filter(correo__iexact=candidato)
        if docente_actual_id:
            qs = qs.exclude(pk=docente_actual_id)
        if not qs.exists():
            return candidato
    base = f"{user.username}@educasync.local"
    qs = Docente.objects.filter(correo__iexact=base)
    if docente_actual_id:
        qs = qs.exclude(pk=docente_actual_id)
    if not qs.exists():
        return base
    return f"docente-{user.pk}@educasync.local"


def _identificacion_docente_disponible(user) -> str:
    candidato = (user.username or "").strip()[:30]
    if candidato and not Docente.objects.filter(identificacion=candidato).exists():
        return candidato
    return f"USR-{user.pk}"[:30]


def sincronizar_docente_desde_usuario(user, rol: str) -> Docente | None:
    docente = Docente.objects.filter(usuario=user).first()
    if rol != RolUsuario.DOCENTE:
        if docente and docente.estado != EstadoGeneral.INACTIVO:
            docente.estado = EstadoGeneral.INACTIVO
            docente.save(update_fields=["estado"])
        return docente

    estado = EstadoGeneral.ACTIVO if user.is_active else EstadoGeneral.INACTIVO
    nombres = (user.first_name or "").strip()[:100] or user.username[:100]
    apellidos = (user.last_name or "").strip()[:100] or "-"

    if docente is None and user.email:
        docente = Docente.objects.filter(usuario__isnull=True, correo__iexact=user.email.strip()).first()

    if docente is not None:
        docente.usuario = user
        docente.nombres = nombres
        docente.apellidos = apellidos
        docente.correo = _correo_docente_disponible(user, docente_actual_id=docente.pk)
        docente.estado = estado
        docente.save(update_fields=["usuario", "nombres", "apellidos", "correo", "estado"])
        return docente

    return Docente.objects.create(
        usuario=user,
        identificacion=_identificacion_docente_disponible(user),
        nombres=nombres,
        apellidos=apellidos,
        correo=_correo_docente_disponible(user),
        estado=estado,
    )


def asegurar_docentes_desde_usuarios() -> None:
    User = get_user_model()
    pendientes = User.objects.filter(
        perfil__rol=RolUsuario.DOCENTE,
        docente__isnull=True,
    )
    for user in pendientes:
        sincronizar_docente_desde_usuario(user, RolUsuario.DOCENTE)
