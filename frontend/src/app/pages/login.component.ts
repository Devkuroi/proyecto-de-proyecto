import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { extractErrorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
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
            <input
              id="password"
              name="password"
              type="password"
              autocomplete="current-password"
              required
              [(ngModel)]="password"
            />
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
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  username = '';
  password = '';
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
        this.loading.set(false);
        this.router.navigate(['/programacion']);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(extractErrorMessage(err));
      },
    });
  }
}
