import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, extractErrorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { RolUsuario, UsuarioSistema } from '../../core/models';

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
  templateUrl: './usuarios.component.html',
  styleUrl: './usuarios.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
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
    if (!id && passwordVal.length < 8) {
      this.feedbackError.set('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (id && passwordVal && passwordVal.length < 8) {
      this.feedbackError.set('La nueva contraseña debe tener al menos 8 caracteres.');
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
          this.auth.updateStoredUsername(saved.username);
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
