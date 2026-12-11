import { DisponibilidadBase, EstadoGeneral, TipoAmbiente } from './common.model';

export interface Departamento {
  id: number;
  codigo: string;
  nombre: string;
}

export interface Municipio {
  id: number;
  departamento: number;
  departamento_nombre?: string;
  codigo: string;
  nombre: string;
}

export interface Ambiente {
  id: number;
  municipio: number;
  municipio_nombre?: string;
  departamento_nombre?: string;
  codigo: string;
  nombre: string;
  tipo: TipoAmbiente;
  capacidad_aprendices: number;
  estado: EstadoGeneral;
}

export interface DisponibilidadAmbiente extends DisponibilidadBase {
  ambiente: number;
}
