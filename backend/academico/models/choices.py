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
