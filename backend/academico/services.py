import calendar
from collections import defaultdict
from datetime import date, datetime
from decimal import Decimal

from django.db import transaction
from django.db.models import Q, Sum
from django.db.models.functions import Coalesce
from rest_framework.exceptions import ValidationError

from .models import (
    Ambiente,
    DisponibilidadAmbiente,
    DisponibilidadDocente,
    Docente,
    DocenteResultado,
    EstadoGeneral,
    EstadoSesion,
    Ficha,
    ProgramacionSesion,
    RestriccionDocente,
    SesionDocente,
    SesionResultado,
)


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
