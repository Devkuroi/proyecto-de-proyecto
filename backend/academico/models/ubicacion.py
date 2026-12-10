from django.core.validators import MinValueValidator
from django.db import models

from .choices import EstadoGeneral, TipoAmbiente


class Departamento(models.Model):
    codigo = models.CharField(max_length=10, unique=True)
    nombre = models.CharField(max_length=100, unique=True)

    class Meta:
        db_table = "departamento"
        ordering = ["nombre"]

    def __str__(self):
        return self.nombre


class Municipio(models.Model):
    departamento = models.ForeignKey(Departamento, on_delete=models.PROTECT, related_name="municipios")
    codigo = models.CharField(max_length=15, unique=True)
    nombre = models.CharField(max_length=100)

    class Meta:
        db_table = "municipio"
        ordering = ["nombre"]

    def __str__(self):
        return f"{self.nombre} ({self.departamento.nombre})"


class Ambiente(models.Model):
    municipio = models.ForeignKey(Municipio, on_delete=models.PROTECT, related_name="ambientes")
    codigo = models.CharField(max_length=30, unique=True)
    nombre = models.CharField(max_length=150)
    tipo = models.CharField(max_length=30, choices=TipoAmbiente.choices, default=TipoAmbiente.AULA)
    capacidad_aprendices = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    estado = models.CharField(max_length=20, choices=EstadoGeneral.choices, default=EstadoGeneral.ACTIVO)

    class Meta:
        db_table = "ambiente"
        ordering = ["codigo"]

    def __str__(self):
        return f"{self.codigo} - {self.nombre}"
