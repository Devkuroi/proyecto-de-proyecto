export const ROLES_USUARIO = [
  'ADMIN',
  'DECANATURA',
  'JEFE_DEPARTAMENTO',
  'COORDINADOR',
  'PROGRAMADOR',
  'DOCENTE',
] as const;

export type RolUsuario = (typeof ROLES_USUARIO)[number];

export interface AuthUser {
  user_id: number;
  username: string;
  rol: RolUsuario;
}

export interface UsuarioSistema {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  rol: RolUsuario;
  is_active: boolean;
  is_superuser: boolean;
}

export interface Programa {
  id: number;
  codigo: string;
  nombre: string;
  nivel_formacion: string;
  duracion_horas: number;
  estado: 'ACTIVO' | 'INACTIVO';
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
  estado: 'ACTIVO' | 'INACTIVO';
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
  codigo: string;
  nombre: string;
  tipo: string;
  capacidad_aprendices: number;
  estado: 'ACTIVO' | 'INACTIVO';
}

export interface Docente {
  id: number;
  identificacion: string;
  nombres: string;
  apellidos: string;
  correo: string;
  telefono: string;
  tipo_vinculacion: string;
  horas_meta_mensual: string;
  estado: 'ACTIVO' | 'INACTIVO';
}

export interface DocenteResultado {
  id: number;
  docente: number;
  docente_nombre?: string;
  resultado: number;
  resultado_nombre?: string;
  autorizado: boolean;
}

export interface Ficha {
  id: number;
  numero_ficha: string;
  programa: number;
  programa_nombre?: string;
  jornada: 'MANANA' | 'TARDE' | 'NOCHE';
  numero_aprendices: number;
  fecha_inicio: string;
  fecha_fin: string;
  estado: 'ACTIVO' | 'INACTIVO';
}

export interface DisponibilidadDocente {
  id: number;
  docente: number;
  dia_semana: number;
  jornada: string;
  hora_inicio: string;
  hora_fin: string;
  disponible: boolean;
}

export interface DisponibilidadAmbiente {
  id: number;
  ambiente: number;
  dia_semana: number;
  jornada: string;
  hora_inicio: string;
  hora_fin: string;
  disponible: boolean;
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
  jornada: 'MANANA' | 'TARDE' | 'NOCHE';
  hora_inicio: string;
  hora_fin: string;
  duracion_horas: string;
  estado: 'PROGRAMADA' | 'REPROGRAMADA' | 'CANCELADA' | 'EJECUTADA';
  observaciones: string;
  docentes: SesionDocenteItem[];
  resultados: SesionResultadoItem[];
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
  estado: 'Pendiente' | 'Cumplido' | 'Excedido';
}

export interface NovedadProgramacion {
  id: number;
  sesion: number;
  tipo_novedad: string;
  fecha: string;
  descripcion: string;
  estado: string;
  usuario: number;
  usuario_nombre?: string;
}
