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
    EstadoSesion,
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
    ROLES_CURRICULAR,
    ROLES_DOCENTES,
    ROLES_PROGRAMACION,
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
from .services import calcular_carga_mensual, calcular_carga_mensual_general, validar_sesion


def _parsear_entero(valor, campo: str) -> int:
    try:
        entero = int(valor)
    except (TypeError, ValueError) as exc:
        raise ValidationError({campo: f"El parametro '{campo}' debe ser un numero entero."}) from exc
    if entero < 1:
        raise ValidationError({campo: f"El parametro '{campo}' debe ser mayor a cero."})
    return entero


def _filtrar_id(qs, request, param: str, lookup: str):
    valor = request.query_params.get(param)
    if valor in (None, ""):
        return qs
    return qs.filter(**{lookup: _parsear_entero(valor, param)})


def _filtrar_fecha(qs, request, param: str, lookup: str):
    valor = request.query_params.get(param)
    if not valor:
        return qs
    try:
        fecha_valida = date.fromisoformat(valor)
    except ValueError as exc:
        raise ValidationError({param: "Formato de fecha invalido. Usa YYYY-MM-DD."}) from exc
    return qs.filter(**{lookup: fecha_valida})


class LoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_scope = "login"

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


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        Token.objects.filter(user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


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
        return _filtrar_id(super().get_queryset(), self.request, "programa", "programa_id")


class CompetenciaResultadoViewSet(viewsets.ModelViewSet):
    queryset = CompetenciaResultado.objects.select_related("competencia", "resultado")
    serializer_class = CompetenciaResultadoSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def get_queryset(self):
        return _filtrar_id(super().get_queryset(), self.request, "competencia", "competencia_id")


class ProyectoFormativoViewSet(viewsets.ModelViewSet):
    queryset = ProyectoFormativo.objects.select_related("programa")
    serializer_class = ProyectoFormativoSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def get_queryset(self):
        return _filtrar_id(super().get_queryset(), self.request, "programa", "programa_id")


class ActividadProyectoViewSet(viewsets.ModelViewSet):
    queryset = ActividadProyecto.objects.select_related("proyecto")
    serializer_class = ActividadProyectoSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def get_queryset(self):
        return _filtrar_id(super().get_queryset(), self.request, "proyecto", "proyecto_id")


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
        return _filtrar_id(super().get_queryset(), self.request, "resultado", "resultado_id")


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
        return _filtrar_id(super().get_queryset(), self.request, "departamento", "departamento_id")


class AmbienteViewSet(viewsets.ModelViewSet):
    queryset = Ambiente.objects.select_related("municipio", "municipio__departamento")
    serializer_class = AmbienteSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def get_queryset(self):
        return _filtrar_id(super().get_queryset(), self.request, "municipio", "municipio_id")


def _parsear_periodo(request):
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
        return Response(calcular_carga_mensual_general(self.get_queryset(), anio, mes))


class DocenteResultadoViewSet(viewsets.ModelViewSet):
    queryset = DocenteResultado.objects.select_related("docente", "resultado")
    serializer_class = DocenteResultadoSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_DOCENTES

    def get_queryset(self):
        return _filtrar_id(super().get_queryset(), self.request, "docente", "docente_id")


class FichaViewSet(viewsets.ModelViewSet):
    queryset = Ficha.objects.select_related("programa")
    serializer_class = FichaSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_CURRICULAR

    def get_queryset(self):
        return _filtrar_id(super().get_queryset(), self.request, "programa", "programa_id")


def _validar_propiedad_docente(user, serializer, mensaje: str):
    if obtener_rol(user) == RolUsuario.DOCENTE:
        docente = serializer.validated_data.get(
            "docente", getattr(serializer.instance, "docente", None)
        )
        if not docente or docente.usuario_id != user.id:
            raise PermissionDenied(mensaje)


class DisponibilidadDocenteViewSet(viewsets.ModelViewSet):
    queryset = DisponibilidadDocente.objects.select_related("docente")
    serializer_class = DisponibilidadDocenteSerializer
    permission_classes = [PermisoDisponibilidadDocente]

    def get_queryset(self):
        return _filtrar_id(super().get_queryset(), self.request, "docente", "docente_id")

    def perform_create(self, serializer):
        _validar_propiedad_docente(
            self.request.user,
            serializer,
            "Un docente solo puede gestionar su propia disponibilidad.",
        )
        serializer.save()

    def perform_update(self, serializer):
        _validar_propiedad_docente(
            self.request.user,
            serializer,
            "Un docente solo puede gestionar su propia disponibilidad.",
        )
        serializer.save()


class DisponibilidadAmbienteViewSet(viewsets.ModelViewSet):
    queryset = DisponibilidadAmbiente.objects.select_related("ambiente")
    serializer_class = DisponibilidadAmbienteSerializer
    permission_classes = [LecturaAutenticadaEscrituraPorRol]
    roles_escritura = ROLES_PROGRAMACION

    def get_queryset(self):
        return _filtrar_id(super().get_queryset(), self.request, "ambiente", "ambiente_id")


class RestriccionDocenteViewSet(viewsets.ModelViewSet):
    queryset = RestriccionDocente.objects.select_related("docente")
    serializer_class = RestriccionDocenteSerializer
    permission_classes = [PermisoDisponibilidadDocente]

    def get_queryset(self):
        return _filtrar_id(super().get_queryset(), self.request, "docente", "docente_id")

    def perform_create(self, serializer):
        _validar_propiedad_docente(
            self.request.user,
            serializer,
            "Un docente solo puede registrar sus propias restricciones.",
        )
        serializer.save()

    def perform_update(self, serializer):
        _validar_propiedad_docente(
            self.request.user,
            serializer,
            "Un docente solo puede modificar sus propias restricciones.",
        )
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
        qs = _filtrar_id(qs, self.request, "ficha", "ficha_id")
        qs = _filtrar_id(qs, self.request, "ambiente", "ambiente_id")
        if self.request.query_params.get("docente"):
            qs = _filtrar_id(qs, self.request, "docente", "docentes_asignados__docente_id").distinct()
        qs = _filtrar_fecha(qs, self.request, "fecha_inicio", "fecha__gte")
        qs = _filtrar_fecha(qs, self.request, "fecha_fin", "fecha__lte")
        return qs

    @action(detail=False, methods=["post"], url_path="validar")
    def validar(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        raw_sesion_id = request.data.get("sesion_id")
        sesion_id = (
            _parsear_entero(raw_sesion_id, "sesion_id")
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
        return _filtrar_id(super().get_queryset(), self.request, "sesion", "sesion_id")

    def perform_update(self, serializer):
        if obtener_rol(self.request.user) not in ROLES_PROGRAMACION:
            raise PermissionDenied("Solo coordinacion o jefatura puede aprobar o actualizar novedades.")
        serializer.save()

    def perform_destroy(self, instance):
        if obtener_rol(self.request.user) not in ROLES_PROGRAMACION:
            raise PermissionDenied("Solo coordinacion o jefatura puede eliminar novedades.")
        instance.delete()


class UsuarioViewSet(viewsets.ModelViewSet):
    queryset = User.objects.select_related("perfil").order_by("username")
    serializer_class = UsuarioSerializer
    permission_classes = [SoloAdmin]

    def perform_destroy(self, instance):
        if instance.id == self.request.user.id:
            raise ValidationError({"detail": "No puedes eliminar tu propia cuenta."})
        instance.delete()
