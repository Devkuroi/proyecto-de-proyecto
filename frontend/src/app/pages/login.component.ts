import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { extractErrorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="login-shell">
      <section class="panel login-card" aria-labelledby="login-title">
        <div class="login-top">
          <span class="wordmark">EducaSync</span>
        </div>

        <h1 id="login-title" style="margin-bottom: 1.25rem;">Ingreso a la plataforma</h1>

        @if (error()) {
          <div class="alert alert-err" role="alert">{{ error() }}</div>
        }

        <form (ngSubmit)="submit()" novalidate>
          <div class="field">
            <label for="username">Usuario</label>
            <input
              id="username"
              name="username"
              type="text"
              autocomplete="username"
              required
              [(ngModel)]="username"
            />
          </div>

          <div class="field" style="margin-top: 0.9rem;">
            <label for="password">Contraseña</label>
            <div class="password-wrap">
              <input
                id="password"
                name="password"
                [type]="showPassword() ? 'text' : 'password'"
                autocomplete="current-password"
                required
                [(ngModel)]="password"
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

          <div class="actions-row" style="margin-top: 1.25rem;">
            <button type="submit" class="btn btn-primary" style="width: 100%;" [disabled]="loading()">
              {{ loading() ? 'Verificando acceso...' : 'Iniciar sesión' }}
            </button>
          </div>
        </form>
      </section>
    </main>
  `,
  styles: `
    .login-shell {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 1.25rem;
    }
    .login-card {
      width: min(420px, 100%);
    }
    .login-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1.25rem;
    }
    .wordmark {
      font-family: var(--font-display);
      font-size: 1.35rem;
      font-weight: 700;
      color: var(--ink);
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
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  username = '';
  password = '';
  readonly showPassword = signal(false);
  readonly loading = signal(false);
  readonly error = signal('');

  submit(): void {
    if (!this.username.trim() || !this.password) {
      this.error.set('Ingresa tu usuario y contraseña para continuar.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.auth.login(this.username.trim(), this.password).subscribe({
      next: () => {
        this.router
          .navigate(['/programacion'])
          .then((navigated) => {
            this.loading.set(false);
            if (!navigated) {
              this.error.set('La sesión se inició, pero no se pudo abrir la pantalla principal.');
            }
          })
          .catch(() => {
            this.loading.set(false);
            this.error.set('La sesión se inició, pero ocurrió un error al redirigir.');
          });
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(extractErrorMessage(err));
      },
    });
  }
}
