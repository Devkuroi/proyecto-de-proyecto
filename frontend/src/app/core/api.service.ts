import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_BASE } from './auth.service';
import { CargaMensual, ProgramacionSesion } from './models';

export function extractErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'No se pudo establecer conexión con el servidor. Verifica tu red e inténtalo de nuevo.';
    }
    const body = err.error;
    if (typeof body === 'string') return body;
    if (body && typeof body === 'object') {
      const parts: string[] = [];
      for (const [key, val] of Object.entries(body)) {
        const text = Array.isArray(val) ? val.join(' ') : String(val);
        parts.push(key === 'detail' || key === 'non_field_errors' ? text : `${key}: ${text}`);
      }
      if (parts.length) return parts.join(' | ');
    }
    return `Error HTTP ${err.status}`;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Ocurrió un error inesperado al procesar la solicitud.';
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  list<T>(resource: string, filters?: Record<string, string | number | undefined>) {
    let params = new HttpParams();
    if (filters) {
      for (const [k, v] of Object.entries(filters)) {
        if (v !== undefined && v !== '' && v !== null) {
          params = params.set(k, String(v));
        }
      }
    }
    return this.http.get<T[]>(`${API_BASE}/${resource}/`, { params });
  }

  create<T>(resource: string, payload: unknown) {
    return this.http.post<T>(`${API_BASE}/${resource}/`, payload);
  }

  update<T>(resource: string, id: number, payload: unknown) {
    return this.http.patch<T>(`${API_BASE}/${resource}/${id}/`, payload);
  }

  remove(resource: string, id: number) {
    return this.http.delete<void>(`${API_BASE}/${resource}/${id}/`);
  }

  validarSesion(payload: unknown) {
    return this.http.post<{ valido: boolean; duracion_horas: string }>(
      `${API_BASE}/sesiones/validar/`,
      payload
    );
  }

  guardarSesion(payload: unknown, id?: number) {
    return id
      ? this.update<ProgramacionSesion>('sesiones', id, payload)
      : this.create<ProgramacionSesion>('sesiones', payload);
  }

  cargaMensual(anio: number, mes: number) {
    const params = new HttpParams().set('anio', String(anio)).set('mes', String(mes));
    return this.http.get<CargaMensual[]>(`${API_BASE}/docentes/carga-mensual/`, { params });
  }
}
