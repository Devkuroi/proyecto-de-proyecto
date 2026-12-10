from django.conf import settings
from django.db import models

from .choices import RolUsuario


class PerfilUsuario(models.Model):
    usuario = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="perfil"
    )
    rol = models.CharField(max_length=30, choices=RolUsuario.choices, default=RolUsuario.DOCENTE)

    class Meta:
        db_table = "perfil_usuario"

    def __str__(self):
        return f"{self.usuario.username} ({self.rol})"
