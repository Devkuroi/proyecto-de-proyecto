from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models

from .choices import EstadoGeneral, TipoVinculacion
from .curriculo import ResultadoAprendizaje


class Docente(models.Model):
    usuario = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="docente",
    )
    identificacion = models.CharField(max_length=30, unique=True)
    nombres = models.CharField(max_length=100)
    apellidos = models.CharField(max_length=100)
    correo = models.EmailField(unique=True)
    telefono = models.CharField(max_length=30, blank=True)
    tipo_vinculacion = models.CharField(
        max_length=30, choices=TipoVinculacion.choices, default=TipoVinculacion.TIEMPO_COMPLETO
    )
    horas_meta_mensual = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        default=Decimal("160.00"),
        validators=[MinValueValidator(Decimal("1.00"))],
    )
    estado = models.CharField(max_length=20, choices=EstadoGeneral.choices, default=EstadoGeneral.ACTIVO)

    class Meta:
        db_table = "docente"
        ordering = ["apellidos", "nombres"]

    def __str__(self):
        return f"{self.nombres} {self.apellidos} ({self.identificacion})"


class DocenteResultado(models.Model):
    docente = models.ForeignKey(Docente, on_delete=models.CASCADE, related_name="resultados_habilitados")
    resultado = models.ForeignKey(
        ResultadoAprendizaje, on_delete=models.CASCADE, related_name="docentes_habilitados"
    )
    autorizado = models.BooleanField(default=True)

    class Meta:
        db_table = "docente_resultado"
        constraints = [
            models.UniqueConstraint(fields=["docente", "resultado"], name="uq_docente_resultado")
        ]
