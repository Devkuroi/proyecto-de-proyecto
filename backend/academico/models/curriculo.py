from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models

from .choices import EstadoGeneral


class Programa(models.Model):
    codigo = models.CharField(max_length=30, unique=True)
    nombre = models.CharField(max_length=150)
    nivel_formacion = models.CharField(max_length=80)
    duracion_horas = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    estado = models.CharField(max_length=20, choices=EstadoGeneral.choices, default=EstadoGeneral.ACTIVO)

    class Meta:
        db_table = "programa"
        ordering = ["codigo"]

    def __str__(self):
        return f"{self.codigo} - {self.nombre}"


class Competencia(models.Model):
    codigo = models.CharField(max_length=30, unique=True)
    nombre = models.CharField(max_length=200)
    descripcion = models.TextField(blank=True)

    class Meta:
        db_table = "competencia"
        ordering = ["codigo"]

    def __str__(self):
        return f"{self.codigo} - {self.nombre}"


class ResultadoAprendizaje(models.Model):
    codigo = models.CharField(max_length=30, unique=True)
    nombre = models.CharField(max_length=250)
    descripcion = models.TextField(blank=True)

    class Meta:
        db_table = "resultado_aprendizaje"
        ordering = ["codigo"]

    def __str__(self):
        return f"{self.codigo} - {self.nombre}"


class ProgramaCompetencia(models.Model):
    programa = models.ForeignKey(Programa, on_delete=models.CASCADE, related_name="competencias_asociadas")
    competencia = models.ForeignKey(Competencia, on_delete=models.CASCADE, related_name="programas_asociados")
    orden = models.PositiveIntegerField(default=1, validators=[MinValueValidator(1)])
    horas = models.PositiveIntegerField(validators=[MinValueValidator(1)])

    class Meta:
        db_table = "programa_competencia"
        ordering = ["programa", "orden"]
        constraints = [
            models.UniqueConstraint(
                fields=["programa", "competencia"], name="uq_programa_competencia"
            )
        ]


class CompetenciaResultado(models.Model):
    competencia = models.ForeignKey(Competencia, on_delete=models.CASCADE, related_name="resultados_asociados")
    resultado = models.ForeignKey(ResultadoAprendizaje, on_delete=models.CASCADE, related_name="competencias_asociadas")

    class Meta:
        db_table = "competencia_resultado"
        constraints = [
            models.UniqueConstraint(
                fields=["competencia", "resultado"], name="uq_competencia_resultado"
            )
        ]


class ProyectoFormativo(models.Model):
    programa = models.ForeignKey(Programa, on_delete=models.CASCADE, related_name="proyectos_formativos")
    codigo = models.CharField(max_length=30, unique=True)
    nombre = models.CharField(max_length=200)
    descripcion = models.TextField(blank=True)
    estado = models.CharField(max_length=20, choices=EstadoGeneral.choices, default=EstadoGeneral.ACTIVO)

    class Meta:
        db_table = "proyecto_formativo"
        ordering = ["codigo"]

    def __str__(self):
        return f"{self.codigo} - {self.nombre}"


class ActividadProyecto(models.Model):
    proyecto = models.ForeignKey(ProyectoFormativo, on_delete=models.CASCADE, related_name="actividades")
    codigo = models.CharField(max_length=30)
    nombre = models.CharField(max_length=200)
    fase = models.CharField(max_length=80, blank=True)
    orden = models.PositiveIntegerField(default=1, validators=[MinValueValidator(1)])

    class Meta:
        db_table = "actividad_proyecto"
        ordering = ["proyecto", "orden"]
        constraints = [
            models.UniqueConstraint(
                fields=["proyecto", "codigo"], name="uq_actividad_proyecto_codigo"
            )
        ]


class ActividadProyectoResultado(models.Model):
    actividad_proyecto = models.ForeignKey(
        ActividadProyecto, on_delete=models.CASCADE, related_name="resultados_planeados"
    )
    resultado = models.ForeignKey(
        ResultadoAprendizaje, on_delete=models.CASCADE, related_name="actividades_proyecto"
    )
    horas_planeadas = models.DecimalField(
        max_digits=6, decimal_places=2, validators=[MinValueValidator(Decimal("0.25"))]
    )

    class Meta:
        db_table = "actividad_proyecto_resultado"
        constraints = [
            models.UniqueConstraint(
                fields=["actividad_proyecto", "resultado"],
                name="uq_actividad_proyecto_resultado",
            )
        ]


class ActividadAprendizaje(models.Model):
    resultado = models.ForeignKey(
        ResultadoAprendizaje, on_delete=models.CASCADE, related_name="actividades_aprendizaje"
    )
    nombre = models.CharField(max_length=200)
    descripcion = models.TextField(blank=True)
    horas_estimadas = models.DecimalField(
        max_digits=6, decimal_places=2, validators=[MinValueValidator(Decimal("0.25"))]
    )

    class Meta:
        db_table = "actividad_aprendizaje"
        ordering = ["id"]
