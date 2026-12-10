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
