from datetime import date

from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from rest_framework import status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    ActividadAprendizaje,
    ActividadProyecto,
    ActividadProyectoResultado,
    Ambiente,
    Competencia,
    CompetenciaResultado,
    Departamento,
    DisponibilidadAmbiente,
    DisponibilidadDocente,
    Docente,
    DocenteResultado,
    Ficha,
    Municipio,
    NovedadProgramacion,
    Programa,
    ProgramaCompetencia,
    ProgramacionSesion,
    ProyectoFormativo,
    RestriccionDocente,
    ResultadoAprendizaje,
    RolUsuario,
)
from .permissions import (
    LecturaAutenticadaEscrituraPorRol,
    PermisoDisponibilidadDocente,
    SoloAdmin,
    obtener_rol,
)
from .serializers import (
    ActividadAprendizajeSerializer,
    ActividadProyectoResultadoSerializer,
    ActividadProyectoSerializer,
    AmbienteSerializer,
    CompetenciaResultadoSerializer,
    CompetenciaSerializer,
    DepartamentoSerializer,
    DisponibilidadAmbienteSerializer,
    DisponibilidadDocenteSerializer,
    DocenteResultadoSerializer,
    DocenteSerializer,
    FichaSerializer,
    MunicipioSerializer,
    NovedadProgramacionSerializer,
    ProgramaCompetenciaSerializer,
    ProgramaSerializer,
    ProgramacionSesionSerializer,
    ProyectoFormativoSerializer,
    RestriccionDocenteSerializer,
    ResultadoAprendizajeSerializer,
    UsuarioSerializer,
)
from .services import calcular_carga_mensual, validar_sesion

ROLES_CURRICULAR = {RolUsuario.ADMIN, RolUsuario.COORDINADOR, RolUsuario.JEFE_DEPARTAMENTO}
ROLES_DOCENTES = {RolUsuario.ADMIN, RolUsuario.JEFE_DEPARTAMENTO, RolUsuario.DECANATURA}
ROLES_PROGRAMACION = {
    RolUsuario.ADMIN,
    RolUsuario.COORDINADOR,
    RolUsuario.JEFE_DEPARTAMENTO,
    RolUsuario.PROGRAMADOR,
}


class LoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        username = (request.data.get("username") or "").strip()
        password = request.data.get("password") or ""
        if not username or not password:
            return Response(
                {"detail": "Debes ingresar usuario y contraseña."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = authenticate(request=request, username=username, password=password)
        if user is None:
            existente = User.objects.filter(username=username).first()
            if existente and not existente.is_active and existente.check_password(password):
                return Response(
                    {"detail": "La cuenta de usuario está inactiva. Contacta al administrador."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            return Response(
                {"detail": "Usuario o contraseña incorrectos."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        token, _ = Token.objects.get_or_create(user=user)
        return Response(
            {
                "token": token.key,
                "user_id": user.id,
                "username": user.username,
                "rol": obtener_rol(user),
            }
        )


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(
            {
                "user_id": request.user.id,
                "username": request.user.username,
                "rol": obtener_rol(request.user),
            }
        )


class ProgramaViewSet(viewsets.ModelViewSet):
    queryset = Programa.objects.all()
    serializer_class = ProgramaSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR


class CompetenciaViewSet(viewsets.ModelViewSet):
    queryset = Competencia.objects.all()
    serializer_class = CompetenciaSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR


class ResultadoAprendizajeViewSet(viewsets.ModelViewSet):
    queryset = ResultadoAprendizaje.objects.all()
    serializer_class = ResultadoAprendizajeSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR


class ProgramaCompetenciaViewSet(viewsets.ModelViewSet):
    queryset = ProgramaCompetencia.objects.select_related("programa", "competencia")
    serializer_class = ProgramaCompetenciaSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def get_queryset(self):
        qs = super().get_queryset()
        programa_id = self.request.query_params.get("programa")
        if programa_id:
            qs = qs.filter(programa_id=programa_id)
        return qs


class CompetenciaResultadoViewSet(viewsets.ModelViewSet):
    queryset = CompetenciaResultado.objects.select_related("competencia", "resultado")
    serializer_class = CompetenciaResultadoSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def get_queryset(self):
        qs = super().get_queryset()
        competencia_id = self.request.query_params.get("competencia")
        if competencia_id:
            qs = qs.filter(competencia_id=competencia_id)
        return qs


class ProyectoFormativoViewSet(viewsets.ModelViewSet):
    queryset = ProyectoFormativo.objects.select_related("programa")
    serializer_class = ProyectoFormativoSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def get_queryset(self):
        qs = super().get_queryset()
        programa_id = self.request.query_params.get("programa")
        if programa_id:
            qs = qs.filter(programa_id=programa_id)
        return qs


class ActividadProyectoViewSet(viewsets.ModelViewSet):
    queryset = ActividadProyecto.objects.select_related("proyecto")
    serializer_class = ActividadProyectoSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def get_queryset(self):
        qs = super().get_queryset()
        proyecto_id = self.request.query_params.get("proyecto")
        if proyecto_id:
            qs = qs.filter(proyecto_id=proyecto_id)
        return qs


class ActividadProyectoResultadoViewSet(viewsets.ModelViewSet):
    queryset = ActividadProyectoResultado.objects.select_related("actividad_proyecto", "resultado")
    serializer_class = ActividadProyectoResultadoSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR


class ActividadAprendizajeViewSet(viewsets.ModelViewSet):
    queryset = ActividadAprendizaje.objects.select_related("resultado")
    serializer_class = ActividadAprendizajeSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def get_queryset(self):
        qs = super().get_queryset()
        resultado_id = self.request.query_params.get("resultado")
        if resultado_id:
            qs = qs.filter(resultado_id=resultado_id)
        return qs


class DepartamentoViewSet(viewsets.ModelViewSet):
    queryset = Departamento.objects.all()
    serializer_class = DepartamentoSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR


class MunicipioViewSet(viewsets.ModelViewSet):
    queryset = Municipio.objects.select_related("departamento")
    serializer_class = MunicipioSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def get_queryset(self):
        qs = super().get_queryset()
        depto_id = self.request.query_params.get("departamento")
        if depto_id:
            qs = qs.filter(departamento_id=depto_id)
        return qs


class AmbienteViewSet(viewsets.ModelViewSet):
    queryset = Ambiente.objects.select_related("municipio", "municipio__departamento")
    serializer_class = AmbienteSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def get_queryset(self):
        qs = super().get_queryset()
        municipio_id = self.request.query_params.get("municipio")
        if municipio_id:
            qs = qs.filter(municipio_id=municipio_id)
        return qs


def _parsear_periodo(request):
    hoy = date.today()
    try:
        anio = int(request.query_params.get("anio", hoy.year))
        mes = int(request.query_params.get("mes", hoy.month))
    except ValueError as exc:
        raise ValidationError({"periodo": "anio y mes deben ser numeros enteros."}) from exc
    if not (1 <= mes <= 12):
        raise ValidationError({"mes": "El mes debe estar entre 1 y 12."})
    return anio, mes


class DocenteViewSet(viewsets.ModelViewSet):
    queryset = Docente.objects.all()
    serializer_class = DocenteSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_DOCENTES

    @action(detail=True, methods=["get"], url_path="carga-mensual")
    def carga_mensual_docente(self, request, pk=None):
        docente = self.get_object()
        anio, mes = _parsear_periodo(request)
        return Response(calcular_carga_mensual(docente, anio, mes))

    @action(detail=False, methods=["get"], url_path="carga-mensual")
    def carga_mensual_general(self, request):
        anio, mes = _parsear_periodo(request)
        reporte = [calcular_carga_mensual(d, anio, mes) for d in self.get_queryset()]
        return Response(reporte)


class DocenteResultadoViewSet(viewsets.ModelViewSet):
    queryset = DocenteResultado.objects.select_related("docente", "resultado")
    serializer_class = DocenteResultadoSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_DOCENTES

    def get_queryset(self):
        qs = super().get_queryset()
        docente_id = self.request.query_params.get("docente")
        if docente_id:
            qs = qs.filter(docente_id=docente_id)
        return qs


class FichaViewSet(viewsets.ModelViewSet):
    queryset = Ficha.objects.select_related("programa")
    serializer_class = FichaSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def get_queryset(self):
        qs = super().get_queryset()
        programa_id = self.request.query_params.get("programa")
        if programa_id:
            qs = qs.filter(programa_id=programa_id)
        return qs


class DisponibilidadDocenteViewSet(viewsets.ModelViewSet):
    queryset = DisponibilidadDocente.objects.select_related("docente")
    serializer_class = DisponibilidadDocenteSerializer
    permission_classes = [PermisoDisponibilidadDocente]

    def get_queryset(self):
        qs = super().get_queryset()
        docente_id = self.request.query_params.get("docente")
        if docente_id:
            qs = qs.filter(docente_id=docente_id)
        return qs

    def perform_create(self, serializer):
        if obtener_rol(self.request.user) == RolUsuario.DOCENTE:
            docente = serializer.validated_data["docente"]
            if docente.usuario_id != self.request.user.id:
                raise PermissionDenied("Un docente solo puede gestionar su propia disponibilidad.")
        serializer.save()


class DisponibilidadAmbienteViewSet(viewsets.ModelViewSet):
    queryset = DisponibilidadAmbiente.objects.select_related("ambiente")
    serializer_class = DisponibilidadAmbienteSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_PROGRAMACION

    def get_queryset(self):
        qs = super().get_queryset()
        ambiente_id = self.request.query_params.get("ambiente")
        if ambiente_id:
            qs = qs.filter(ambiente_id=ambiente_id)
        return qs


class RestriccionDocenteViewSet(viewsets.ModelViewSet):
    queryset = RestriccionDocente.objects.select_related("docente")
    serializer_class = RestriccionDocenteSerializer
    permission_classes = [PermisoDisponibilidadDocente]

    def get_queryset(self):
        qs = super().get_queryset()
        docente_id = self.request.query_params.get("docente")
        if docente_id:
            qs = qs.filter(docente_id=docente_id)
        return qs

    def perform_create(self, serializer):
        if obtener_rol(self.request.user) == RolUsuario.DOCENTE:
            docente = serializer.validated_data["docente"]
            if docente.usuario_id != self.request.user.id:
                raise PermissionDenied("Un docente solo puede registrar sus propias restricciones.")
        serializer.save()


class ProgramacionSesionViewSet(viewsets.ModelViewSet):
    queryset = ProgramacionSesion.objects.select_related("ficha", "ambiente").prefetch_related(
        "docentes_asignados__docente", "resultados_asignados__resultado"
    )
    serializer_class = ProgramacionSesionSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_PROGRAMACION

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        if params.get("ficha"):
            qs = qs.filter(ficha_id=params["ficha"])
        if params.get("ambiente"):
            qs = qs.filter(ambiente_id=params["ambiente"])
        if params.get("docente"):
            qs = qs.filter(docentes_asignados__docente_id=params["docente"]).distinct()
        if params.get("fecha_inicio"):
            qs = qs.filter(fecha__gte=params["fecha_inicio"])
        if params.get("fecha_fin"):
            qs = qs.filter(fecha__lte=params["fecha_fin"])
        return qs

    @action(detail=False, methods=["post"], url_path="validar")
    def validar(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        duracion = validar_sesion(
            ficha=data["ficha"],
            ambiente=data["ambiente"],
            fecha=data["fecha"],
            jornada=data["jornada"],
            hora_inicio=data["hora_inicio"],
            hora_fin=data["hora_fin"],
            docentes_data=data["docentes_asignados"],
            resultados_data=data["resultados_asignados"],
            estado=data.get("estado"),
            sesion_id=request.data.get("sesion_id"),
        )
        return Response({"valido": True, "duracion_horas": duracion}, status=status.HTTP_200_OK)


class NovedadProgramacionViewSet(viewsets.ModelViewSet):
    queryset = NovedadProgramacion.objects.select_related("sesion", "usuario")
    serializer_class = NovedadProgramacionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = super().get_queryset()
        sesion_id = self.request.query_params.get("sesion")
        if sesion_id:
            qs = qs.filter(sesion_id=sesion_id)
        return qs

    def perform_update(self, serializer):
        if obtener_rol(self.request.user) not in ROLES_PROGRAMACION:
            raise PermissionDenied("Solo coordinacion o jefatura puede aprobar o actualizar novedades.")
        serializer.save()


class UsuarioViewSet(viewsets.ModelViewSet):
    queryset = User.objects.select_related("perfil").order_by("username")
    serializer_class = UsuarioSerializer
    permission_classes = [SoloAdmin]

    def perform_destroy(self, instance):
        if instance.id == self.request.user.id:
            raise ValidationError({"detail": "No puedes eliminar tu propia cuenta."})
        instance.delete()
