from .auth import LoginView, LogoutView, MeView, UsuarioViewSet
from .curriculo import (
    ActividadAprendizajeViewSet,
    ActividadProyectoResultadoViewSet,
    ActividadProyectoViewSet,
    CompetenciaResultadoViewSet,
    CompetenciaViewSet,
    ProgramaCompetenciaViewSet,
    ProgramaViewSet,
    ProyectoFormativoViewSet,
    ResultadoAprendizajeViewSet,
)
from .disponibilidad import (
    DisponibilidadAmbienteViewSet,
    DisponibilidadDocenteViewSet,
    RestriccionDocenteViewSet,
)
from .docentes import DocenteResultadoViewSet, DocenteViewSet
from .programacion import FichaViewSet, NovedadProgramacionViewSet, ProgramacionSesionViewSet
from .ubicacion import AmbienteViewSet, DepartamentoViewSet, MunicipioViewSet

__all__ = [
    "ActividadAprendizajeViewSet",
    "ActividadProyectoResultadoViewSet",
    "ActividadProyectoViewSet",
    "AmbienteViewSet",
    "CompetenciaResultadoViewSet",
    "CompetenciaViewSet",
    "DepartamentoViewSet",
    "DisponibilidadAmbienteViewSet",
    "DisponibilidadDocenteViewSet",
    "DocenteResultadoViewSet",
    "DocenteViewSet",
    "FichaViewSet",
    "LoginView",
    "LogoutView",
    "MeView",
    "MunicipioViewSet",
    "NovedadProgramacionViewSet",
    "ProgramaCompetenciaViewSet",
    "ProgramaViewSet",
    "ProgramacionSesionViewSet",
    "ProyectoFormativoViewSet",
    "RestriccionDocenteViewSet",
    "ResultadoAprendizajeViewSet",
    "UsuarioViewSet",
]
