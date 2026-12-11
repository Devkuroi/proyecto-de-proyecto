from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from ..models import Docente, DocenteResultado
from ..permissions import ROLES_DOCENTES, LecturaAutenticadaEscrituraPorRol
from ..serializers import DocenteResultadoSerializer, DocenteSerializer
from ..services import (
    asegurar_docentes_desde_usuarios,
    calcular_carga_mensual,
    calcular_carga_mensual_general,
)
from .helpers import filtrar_id, parsear_periodo


class DocenteViewSet(viewsets.ModelViewSet):
    queryset = Docente.objects.all()
    serializer_class = DocenteSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_DOCENTES

    def list(self, request, *args, **kwargs):
        asegurar_docentes_desde_usuarios()
        return super().list(request, *args, **kwargs)

    @action(detail=True, methods=["get"], url_path="carga-mensual")
    def carga_mensual_docente(self, request, pk=None):
        docente = self.get_object()
        anio, mes = parsear_periodo(request)
        return Response(calcular_carga_mensual(docente, anio, mes))

    @action(detail=False, methods=["get"], url_path="carga-mensual")
    def carga_mensual_general(self, request):
        anio, mes = parsear_periodo(request)
        return Response(calcular_carga_mensual_general(self.get_queryset(), anio, mes))


class DocenteResultadoViewSet(viewsets.ModelViewSet):
    queryset = DocenteResultado.objects.select_related("docente", "resultado")
    serializer_class = DocenteResultadoSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_DOCENTES

    def get_queryset(self):
        return filtrar_id(super().get_queryset(), self.request, "docente", "docente_id")
