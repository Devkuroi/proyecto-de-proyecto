export type EstadoGeneral = 'ACTIVO' | 'INACTIVO';

export type Jornada = 'MANANA' | 'TARDE' | 'NOCHE';

export type TipoAmbiente = 'AULA' | 'LABORATORIO' | 'TALLER' | 'AUDITORIO' | 'VIRTUAL';

export type TipoVinculacion = 'TIEMPO_COMPLETO' | 'CATEDRA' | 'PLANTA' | 'CONTRATISTA';

export type EstadoSesion = 'PROGRAMADA' | 'REPROGRAMADA' | 'CANCELADA' | 'EJECUTADA';

export type TipoNovedad =
  | 'CANCELACION'
  | 'CAMBIO_DOCENTE'
  | 'CAMBIO_AMBIENTE'
  | 'CAMBIO_HORARIO'
  | 'OTRO';

export type EstadoNovedad = 'REGISTRADA' | 'APROBADA' | 'RECHAZADA' | 'APLICADA';

export type EstadoCarga = 'Pendiente' | 'Cumplido' | 'Excedido';

export interface DisponibilidadBase {
  id: number;
  dia_semana: number;
  jornada: Jornada;
  hora_inicio: string;
  hora_fin: string;
  disponible: boolean;
}
