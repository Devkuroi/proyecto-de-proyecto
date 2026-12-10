import {
  DisponibilidadBase,
  EstadoCarga,
  EstadoGeneral,
  TipoVinculacion,
} from './common.model';

export interface Docente {
  id: number;
  identificacion: string;
  nombres: string;
  apellidos: string;
  correo: string;
  telefono: string;
  tipo_vinculacion: TipoVinculacion;
  horas_meta_mensual: string;
  estado: EstadoGeneral;
}

export interface DocenteResultado {
  id: number;
  docente: number;
  docente_nombre?: string;
  resultado: number;
  resultado_nombre?: string;
  autorizado: boolean;
}

export interface DisponibilidadDocente extends DisponibilidadBase {
  docente: number;
}

export interface RestriccionDocente {
  id: number;
  docente: number;
  fecha_inicio: string;
  fecha_fin: string;
  hora_inicio: string | null;
  hora_fin: string | null;
  motivo: string;
  activo: boolean;
}

export interface CargaMensual {
  docente_id: number;
  identificacion: string;
  docente_nombre: string;
  anio: number;
  mes: number;
  horas_programadas: number;
  horas_meta_mensual: number;
  diferencia: number;
  estado: EstadoCarga;
}
