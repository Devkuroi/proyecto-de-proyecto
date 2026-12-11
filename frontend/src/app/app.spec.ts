import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { of } from 'rxjs';
import { App } from './app';
import { routes } from './app.routes';
import { ApiService } from './core/api.service';
import { authInterceptor } from './core/auth.interceptor';
import { API_BASE, AuthService } from './core/auth.service';
import { CargaDocenteComponent } from './pages/carga-docente/carga-docente.component';
import { CatalogoComponent } from './pages/catalogo/catalogo.component';
import { CatalogoProgramasComponent } from './pages/catalogo/catalogo-programas/catalogo-programas.component';
import { DocentesComponent } from './pages/docentes/docentes.component';
import { LoginComponent } from './pages/login/login.component';
import { NovedadesComponent } from './pages/novedades/novedades.component';
import { ProgramacionComponent } from './pages/programacion/programacion.component';
import { UsuariosComponent } from './pages/usuarios/usuarios.component';

describe('EducaSync Frontend', () => {
  const mockApi = {
    list: vi.fn((_recurso?: string) => of([] as unknown[])),
    create: vi.fn(() => of({})),
    update: vi.fn(() => of({})),
    remove: vi.fn(() => of(void 0)),
    validarSesion: vi.fn(() => of({ valido: true, duracion_horas: '3.00' })),
    guardarSesion: vi.fn(() => of({})),
    cargaMensual: vi.fn(() => of([])),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [
        App,
        LoginComponent,
        ProgramacionComponent,
        CargaDocenteComponent,
        CatalogoComponent,
        DocentesComponent,
        NovedadesComponent,
        UsuariosComponent,
      ],
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: ApiService, useValue: mockApi },
      ],
    }).compileComponents();
  });

  it('crea la aplicacion con las 5 rutas base y agrega Gestion de usuarios para ADMIN', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.componentInstance.navItems().length).toBe(5);
    const auth = TestBed.inject(AuthService);
    auth.user.set({ user_id: 1, username: 'admin', rol: 'ADMIN' });
    expect(fixture.componentInstance.navItems().length).toBe(6);
    expect(fixture.componentInstance.navItems().some((i) => i.path === '/usuarios')).toBe(true);
  });

  it('distingue estado vacio filtrado en ProgramacionComponent y expone estado al editar', () => {
    const auth = TestBed.inject(AuthService);
    auth.user.set({ user_id: 1, username: 'admin', rol: 'ADMIN' });

    const fixture = TestBed.createComponent(ProgramacionComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    expect(comp.hayFiltrosActivos()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Aún no hay sesiones programadas');

    comp.filtroFicha = '1';
    comp.cargarSesiones();
    fixture.detectChanges();
    expect(comp.filtrosAplicados()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Limpiar filtros');

    comp.abrirModal({
      id: 9,
      ficha: 1,
      ambiente: 1,
      fecha: '2026-10-05',
      dia_semana: 1,
      jornada: 'MANANA',
      hora_inicio: '08:00:00',
      hora_fin: '11:00:00',
      duracion_horas: '3.00',
      estado: 'REPROGRAMADA',
      observaciones: '',
      docentes: [{ docente: 1, horas_asignadas: '3.00' }],
      resultados: [{ resultado: 1, horas_asignadas: '3.00' }],
    });
    fixture.detectChanges();
    expect(comp.modalAbierto()).toBe(true);
    expect(fixture.nativeElement.querySelector('#s-estado')).toBeTruthy();

    comp.onEscape();
    expect(comp.modalAbierto()).toBe(false);
  });

  it('expone aria-selected en las pestanas de CatalogoComponent y DocentesComponent', () => {
    const cat = TestBed.createComponent(CatalogoComponent);
    cat.detectChanges();
    const catTabs = cat.nativeElement.querySelectorAll('[role="tab"]');
    expect(catTabs.length).toBe(5);
    expect(catTabs[0].getAttribute('aria-selected')).toBe('true');
    expect(catTabs[1].getAttribute('aria-selected')).toBe('false');

    const doc = TestBed.createComponent(DocentesComponent);
    doc.detectChanges();
    const docTabs = doc.nativeElement.querySelectorAll('[role="tab"]');
    expect(docTabs.length).toBe(3);
    expect(docTabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('renderiza estados vacios en CargaDocenteComponent y NovedadesComponent', () => {
    const carga = TestBed.createComponent(CargaDocenteComponent);
    carga.detectChanges();
    expect(carga.nativeElement.textContent).toContain('No hay docentes registrados');
    expect(carga.nativeElement.textContent).toContain('Gestionar usuarios y docentes');

    const nov = TestBed.createComponent(NovedadesComponent);
    nov.detectChanges();
    expect(nov.nativeElement.textContent).toContain('Aún no se han registrado novedades');
  });

  it('alterna visibilidad de contraseña con ojo cerrado y abierto en LoginComponent', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    const input: HTMLInputElement = fixture.nativeElement.querySelector('#password');
    const toggle: HTMLButtonElement = fixture.nativeElement.querySelector('.password-toggle');

    expect(input.type).toBe('password');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toBe('Mostrar contraseña');

    toggle.click();
    fixture.detectChanges();
    expect(input.type).toBe('text');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(toggle.getAttribute('aria-label')).toBe('Ocultar contraseña');

    toggle.click();
    fixture.detectChanges();
    expect(input.type).toBe('password');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
  });

  it('actualiza isAuthenticated reactivamente al iniciar sesión después de estado inicial vacío', () => {
    const auth = TestBed.inject(AuthService);
    const httpMock = TestBed.inject(HttpTestingController);

    // Evaluar isAuthenticated cuando no hay token ni usuario (caso que antes quedaba cacheado en false)
    expect(auth.isAuthenticated()).toBe(false);

    let received = false;
    auth.login('admin', 'secret').subscribe(() => {
      received = true;
    });

    const req = httpMock.expectOne(`${API_BASE}/auth/login/`);
    expect(req.request.method).toBe('POST');
    req.flush({ token: 'tok-123', user_id: 1, username: 'admin', rol: 'ADMIN' });

    expect(received).toBe(true);
    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.isAdmin()).toBe(true);
    httpMock.verify();
  });

  it('renderiza la sección de gestión de usuarios y permite editar un usuario', async () => {
    const auth = TestBed.inject(AuthService);
    auth.user.set({ user_id: 1, username: 'admin', rol: 'ADMIN' });

    const usuarioEjemplo = {
      id: 7,
      username: 'coord1',
      first_name: 'Laura',
      last_name: 'Mendez',
      email: 'laura@educasync.edu.co',
      rol: 'COORDINADOR' as const,
      is_active: true,
      is_superuser: false,
    };
    mockApi.list.mockImplementation((recurso?: string) =>
      of(recurso === 'usuarios' ? [usuarioEjemplo] : [])
    );

    const fixture = TestBed.createComponent(UsuariosComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Gestión de usuarios');
    const editarBtn = Array.from(
      fixture.nativeElement.querySelectorAll('tbody button') as NodeListOf<HTMLButtonElement>
    ).find((b) => b.textContent?.trim() === 'Editar');
    expect(editarBtn).toBeTruthy();

    editarBtn!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const usernameInput: HTMLInputElement = fixture.nativeElement.querySelector('#u-username');
    const firstInput: HTMLInputElement = fixture.nativeElement.querySelector('#u-first');
    const rolSelect: HTMLSelectElement = fixture.nativeElement.querySelector('#u-rol');
    expect(fixture.nativeElement.textContent).toContain('Editar usuario');
    expect(usernameInput.value).toBe('coord1');
    expect(firstInput.value).toBe('Laura');
    expect(rolSelect.value).toBe('COORDINADOR');

    fixture.componentInstance.firstName.set('Laura Sofia');
    fixture.componentInstance.guardar();
    expect(mockApi.update).toHaveBeenCalledWith(
      'usuarios',
      7,
      expect.objectContaining({
        username: 'coord1',
        first_name: 'Laura Sofia',
        rol: 'COORDINADOR',
      })
    );
  });

  it('revoca token en servidor al cerrar sesion y limpia sesion ante 401 en interceptor', () => {
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpClient);
    const httpMock = TestBed.inject(HttpTestingController);
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    auth.token.set('tok-activo');
    auth.user.set({ user_id: 2, username: 'decano', rol: 'DECANATURA' });
    expect(auth.canManageDocentes()).toBe(true);
    expect(auth.canManageCatalog()).toBe(false);
    expect(auth.canManageSchedule()).toBe(false);
    expect(auth.canManageDisponibilidadDocente()).toBe(false);

    // Un 401 invalida automaticamente la sesion local y redirige a /login
    let statusError = 0;
    http.get(`${API_BASE}/auth/me/`).subscribe({
      error: (err) => {
        statusError = err.status;
      },
    });
    const meReq = httpMock.expectOne(`${API_BASE}/auth/me/`);
    expect(meReq.request.headers.get('Authorization')).toBe('Token tok-activo');
    meReq.flush({ detail: 'Token invalido' }, { status: 401, statusText: 'Unauthorized' });
    expect(statusError).toBe(401);
    expect(auth.isAuthenticated()).toBe(false);
    expect(navSpy).toHaveBeenCalledWith(['/login']);

    // Logout explicito limpia estado local y envia POST /auth/logout/
    auth.token.set('tok-salida');
    auth.user.set({ user_id: 1, username: 'admin', rol: 'ADMIN' });
    auth.logout();
    expect(auth.isAuthenticated()).toBe(false);
    const logoutReq = httpMock.expectOne(`${API_BASE}/auth/logout/`);
    expect(logoutReq.request.method).toBe('POST');
    expect(logoutReq.request.headers.get('Authorization')).toBe('Token tok-salida');
    logoutReq.flush(null, { status: 204, statusText: 'No Content' });
    httpMock.verify();
  });

  it('recarga solo el recurso modificado en CatalogoComponent en lugar de los 13 endpoints', () => {
    const auth = TestBed.inject(AuthService);
    auth.user.set({ user_id: 1, username: 'admin', rol: 'ADMIN' });

    const fixture = TestBed.createComponent(CatalogoComponent);
    fixture.detectChanges();
    expect(mockApi.list).toHaveBeenCalledTimes(13);

    mockApi.list.mockClear();
    const childDebug = fixture.debugElement.children
      .flatMap((c) => [c, ...c.children])
      .find((el) => el.componentInstance instanceof CatalogoProgramasComponent);
    expect(childDebug).toBeTruthy();

    const subComp = childDebug!.componentInstance as CatalogoProgramasComponent;
    subComp.formPrograma = {
      codigo: 'P-99',
      nombre: 'Analitica',
      nivel_formacion: 'Tecnólogo',
      duracion_horas: 2200,
    };
    subComp.crearPrograma();

    expect(mockApi.create).toHaveBeenCalledWith('programas', expect.objectContaining({ codigo: 'P-99' }));
    expect(mockApi.list).toHaveBeenCalledTimes(1);
    expect(mockApi.list).toHaveBeenCalledWith('programas');
  });
});
