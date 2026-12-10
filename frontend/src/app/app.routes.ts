import { Routes } from '@angular/router';
import { adminGuard, authGuard } from './core/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'programacion',
    loadComponent: () =>
      import('./pages/programacion/programacion.component').then((m) => m.ProgramacionComponent),
    canActivate: [authGuard],
  },
  {
    path: 'carga-docente',
    loadComponent: () =>
      import('./pages/carga-docente/carga-docente.component').then((m) => m.CargaDocenteComponent),
    canActivate: [authGuard],
  },
  {
    path: 'catalogo',
    loadComponent: () =>
      import('./pages/catalogo/catalogo.component').then((m) => m.CatalogoComponent),
    canActivate: [authGuard],
  },
  {
    path: 'docentes',
    loadComponent: () =>
      import('./pages/docentes/docentes.component').then((m) => m.DocentesComponent),
    canActivate: [authGuard],
  },
  {
    path: 'novedades',
    loadComponent: () =>
      import('./pages/novedades/novedades.component').then((m) => m.NovedadesComponent),
    canActivate: [authGuard],
  },
  {
    path: 'usuarios',
    loadComponent: () =>
      import('./pages/usuarios/usuarios.component').then((m) => m.UsuariosComponent),
    canActivate: [authGuard, adminGuard],
  },
  { path: '', pathMatch: 'full', redirectTo: 'programacion' },
  { path: '**', redirectTo: 'programacion' },
];
