from datetime import datetime
from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class RolUsuario(models.TextChoices):
    ADMIN = "ADMIN", "Administrador academico"
    DECANATURA = "DECANATURA", "Decanatura"
    JEFE_DEPARTAMENTO = "JEFE_DEPARTAMENTO", "Jefe de departamento"
    COORDINADOR = "COORDINADOR", "Coordinador academico"
    PROGRAMADOR = "PROGRAMADOR", "Programador academico"
    DOCENTE = "DOCENTE", "Docente"


class EstadoGeneral(models.TextChoices):
    ACTIVO = "ACTIVO", "Activo"
    INACTIVO = "INACTIVO", "Inactivo"


class Jornada(models.TextChoices):
    MANANA = "MANANA", "Manana"
    TARDE = "TARDE", "Tarde"
    NOCHE = "NOCHE", "Noche"


class DiaSemana(models.IntegerChoices):
    LUNES = 1, "Lunes"
    MARTES = 2, "Martes"
    MIERCOLES = 3, "Miercoles"
    JUEVES = 4, "Jueves"
    VIERNES = 5, "Viernes"
    SABADO = 6, "Sabado"
    DOMINGO = 7, "Domingo"


class TipoVinculacion(models.TextChoices):
    TIEMPO_COMPLETO = "TIEMPO_COMPLETO", "Tiempo completo"
    CATEDRA = "CATEDRA", "Catedra"
    PLANTA = "PLANTA", "Planta"
    CONTRATISTA = "CONTRATISTA", "Contratista"


class TipoAmbiente(models.TextChoices):
    AULA = "AULA", "Aula"
    LABORATORIO = "LABORATORIO", "Laboratorio"
    TALLER = "TALLER", "Taller"
    AUDITORIO = "AUDITORIO", "Auditorio"
    VIRTUAL = "VIRTUAL", "Virtual"


class EstadoSesion(models.TextChoices):
    PROGRAMADA = "PROGRAMADA", "Programada"
    REPROGRAMADA = "REPROGRAMADA", "Reprogramada"
    CANCELADA = "CANCELADA", "Cancelada"
    EJECUTADA = "EJECUTADA", "Ejecutada"


class TipoNovedad(models.TextChoices):
    CANCELACION = "CANCELACION", "Cancelacion"
    CAMBIO_DOCENTE = "CAMBIO_DOCENTE", "Cambio de docente"
    CAMBIO_AMBIENTE = "CAMBIO_AMBIENTE", "Cambio de ambiente"
    CAMBIO_HORARIO = "CAMBIO_HORARIO", "Cambio de horario"
    OTRO = "OTRO", "Otro"


class EstadoNovedad(models.TextChoices):
    REGISTRADA = "REGISTRADA", "Registrada"
    APROBADA = "APROBADA", "Aprobada"
    RECHAZADA = "RECHAZADA", "Rechazada"
    APLICADA = "APLICADA", "Aplicada"


class PerfilUsuario(models.Model):
    usuario = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="perfil"
    )
    rol = models.CharField(max_length=30, choices=RolUsuario.choices, default=RolUsuario.DOCENTE)

    class Meta:
        db_table = "perfil_usuario"

    def __str__(self):
        return f"{self.usuario.username} ({self.rol})"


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


class DisponibilidadDocente(models.Model):
    docente = models.ForeignKey(Docente, on_delete=models.CASCADE, related_name="disponibilidades")
    dia_semana = models.PositiveSmallIntegerField(
        choices=DiaSemana.choices, validators=[MinValueValidator(1), MaxValueValidator(7)]
    )
    jornada = models.CharField(max_length=20, choices=Jornada.choices)
    hora_inicio = models.TimeField()
    hora_fin = models.TimeField()
    disponible = models.BooleanField(default=True)

    class Meta:
        db_table = "disponibilidad_docente"
        ordering = ["docente", "dia_semana", "hora_inicio"]

    def clean(self):
        if self.hora_inicio and self.hora_fin and self.hora_fin <= self.hora_inicio:
            raise ValidationError("La hora de fin debe ser mayor a la hora de inicio.")


class DisponibilidadAmbiente(models.Model):
    ambiente = models.ForeignKey(Ambiente, on_delete=models.CASCADE, related_name="disponibilidades")
    dia_semana = models.PositiveSmallIntegerField(
        choices=DiaSemana.choices, validators=[MinValueValidator(1), MaxValueValidator(7)]
    )
    jornada = models.CharField(max_length=20, choices=Jornada.choices)
    hora_inicio = models.TimeField()
    hora_fin = models.TimeField()
    disponible = models.BooleanField(default=True)

    class Meta:
        db_table = "disponibilidad_ambiente"
        ordering = ["ambiente", "dia_semana", "hora_inicio"]

    def clean(self):
        if self.hora_inicio and self.hora_fin and self.hora_fin <= self.hora_inicio:
            raise ValidationError("La hora de fin debe ser mayor a la hora de inicio.")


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
