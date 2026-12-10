from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    ActividadAprendizajeViewSet,
    ActividadProyectoResultadoViewSet,
    ActividadProyectoViewSet,
    AmbienteViewSet,
    CompetenciaResultadoViewSet,
    CompetenciaViewSet,
    DepartamentoViewSet,
    DisponibilidadAmbienteViewSet,
    DisponibilidadDocenteViewSet,
    DocenteResultadoViewSet,
    DocenteViewSet,
    FichaViewSet,
    LoginView,
    LogoutView,
    MeView,
    MunicipioViewSet,
    NovedadProgramacionViewSet,
    ProgramaCompetenciaViewSet,
    ProgramaViewSet,
    ProgramacionSesionViewSet,
    ProyectoFormativoViewSet,
    RestriccionDocenteViewSet,
    ResultadoAprendizajeViewSet,
    UsuarioViewSet,
)

router = DefaultRouter()
router.register("programas", ProgramaViewSet)
router.register("competencias", CompetenciaViewSet)
router.register("resultados", ResultadoAprendizajeViewSet)
router.register("programa-competencias", ProgramaCompetenciaViewSet)
router.register("competencia-resultados", CompetenciaResultadoViewSet)
router.register("proyectos-formativos", ProyectoFormativoViewSet)
router.register("actividades-proyecto", ActividadProyectoViewSet)
router.register("actividad-proyecto-resultados", ActividadProyectoResultadoViewSet)
router.register("actividades-aprendizaje", ActividadAprendizajeViewSet)
router.register("departamentos", DepartamentoViewSet)
router.register("municipios", MunicipioViewSet)
router.register("ambientes", AmbienteViewSet)
router.register("docentes", DocenteViewSet)
router.register("docente-resultados", DocenteResultadoViewSet)
router.register("fichas", FichaViewSet)
router.register("disponibilidades-docente", DisponibilidadDocenteViewSet)
router.register("disponibilidades-ambiente", DisponibilidadAmbienteViewSet)
router.register("restricciones-docente", RestriccionDocenteViewSet)
router.register("sesiones", ProgramacionSesionViewSet)
router.register("novedades", NovedadProgramacionViewSet)
router.register("usuarios", UsuarioViewSet, basename="usuario")

urlpatterns = [
    path("auth/login/", LoginView.as_view(), name="api-login"),
    path("auth/logout/", LogoutView.as_view(), name="api-logout"),
    path("auth/me/", MeView.as_view(), name="api-me"),
    path("", include(router.urls)),
]
