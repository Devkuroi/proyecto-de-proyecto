from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from ..models import EstadoSesion, Ficha, NovedadProgramacion, ProgramacionSesion
from ..permissions import (
    ROLES_CURRICULAR,
    ROLES_PROGRAMACION,
    LecturaAutenticadaEscrituraPorRol,
    obtener_rol,
)
from ..serializers import (
    FichaSerializer,
    NovedadProgramacionSerializer,
    ProgramacionSesionSerializer,
)
from ..services import validar_sesion
from .helpers import filtrar_fecha, filtrar_id, parsear_entero


class FichaViewSet(viewsets.ModelViewSet):
    queryset = Ficha.objects.select_related("programa")
    serializer_class = FichaSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def get_queryset(self):
        return filtrar_id(super().get_queryset(), self.request, "programa", "programa_id")


class ProgramacionSesionViewSet(viewsets.ModelViewSet):
    queryset = ProgramacionSesion.objects.select_related("ficha", "ambiente").prefetch_related(
        "docentes_asignados__docente", "resultados_asignados__resultado"
    )
    serializer_class = ProgramacionSesionSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_PROGRAMACION

    def get_queryset(self):
        qs = super().get_queryset()
        qs = filtrar_id(qs, self.request, "ficha", "ficha_id")
        qs = filtrar_id(qs, self.request, "ambiente", "ambiente_id")
        if self.request.query_params.get("docente"):
            qs = filtrar_id(qs, self.request, "docente", "docentes_asignados__docente_id").distinct()
        qs = filtrar_fecha(qs, self.request, "fecha_inicio", "fecha__gte")
        qs = filtrar_fecha(qs, self.request, "fecha_fin", "fecha__lte")
        return qs

    @action(detail=False, methods=["post"], url_path="validar")
    def validar(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        raw_sesion_id = request.data.get("sesion_id")
        sesion_id = (
            parsear_entero(raw_sesion_id, "sesion_id")
            if raw_sesion_id not in (None, "")
            else None
        )
        duracion = validar_sesion(
            ficha=data["ficha"],
            ambiente=data["ambiente"],
            fecha=data["fecha"],
            jornada=data["jornada"],
            hora_inicio=data["hora_inicio"],
            hora_fin=data["hora_fin"],
            docentes_data=data["docentes_asignados"],
            resultados_data=data["resultados_asignados"],
            estado=data.get("estado", EstadoSesion.PROGRAMADA),
            sesion_id=sesion_id,
        )
        return Response({"valido": True, "duracion_horas": duracion}, status=status.HTTP_200_OK)


class NovedadProgramacionViewSet(viewsets.ModelViewSet):
    queryset = NovedadProgramacion.objects.select_related("sesion", "usuario")
    serializer_class = NovedadProgramacionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return filtrar_id(super().get_queryset(), self.request, "sesion", "sesion_id")

    def perform_update(self, serializer):
        if obtener_rol(self.request.user) not in ROLES_PROGRAMACION:
            raise PermissionDenied("Solo coordinacion o jefatura puede aprobar o actualizar novedades.")
        serializer.save()

    def perform_destroy(self, instance):
        if obtener_rol(self.request.user) not in ROLES_PROGRAMACION:
            raise PermissionDenied("Solo coordinacion o jefatura puede eliminar novedades.")
        instance.delete()
