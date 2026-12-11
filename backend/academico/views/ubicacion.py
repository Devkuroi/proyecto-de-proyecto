from rest_framework import viewsets

from ..models import Ambiente, Departamento, Municipio
from ..permissions import ROLES_CURRICULAR, LecturaAutenticadaEscrituraPorRol
from ..serializers import AmbienteSerializer, DepartamentoSerializer, MunicipioSerializer
from ..services import asegurar_ubicaciones_cargadas
from .helpers import filtrar_id


class DepartamentoViewSet(viewsets.ModelViewSet):
    queryset = Departamento.objects.all()
    serializer_class = DepartamentoSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def list(self, request, *args, **kwargs):
        asegurar_ubicaciones_cargadas()
        return super().list(request, *args, **kwargs)


class MunicipioViewSet(viewsets.ModelViewSet):
    queryset = Municipio.objects.select_related("departamento")
    serializer_class = MunicipioSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def list(self, request, *args, **kwargs):
        asegurar_ubicaciones_cargadas()
        return super().list(request, *args, **kwargs)

    def get_queryset(self):
        return filtrar_id(super().get_queryset(), self.request, "departamento", "departamento_id")


class AmbienteViewSet(viewsets.ModelViewSet):
    queryset = Ambiente.objects.select_related("municipio", "municipio__departamento")
    serializer_class = AmbienteSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def get_queryset(self):
        return filtrar_id(super().get_queryset(), self.request, "municipio", "municipio_id")
