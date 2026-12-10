import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { tap } from 'rxjs';
import { AuthUser } from './models';

export const API_BASE = 'http://127.0.0.1:8000/api';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly tokenKey = 'educasync_token';
  private readonly userKey = 'educasync_user';

  readonly token = signal<string | null>(this.readStoredToken());
  readonly user = signal<AuthUser | null>(this.readStoredUser());
  readonly isAuthenticated = computed(() => Boolean(this.token() && this.user()));

  getToken(): string | null {
    return this.token();
  }

  login(username: string, password: string) {
    return this.http
      .post<{ token: string } & AuthUser>(`${API_BASE}/auth/login/`, { username, password })
      .pipe(
        tap((res) => {
          if (!res?.token) {
            throw new Error('El servidor no devolvió un token de acceso válido.');
          }
          localStorage.setItem(this.tokenKey, res.token);
          const u: AuthUser = { user_id: res.user_id, username: res.username, rol: res.rol };
          localStorage.setItem(this.userKey, JSON.stringify(u));
          this.token.set(res.token);
          this.user.set(u);
        })
      );
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
    this.token.set(null);
    this.user.set(null);
  }

  isAdmin(): boolean {
    return this.user()?.rol === 'ADMIN';
  }

  canManageSchedule(): boolean {
    const rol = this.user()?.rol ?? '';
    return ['ADMIN', 'COORDINADOR', 'JEFE_DEPARTAMENTO', 'PROGRAMADOR'].includes(rol);
  }

  private readStoredToken(): string | null {
    try {
      return localStorage.getItem(this.tokenKey);
    } catch {
      return null;
    }
  }

  private readStoredUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(this.userKey);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  }
}
