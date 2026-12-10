import {
  EstadoGeneral,
  EstadoNovedad,
  EstadoSesion,
  Jornada,
  TipoNovedad,
} from './common.model';

export interface Ficha {
  id: number;
  numero_ficha: string;
  programa: number;
  programa_nombre?: string;
  jornada: Jornada;
  numero_aprendices: number;
  fecha_inicio: string;
  fecha_fin: string;
  estado: EstadoGeneral;
}

export interface SesionDocenteItem {
  docente: number;
  docente_nombre?: string;
  horas_asignadas: string;
}

export interface SesionResultadoItem {
  resultado: number;
  resultado_nombre?: string;
  horas_asignadas: string;
}

export interface ProgramacionSesion {
  id: number;
  ficha: number;
  ficha_numero?: string;
  ambiente: number;
  ambiente_nombre?: string;
  fecha: string;
  dia_semana: number;
  jornada: Jornada;
  hora_inicio: string;
  hora_fin: string;
  duracion_horas: string;
  estado: EstadoSesion;
  observaciones: string;
  docentes: SesionDocenteItem[];
  resultados: SesionResultadoItem[];
}

export interface NovedadProgramacion {
  id: number;
  sesion: number;
  tipo_novedad: TipoNovedad;
  fecha: string;
  descripcion: string;
  estado: EstadoNovedad;
  usuario: number;
  usuario_nombre?: string;
}
