import { Routes } from '@angular/router';
import { adminGuard, authGuard } from './core/auth.guard';
import { CargaDocenteComponent } from './pages/carga-docente.component';
import { CatalogoComponent } from './pages/catalogo.component';
import { DocentesComponent } from './pages/docentes.component';
import { LoginComponent } from './pages/login.component';
import { NovedadesComponent } from './pages/novedades.component';
import { ProgramacionComponent } from './pages/programacion.component';
import { UsuariosComponent } from './pages/usuarios.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'programacion', component: ProgramacionComponent, canActivate: [authGuard] },
  { path: 'carga-docente', component: CargaDocenteComponent, canActivate: [authGuard] },
  { path: 'catalogo', component: CatalogoComponent, canActivate: [authGuard] },
  { path: 'docentes', component: DocentesComponent, canActivate: [authGuard] },
  { path: 'novedades', component: NovedadesComponent, canActivate: [authGuard] },
  { path: 'usuarios', component: UsuariosComponent, canActivate: [authGuard, adminGuard] },
  { path: '', pathMatch: 'full', redirectTo: 'programacion' },
  { path: '**', redirectTo: 'programacion' },
];
