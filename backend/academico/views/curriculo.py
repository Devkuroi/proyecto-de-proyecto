from rest_framework import viewsets

from ..models import (
    ActividadAprendizaje,
    ActividadProyecto,
    ActividadProyectoResultado,
    Competencia,
    CompetenciaResultado,
    Programa,
    ProgramaCompetencia,
    ProyectoFormativo,
    ResultadoAprendizaje,
)
from ..permissions import ROLES_CURRICULAR, LecturaAutenticadaEscrituraPorRol
from ..serializers import (
    ActividadAprendizajeSerializer,
    ActividadProyectoResultadoSerializer,
    ActividadProyectoSerializer,
    CompetenciaResultadoSerializer,
    CompetenciaSerializer,
    ProgramaCompetenciaSerializer,
    ProgramaSerializer,
    ProyectoFormativoSerializer,
    ResultadoAprendizajeSerializer,
)
from .helpers import filtrar_id


class _CurricularViewSet(viewsets.ModelViewSet):
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR


class ProgramaViewSet(_CurricularViewSet):
    queryset = Programa.objects.all()
    serializer_class = ProgramaSerializer


class CompetenciaViewSet(_CurricularViewSet):
    queryset = Competencia.objects.all()
    serializer_class = CompetenciaSerializer


class ResultadoAprendizajeViewSet(_CurricularViewSet):
    queryset = ResultadoAprendizaje.objects.all()
    serializer_class = ResultadoAprendizajeSerializer


class ProgramaCompetenciaViewSet(_CurricularViewSet):
    queryset = ProgramaCompetencia.objects.select_related("programa", "competencia")
    serializer_class = ProgramaCompetenciaSerializer

    def get_queryset(self):
        return filtrar_id(super().get_queryset(), self.request, "programa", "programa_id")


class CompetenciaResultadoViewSet(_CurricularViewSet):
    queryset = CompetenciaResultado.objects.select_related("competencia", "resultado")
    serializer_class = CompetenciaResultadoSerializer

    def get_queryset(self):
        return filtrar_id(super().get_queryset(), self.request, "competencia", "competencia_id")


class ProyectoFormativoViewSet(_CurricularViewSet):
    queryset = ProyectoFormativo.objects.select_related("programa")
    serializer_class = ProyectoFormativoSerializer

    def get_queryset(self):
        return filtrar_id(super().get_queryset(), self.request, "programa", "programa_id")


class ActividadProyectoViewSet(_CurricularViewSet):
    queryset = ActividadProyecto.objects.select_related("proyecto")
    serializer_class = ActividadProyectoSerializer

    def get_queryset(self):
        return filtrar_id(super().get_queryset(), self.request, "proyecto", "proyecto_id")


class ActividadProyectoResultadoViewSet(_CurricularViewSet):
    queryset = ActividadProyectoResultado.objects.select_related("actividad_proyecto", "resultado")
    serializer_class = ActividadProyectoResultadoSerializer


class ActividadAprendizajeViewSet(_CurricularViewSet):
    queryset = ActividadAprendizaje.objects.select_related("resultado")
    serializer_class = ActividadAprendizajeSerializer

    def get_queryset(self):
        return filtrar_id(super().get_queryset(), self.request, "resultado", "resultado_id")
