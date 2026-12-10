from datetime import date

from rest_framework.exceptions import PermissionDenied, ValidationError

from ..models import RolUsuario
from ..permissions import obtener_rol


def parsear_entero(valor, campo: str) -> int:
    try:
        entero = int(valor)
    except (TypeError, ValueError) as exc:
        raise ValidationError({campo: f"El parametro '{campo}' debe ser un numero entero."}) from exc
    if entero < 1:
        raise ValidationError({campo: f"El parametro '{campo}' debe ser mayor a cero."})
    return entero


def filtrar_id(qs, request, param: str, lookup: str):
    valor = request.query_params.get(param)
    if valor in (None, ""):
        return qs
    return qs.filter(**{lookup: parsear_entero(valor, param)})


def filtrar_fecha(qs, request, param: str, lookup: str):
    valor = request.query_params.get(param)
    if not valor:
        return qs
    try:
        fecha_valida = date.fromisoformat(valor)
    except ValueError as exc:
        raise ValidationError({param: "Formato de fecha invalido. Usa YYYY-MM-DD."}) from exc
    return qs.filter(**{lookup: fecha_valida})


def parsear_periodo(request) -> tuple[int, int]:
    hoy = date.today()
    try:
        anio = int(request.query_params.get("anio", hoy.year))
        mes = int(request.query_params.get("mes", hoy.month))
    except ValueError as exc:
        raise ValidationError({"periodo": "anio y mes deben ser numeros enteros."}) from exc
    if not (1900 <= anio <= 2100):
        raise ValidationError({"anio": "El anio debe estar entre 1900 y 2100."})
    if not (1 <= mes <= 12):
        raise ValidationError({"mes": "El mes debe estar entre 1 y 12."})
    return anio, mes


def validar_propiedad_docente(user, serializer, mensaje: str) -> None:
    if obtener_rol(user) == RolUsuario.DOCENTE:
        docente = serializer.validated_data.get(
            "docente", getattr(serializer.instance, "docente", None)
        )
        if not docente or docente.usuario_id != user.id:
            raise PermissionDenied(mensaje)
