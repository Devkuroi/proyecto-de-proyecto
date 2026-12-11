from rest_framework import viewsets

from ..models import DisponibilidadAmbiente, DisponibilidadDocente, RestriccionDocente
from ..permissions import (
    ROLES_PROGRAMACION,
    LecturaAutenticadaEscrituraPorRol,
    PermisoDisponibilidadDocente,
)
from ..serializers import (
    DisponibilidadAmbienteSerializer,
    DisponibilidadDocenteSerializer,
    RestriccionDocenteSerializer,
)
from .helpers import filtrar_id, validar_propiedad_docente


class _PropiedadDocenteViewSet(viewsets.ModelViewSet):
    permission_classes = [PermisoDisponibilidadDocente]
    mensaje_crear = "Un docente solo puede gestionar sus propios registros."
    mensaje_actualizar = "Un docente solo puede modificar sus propios registros."

    def get_queryset(self):
        return filtrar_id(super().get_queryset(), self.request, "docente", "docente_id")

    def perform_create(self, serializer):
        validar_propiedad_docente(self.request.user, serializer, self.mensaje_crear)
        serializer.save()

    def perform_update(self, serializer):
        validar_propiedad_docente(self.request.user, serializer, self.mensaje_actualizar)
        serializer.save()


class DisponibilidadDocenteViewSet(_PropiedadDocenteViewSet):
    queryset = DisponibilidadDocente.objects.select_related("docente")
    serializer_class = DisponibilidadDocenteSerializer
    mensaje_crear = "Un docente solo puede gestionar su propia disponibilidad."
    mensaje_actualizar = "Un docente solo puede gestionar su propia disponibilidad."


class DisponibilidadAmbienteViewSet(viewsets.ModelViewSet):
    queryset = DisponibilidadAmbiente.objects.select_related("ambiente")
    serializer_class = DisponibilidadAmbienteSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_PROGRAMACION

    def get_queryset(self):
        return filtrar_id(super().get_queryset(), self.request, "ambiente", "ambiente_id")


class RestriccionDocenteViewSet(viewsets.ModelViewSet):
    queryset = RestriccionDocente.objects.select_related("docente")
    serializer_class = RestriccionDocenteSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_PROGRAMACION

    def get_queryset(self):
        return filtrar_id(super().get_queryset(), self.request, "docente", "docente_id")
