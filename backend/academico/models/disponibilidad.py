from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from .choices import DiaSemana, Jornada
from .docentes import Docente
from .ubicacion import Ambiente


class DisponibilidadBase(models.Model):
    dia_semana = models.PositiveSmallIntegerField(
        choices=DiaSemana.choices, validators=[MinValueValidator(1), MaxValueValidator(7)]
    )
    jornada = models.CharField(max_length=20, choices=Jornada.choices)
    hora_inicio = models.TimeField()
    hora_fin = models.TimeField()
    disponible = models.BooleanField(default=True)

    class Meta:
        abstract = True

    def clean(self):
        if self.hora_inicio and self.hora_fin and self.hora_fin <= self.hora_inicio:
            raise ValidationError("La hora de fin debe ser mayor a la hora de inicio.")


class DisponibilidadDocente(DisponibilidadBase):
    docente = models.ForeignKey(Docente, on_delete=models.CASCADE, related_name="disponibilidades")

    class Meta:
        db_table = "disponibilidad_docente"
        ordering = ["docente", "dia_semana", "hora_inicio"]


class DisponibilidadAmbiente(DisponibilidadBase):
    ambiente = models.ForeignKey(Ambiente, on_delete=models.CASCADE, related_name="disponibilidades")

    class Meta:
        db_table = "disponibilidad_ambiente"
        ordering = ["ambiente", "dia_semana", "hora_inicio"]


class RestriccionDocente(models.Model):
    docente = models.ForeignKey(Docente, on_delete=models.CASCADE, related_name="restricciones")
    fecha_inicio = models.DateField()
    fecha_fin = models.DateField()
    hora_inicio = models.TimeField(null=True, blank=True)
    hora_fin = models.TimeField(null=True, blank=True)
    motivo = models.CharField(max_length=255)
    activo = models.BooleanField(default=True)

    class Meta:
        db_table = "restriccion_docente"
        ordering = ["-fecha_inicio"]

    def clean(self):
        if self.fecha_fin < self.fecha_inicio:
            raise ValidationError("La fecha de fin de la restriccion no puede ser anterior al inicio.")
        if bool(self.hora_inicio) != bool(self.hora_fin):
            raise ValidationError("Debe especificar hora_inicio y hora_fin juntas o dejar ambas vacias.")
        if self.hora_inicio and self.hora_fin and self.hora_fin <= self.hora_inicio:
            raise ValidationError("La hora de fin de la restriccion debe ser mayor a la hora de inicio.")
