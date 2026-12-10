from datetime import datetime
from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models

from .choices import DiaSemana, EstadoGeneral, EstadoNovedad, EstadoSesion, Jornada, TipoNovedad
from .curriculo import Programa, ResultadoAprendizaje
from .docentes import Docente
from .ubicacion import Ambiente


class Ficha(models.Model):
    numero_ficha = models.CharField(max_length=30, unique=True)
    programa = models.ForeignKey(Programa, on_delete=models.PROTECT, related_name="fichas")
    jornada = models.CharField(max_length=20, choices=Jornada.choices)
    numero_aprendices = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    fecha_inicio = models.DateField()
    fecha_fin = models.DateField()
    estado = models.CharField(max_length=20, choices=EstadoGeneral.choices, default=EstadoGeneral.ACTIVO)

    class Meta:
        db_table = "ficha"
        ordering = ["-fecha_inicio", "numero_ficha"]

    def clean(self):
        if self.fecha_inicio and self.fecha_fin and self.fecha_fin < self.fecha_inicio:
            raise ValidationError("La fecha de fin debe ser mayor o igual a la fecha de inicio.")

    def __str__(self):
        return f"Ficha {self.numero_ficha} ({self.jornada})"


class ProgramacionSesion(models.Model):
    ficha = models.ForeignKey(Ficha, on_delete=models.PROTECT, related_name="sesiones")
    ambiente = models.ForeignKey(Ambiente, on_delete=models.PROTECT, related_name="sesiones")
    fecha = models.DateField()
    dia_semana = models.PositiveSmallIntegerField(choices=DiaSemana.choices, editable=False)
    jornada = models.CharField(max_length=20, choices=Jornada.choices)
    hora_inicio = models.TimeField()
    hora_fin = models.TimeField()
    estado = models.CharField(max_length=20, choices=EstadoSesion.choices, default=EstadoSesion.PROGRAMADA)
    observaciones = models.TextField(blank=True)
    creado_por = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sesiones_creadas",
    )
    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "programacion_sesion"
        ordering = ["fecha", "hora_inicio"]
        indexes = [
            models.Index(fields=["ambiente", "fecha", "hora_inicio", "hora_fin"], name="idx_sesion_ambiente"),
            models.Index(fields=["ficha", "fecha"], name="idx_sesion_ficha"),
        ]

    def clean(self):
        if self.hora_inicio and self.hora_fin and self.hora_fin <= self.hora_inicio:
            raise ValidationError("La hora de fin debe ser mayor a la hora de inicio.")

    @property
    def duracion_horas(self) -> Decimal:
        inicio = datetime.combine(self.fecha, self.hora_inicio)
        fin = datetime.combine(self.fecha, self.hora_fin)
        segundos = Decimal(str((fin - inicio).total_seconds()))
        return (segundos / Decimal("3600")).quantize(Decimal("0.01"))

    def save(self, *args, **kwargs):
        self.dia_semana = self.fecha.isoweekday()
        super().save(*args, **kwargs)


class SesionDocente(models.Model):
    sesion = models.ForeignKey(ProgramacionSesion, on_delete=models.CASCADE, related_name="docentes_asignados")
    docente = models.ForeignKey(Docente, on_delete=models.PROTECT, related_name="sesiones_asignadas")
    horas_asignadas = models.DecimalField(
        max_digits=5, decimal_places=2, validators=[MinValueValidator(Decimal("0.25"))]
    )

    class Meta:
        db_table = "sesion_docente"
        constraints = [
            models.UniqueConstraint(fields=["sesion", "docente"], name="uq_sesion_docente")
        ]
        indexes = [
            models.Index(fields=["docente", "sesion"], name="idx_sesion_docente"),
        ]


class SesionResultado(models.Model):
    sesion = models.ForeignKey(ProgramacionSesion, on_delete=models.CASCADE, related_name="resultados_asignados")
    resultado = models.ForeignKey(ResultadoAprendizaje, on_delete=models.PROTECT, related_name="sesiones_asignadas")
    horas_asignadas = models.DecimalField(
        max_digits=5, decimal_places=2, validators=[MinValueValidator(Decimal("0.25"))]
    )

    class Meta:
        db_table = "sesion_resultado"
        constraints = [
            models.UniqueConstraint(fields=["sesion", "resultado"], name="uq_sesion_resultado")
        ]


class NovedadProgramacion(models.Model):
    sesion = models.ForeignKey(ProgramacionSesion, on_delete=models.CASCADE, related_name="novedades")
    tipo_novedad = models.CharField(max_length=30, choices=TipoNovedad.choices)
    fecha = models.DateTimeField(auto_now_add=True)
    descripcion = models.TextField()
    estado = models.CharField(max_length=20, choices=EstadoNovedad.choices, default=EstadoNovedad.REGISTRADA)
    usuario = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="novedades_registradas"
    )

    class Meta:
        db_table = "novedad_programacion"
        ordering = ["-fecha"]
