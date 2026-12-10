import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthUser, ROLES_USUARIO, RolUsuario } from './models';

export const API_BASE = environment.apiUrl;

const ROLES_VALIDOS = new Set<string>(ROLES_USUARIO);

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
          if (!res?.token || !ROLES_VALIDOS.has(res.rol)) {
            throw new Error('El servidor no devolvió una sesión de acceso válida.');
          }
          const u: AuthUser = {
            user_id: res.user_id,
            username: res.username,
            rol: res.rol as RolUsuario,
          };
          this.writeStorage(res.token, u);
          this.token.set(res.token);
          this.user.set(u);
        })
      );
  }

  clearSession(): void {
    try {
      localStorage.removeItem(this.tokenKey);
      localStorage.removeItem(this.userKey);
    } catch {
      // Ignore storage access errors in restricted browsing modes.
    }
    this.token.set(null);
    this.user.set(null);
  }

  logout(): void {
    const currentToken = this.token();
    this.clearSession();
    if (currentToken) {
      this.http
        .post(
          `${API_BASE}/auth/logout/`,
          {},
          { headers: { Authorization: `Token ${currentToken}` } }
        )
        .subscribe({ error: () => {} });
    }
  }

  updateStoredUsername(username: string): void {
    const current = this.user();
    if (!current) return;
    const updated: AuthUser = { ...current, username };
    try {
      localStorage.setItem(this.userKey, JSON.stringify(updated));
    } catch {
      // Ignore storage write failures.
    }
    this.user.set(updated);
  }

  isAdmin(): boolean {
    return this.user()?.rol === 'ADMIN';
  }

  canManageCatalog(): boolean {
    const rol = this.user()?.rol ?? '';
    return ['ADMIN', 'COORDINADOR', 'JEFE_DEPARTAMENTO'].includes(rol);
  }

  canManageDocentes(): boolean {
    const rol = this.user()?.rol ?? '';
    return ['ADMIN', 'JEFE_DEPARTAMENTO', 'DECANATURA'].includes(rol);
  }

  canManageSchedule(): boolean {
    const rol = this.user()?.rol ?? '';
    return ['ADMIN', 'COORDINADOR', 'JEFE_DEPARTAMENTO', 'PROGRAMADOR'].includes(rol);
  }

  canManageDisponibilidadDocente(): boolean {
    const rol = this.user()?.rol ?? '';
    return ['ADMIN', 'JEFE_DEPARTAMENTO', 'COORDINADOR', 'PROGRAMADOR', 'DOCENTE'].includes(rol);
  }

  private writeStorage(token: string, user: AuthUser): void {
    try {
      localStorage.setItem(this.tokenKey, token);
      localStorage.setItem(this.userKey, JSON.stringify(user));
    } catch {
      // Ignore storage write failures.
    }
  }

  private readStoredToken(): string | null {
    try {
      const value = localStorage.getItem(this.tokenKey);
      return value && value.trim() ? value : null;
    } catch {
      return null;
    }
  }

  private readStoredUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(this.userKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<AuthUser> | null;
      if (
        !parsed ||
        typeof parsed.user_id !== 'number' ||
        typeof parsed.username !== 'string' ||
        !parsed.username.trim() ||
        typeof parsed.rol !== 'string' ||
        !ROLES_VALIDOS.has(parsed.rol)
      ) {
        localStorage.removeItem(this.userKey);
        localStorage.removeItem(this.tokenKey);
        return null;
      }
      return {
        user_id: parsed.user_id,
        username: parsed.username,
        rol: parsed.rol as RolUsuario,
      };
    } catch {
      return null;
    }
  }
}
