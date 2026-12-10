from rest_framework.permissions import SAFE_METHODS, BasePermission

from .models import PerfilUsuario, RolUsuario

ROLES_CURRICULAR = frozenset(
    {RolUsuario.ADMIN, RolUsuario.COORDINADOR, RolUsuario.JEFE_DEPARTAMENTO}
)
ROLES_DOCENTES = frozenset(
    {RolUsuario.ADMIN, RolUsuario.JEFE_DEPARTAMENTO, RolUsuario.DECANATURA}
)
ROLES_PROGRAMACION = frozenset(
    {
        RolUsuario.ADMIN,
        RolUsuario.COORDINADOR,
        RolUsuario.JEFE_DEPARTAMENTO,
        RolUsuario.PROGRAMADOR,
    }
)


def obtener_rol(user) -> str:
    if not user or not user.is_authenticated:
        return ""
    if user.is_superuser:
        return RolUsuario.ADMIN
    try:
        return user.perfil.rol
    except PerfilUsuario.DoesNotExist:
        return RolUsuario.DOCENTE


class SoloAdmin(BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return obtener_rol(request.user) == RolUsuario.ADMIN


class LecturaAutenticadaEscrituraPorRol(BasePermission):
    roles_escritura = {RolUsuario.ADMIN}

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in SAFE_METHODS:
            return True
        roles = getattr(view, "roles_escritura", self.roles_escritura)
        return obtener_rol(request.user) in roles


class PermisoDisponibilidadDocente(BasePermission):
    roles_gestion = {
        RolUsuario.ADMIN,
        RolUsuario.JEFE_DEPARTAMENTO,
        RolUsuario.COORDINADOR,
        RolUsuario.PROGRAMADOR,
    }

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in SAFE_METHODS:
            return True
        rol = obtener_rol(request.user)
        return rol in self.roles_gestion or rol == RolUsuario.DOCENTE

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        rol = obtener_rol(request.user)
        if rol in self.roles_gestion:
            return True
        return obj.docente.usuario_id == request.user.id
