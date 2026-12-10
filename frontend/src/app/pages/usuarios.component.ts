import { Component, ElementRef, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, extractErrorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { RolUsuario, UsuarioSistema } from '../core/models';

const ROLES: { value: RolUsuario; label: string }[] = [
  { value: 'ADMIN', label: 'Administrador académico' },
  { value: 'DECANATURA', label: 'Decanatura' },
  { value: 'JEFE_DEPARTAMENTO', label: 'Jefe de departamento' },
  { value: 'COORDINADOR', label: 'Coordinador académico' },
  { value: 'PROGRAMADOR', label: 'Programador académico' },
  { value: 'DOCENTE', label: 'Docente' },
];

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [FormsModule],
  template: `
    <header class="module-header">
      <h1>Gestión de usuarios</h1>
    </header>

    @if (feedbackError()) {
      <div class="alert alert-err" role="alert">{{ feedbackError() }}</div>
    }
    @if (feedbackOk()) {
      <div class="alert alert-ok" role="status">{{ feedbackOk() }}</div>
    }

    <div class="split-workspace">
      <section #formPanel class="panel" [class.panel-editing]="editandoId() !== null" aria-label="Formulario de usuario">
        <h2>{{ editandoId() ? 'Editar usuario' : 'Nuevo usuario' }}</h2>
        <form class="field-grid" style="margin-top: 0.9rem;" (ngSubmit)="guardar()" novalidate>
          <div class="field">
            <label for="u-username">Usuario</label>
            <input
              #usernameInput
              id="u-username"
              name="username"
              type="text"
              autocomplete="off"
              required
              [ngModel]="username()"
              (ngModelChange)="username.set($event)"
            />
          </div>

          <div class="field">
            <label for="u-rol">Rol</label>
            <select
              id="u-rol"
              name="rol"
              [ngModel]="rol()"
              (ngModelChange)="rol.set($event)"
              [disabled]="esPropioUsuario(editandoId())"
            >
              @for (r of roles; track r.value) {
                <option [value]="r.value">{{ r.label }}</option>
              }
            </select>
          </div>

          <div class="field">
            <label for="u-first">Nombres</label>
            <input
              id="u-first"
              name="firstName"
              type="text"
              [ngModel]="firstName()"
              (ngModelChange)="firstName.set($event)"
            />
          </div>

          <div class="field">
            <label for="u-last">Apellidos</label>
            <input
              id="u-last"
              name="lastName"
              type="text"
              [ngModel]="lastName()"
              (ngModelChange)="lastName.set($event)"
            />
          </div>

          <div class="field" style="grid-column: 1 / -1;">
            <label for="u-email">Correo electrónico</label>
            <input
              id="u-email"
              name="email"
              type="email"
              [ngModel]="email()"
              (ngModelChange)="email.set($event)"
            />
          </div>

          <div class="field" style="grid-column: 1 / -1;">
            <label for="u-password">
              {{ editandoId() ? 'Nueva contraseña (opcional)' : 'Contraseña' }}
            </label>
            <div class="password-wrap">
              <input
                id="u-password"
                name="password"
                [type]="showPassword() ? 'text' : 'password'"
                autocomplete="new-password"
                [required]="!editandoId()"
                [ngModel]="password()"
                (ngModelChange)="password.set($event)"
              />
              <button
                type="button"
                class="password-toggle"
                (click)="showPassword.set(!showPassword())"
                [attr.aria-label]="showPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                [attr.aria-pressed]="showPassword()"
              >
                @if (showPassword()) {
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                } @else {
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M3 10.5c2.2 3.2 5.3 4.8 9 4.8s6.8-1.6 9-4.8" />
                    <path d="M6.5 14l-1.2 2.5" />
                    <path d="M12 15.3v2.7" />
                    <path d="M17.5 14l1.2 2.5" />
                  </svg>
                }
              </button>
            </div>
          </div>

          <label class="check-row">
            <input
              type="checkbox"
              name="isActive"
              [ngModel]="isActive()"
              (ngModelChange)="isActive.set($event)"
              [disabled]="esPropioUsuario(editandoId())"
            />
            Usuario activo
          </label>

          <div class="actions-row" style="grid-column: 1 / -1; margin-top: 0;">
            <button type="submit" class="btn btn-primary" [disabled]="guardando()">
              {{ guardando() ? 'Guardando...' : editandoId() ? 'Guardar cambios' : 'Crear usuario' }}
            </button>
            @if (editandoId()) {
              <button type="button" class="btn" (click)="cancelarEdicion()">Cancelar</button>
            }
          </div>
        </form>
      </section>

      <section class="panel" aria-label="Listado de usuarios">
        @if (loading()) {
          <div class="state-box" role="status"><p>Cargando usuarios...</p></div>
        } @else if (error()) {
          <div class="state-box" role="alert">
            <p>{{ error() }}</p>
            <button type="button" class="btn btn-primary" (click)="cargarUsuarios()">Reintentar</button>
          </div>
        } @else if (usuarios().length === 0) {
          <div class="state-box"><p>No hay usuarios registrados.</p></div>
        } @else {
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Nombre</th>
                  <th>Correo</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                @for (u of usuarios(); track u.id) {
                  <tr [class.row-editing]="editandoId() === u.id">
                    <td>
                      <strong>{{ u.username }}</strong>
                      @if (u.is_superuser) {
                        <span class="role-hint">Superusuario</span>
                      }
                    </td>
                    <td>{{ nombreCompleto(u) }}</td>
                    <td>{{ u.email || 'Sin correo' }}</td>
                    <td>{{ etiquetaRol(u.rol) }}</td>
                    <td>
                      <span class="status-tag" [class]="u.is_active ? 'status-ok' : 'status-err'">
                        {{ u.is_active ? 'ACTIVO' : 'INACTIVO' }}
                      </span>
                    </td>
                    <td>
                      <div class="row-actions">
                        <button
                          type="button"
                          class="btn btn-sm"
                          [class.btn-primary]="editandoId() === u.id"
                          (click)="editar(u)"
                        >
                          {{ editandoId() === u.id ? 'Editando' : 'Editar' }}
                        </button>
                        <button
                          type="button"
                          class="btn btn-sm"
                          [disabled]="esPropioUsuario(u.id)"
                          (click)="alternarEstado(u)"
                        >
                          {{ u.is_active ? 'Desactivar' : 'Activar' }}
                        </button>
                        <button
                          type="button"
                          class="btn btn-sm btn-danger"
                          [disabled]="esPropioUsuario(u.id)"
                          (click)="eliminar(u)"
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </div>
  `,
  styles: `
    .panel-editing {
      border-color: var(--accent);
    }
    .row-editing {
      background: var(--surface-alt);
    }
    .check-row {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      min-height: 44px;
      grid-column: 1 / -1;
      font-size: 0.92rem;
    }
    .check-row input {
      width: 18px;
      height: 18px;
    }
    .password-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }
    .password-wrap input {
      padding-right: 3rem;
    }
    .password-toggle {
      position: absolute;
      right: 0;
      top: 0;
      bottom: 0;
      width: 44px;
      min-height: 44px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      border: 1px solid transparent;
      border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
      background: transparent;
      color: var(--ink-muted);
      cursor: pointer;
      transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
    }
    .password-toggle:hover {
      background: var(--surface-alt);
      color: var(--ink);
    }
    .password-toggle:focus-visible {
      outline: none;
      background: var(--ink);
      border-color: var(--ink);
      color: var(--bg);
    }
    .row-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
    }
    .role-hint {
      display: block;
      font-size: 0.78rem;
      color: var(--ink-muted);
    }
  `,
})
export class UsuariosComponent implements OnInit {
  @ViewChild('formPanel') formPanel?: ElementRef<HTMLElement>;
  @ViewChild('usernameInput') usernameInput?: ElementRef<HTMLInputElement>;

  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  readonly roles = ROLES;
  readonly usuarios = signal<UsuarioSistema[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly guardando = signal(false);
  readonly feedbackOk = signal('');
  readonly feedbackError = signal('');
  readonly editandoId = signal<number | null>(null);
  readonly showPassword = signal(false);

  readonly username = signal('');
  readonly firstName = signal('');
  readonly lastName = signal('');
  readonly email = signal('');
  readonly rol = signal<RolUsuario>('DOCENTE');
  readonly isActive = signal(true);
  readonly password = signal('');

  ngOnInit(): void {
    this.cargarUsuarios();
  }

  cargarUsuarios(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.list<UsuarioSistema>('usuarios').subscribe({
      next: (data) => {
        this.usuarios.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  guardar(): void {
    this.feedbackOk.set('');
    this.feedbackError.set('');
    const usernameVal = this.username().trim();
    if (!usernameVal) {
      this.feedbackError.set('El nombre de usuario es obligatorio.');
      return;
    }
    const id = this.editandoId();
    const passwordVal = this.password();
    if (!id && passwordVal.length < 6) {
      this.feedbackError.set('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (id && passwordVal && passwordVal.length < 6) {
      this.feedbackError.set('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }

    const payload: Record<string, unknown> = {
      username: usernameVal,
      first_name: this.firstName().trim(),
      last_name: this.lastName().trim(),
      email: this.email().trim(),
    };
    if (!this.esPropioUsuario(id)) {
      payload['rol'] = this.rol();
      payload['is_active'] = this.isActive();
    }
    if (passwordVal) {
      payload['password'] = passwordVal;
    }

    this.guardando.set(true);
    const req$ = id
      ? this.api.update<UsuarioSistema>('usuarios', id, payload)
      : this.api.create<UsuarioSistema>('usuarios', payload);

    req$.subscribe({
      next: (saved) => {
        this.guardando.set(false);
        if (id && this.esPropioUsuario(id) && saved?.username) {
          const current = this.auth.user();
          if (current) {
            const updated = { ...current, username: saved.username };
            localStorage.setItem('educasync_user', JSON.stringify(updated));
            this.auth.user.set(updated);
          }
        }
        this.feedbackOk.set(id ? 'Usuario actualizado correctamente.' : 'Usuario creado correctamente.');
        this.cancelarEdicion();
        this.cargarUsuarios();
      },
      error: (err) => {
        this.guardando.set(false);
        this.feedbackError.set(extractErrorMessage(err));
      },
    });
  }

  editar(u: UsuarioSistema): void {
    this.feedbackOk.set('');
    this.feedbackError.set('');
    this.editandoId.set(u.id);
    this.showPassword.set(false);
    this.username.set(u.username ?? '');
    this.firstName.set(u.first_name ?? '');
    this.lastName.set(u.last_name ?? '');
    this.email.set(u.email ?? '');
    this.rol.set(u.rol ?? 'DOCENTE');
    this.isActive.set(Boolean(u.is_active));
    this.password.set('');

    const panel = this.formPanel?.nativeElement;
    if (panel && typeof panel.scrollIntoView === 'function') {
      panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    this.usernameInput?.nativeElement.focus();
  }

  cancelarEdicion(): void {
    this.editandoId.set(null);
    this.showPassword.set(false);
    this.username.set('');
    this.firstName.set('');
    this.lastName.set('');
    this.email.set('');
    this.rol.set('DOCENTE');
    this.isActive.set(true);
    this.password.set('');
  }

  alternarEstado(u: UsuarioSistema): void {
    this.feedbackOk.set('');
    this.feedbackError.set('');
    this.api.update<UsuarioSistema>('usuarios', u.id, { is_active: !u.is_active }).subscribe({
      next: () => {
        this.feedbackOk.set(
          u.is_active ? `Usuario ${u.username} desactivado.` : `Usuario ${u.username} activado.`
        );
        this.cargarUsuarios();
      },
      error: (err) => this.feedbackError.set(extractErrorMessage(err)),
    });
  }

  eliminar(u: UsuarioSistema): void {
    this.feedbackOk.set('');
    this.feedbackError.set('');
    if (!confirm(`¿Eliminar el usuario "${u.username}"? Esta acción no se puede deshacer.`)) {
      return;
    }
    this.api.remove('usuarios', u.id).subscribe({
      next: () => {
        this.feedbackOk.set(`Usuario ${u.username} eliminado.`);
        if (this.editandoId() === u.id) {
          this.cancelarEdicion();
        }
        this.cargarUsuarios();
      },
      error: (err) => this.feedbackError.set(extractErrorMessage(err)),
    });
  }

  esPropioUsuario(id: number | null): boolean {
    return id !== null && this.auth.user()?.user_id === id;
  }

  nombreCompleto(u: UsuarioSistema): string {
    const full = `${u.first_name ?? ''} ${u.last_name ?? ''}`.trim();
    return full || 'Sin nombre';
  }

  etiquetaRol(rol: RolUsuario): string {
    return this.roles.find((r) => r.value === rol)?.label ?? rol;
  }
}
