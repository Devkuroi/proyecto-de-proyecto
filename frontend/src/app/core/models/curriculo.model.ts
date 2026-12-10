import { EstadoGeneral } from './common.model';

export interface Programa {
  id: number;
  codigo: string;
  nombre: string;
  nivel_formacion: string;
  duracion_horas: number;
  estado: EstadoGeneral;
}

export interface Competencia {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string;
}

export interface ResultadoAprendizaje {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string;
}

export interface ProgramaCompetencia {
  id: number;
  programa: number;
  programa_nombre?: string;
  competencia: number;
  competencia_nombre?: string;
  orden: number;
  horas: number;
}

export interface CompetenciaResultado {
  id: number;
  competencia: number;
  competencia_nombre?: string;
  resultado: number;
  resultado_nombre?: string;
}

export interface ProyectoFormativo {
  id: number;
  programa: number;
  programa_nombre?: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  estado: EstadoGeneral;
}

export interface ActividadProyecto {
  id: number;
  proyecto: number;
  proyecto_nombre?: string;
  codigo: string;
  nombre: string;
  fase: string;
  orden: number;
}

export interface ActividadProyectoResultado {
  id: number;
  actividad_proyecto: number;
  actividad_nombre?: string;
  resultado: number;
  resultado_nombre?: string;
  horas_planeadas: string;
}

export interface ActividadAprendizaje {
  id: number;
  resultado: number;
  resultado_nombre?: string;
  nombre: string;
  descripcion: string;
  horas_estimadas: string;
}
