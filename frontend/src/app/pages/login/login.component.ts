import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { extractErrorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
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
