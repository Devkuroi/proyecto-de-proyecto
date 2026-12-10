import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService, extractErrorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { NovedadProgramacion, ProgramacionSesion } from '../core/models';

@Component({
  selector: 'app-novedades',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="module-header">
      <h1>Novedades y reprogramaciones</h1>
    </header>

    @if (feedbackError()) {
      <div class="alert alert-err" role="alert">{{ feedbackError() }}</div>
    }
    @if (feedbackOk()) {
      <div class="alert alert-ok" role="status">{{ feedbackOk() }}</div>
    }

    <div class="split-workspace">
      <section class="panel" aria-label="Registrar novedad">
        <h2>Registrar nueva novedad</h2>
        <form class="field-grid" style="margin-top: 0.9rem;" (ngSubmit)="registrarNovedad()">
          <div class="field">
            <label for="n-ses">Sesión afectada</label>
            <select id="n-ses" name="nSes" required [(ngModel)]="form.sesion">
              <option value="">Seleccionar sesión</option>
              @for (s of sesiones(); track s.id) {
                <option [value]="s.id">
                  #{{ s.id }} - Ficha {{ s.ficha_numero || s.ficha }} ({{ s.fecha }} {{ s.hora_inicio.slice(0, 5) }})
                </option>
              }
            </select>
          </div>

          <div class="field">
            <label for="n-tipo">Tipo de novedad</label>
            <select id="n-tipo" name="nTipo" [(ngModel)]="form.tipo_novedad">
              <option value="CANCELACION">Cancelación</option>
              <option value="CAMBIO_DOCENTE">Cambio de docente</option>
              <option value="CAMBIO_AMBIENTE">Cambio de ambiente</option>
              <option value="CAMBIO_HORARIO">Cambio de horario</option>
              <option value="OTRO">Otro</option>
            </select>
          </div>

          <div class="field" style="grid-column: 1 / -1;">
            <label for="n-desc">Descripción detallada</label>
            <textarea id="n-desc" name="nDesc" required [(ngModel)]="form.descripcion"></textarea>
          </div>

          @if (auth.canManageSchedule() && form.tipo_novedad === 'CANCELACION') {
            <label class="check-row">
              <input type="checkbox" name="aplicarCanc" [(ngModel)]="form.aplicar_cancelacion" />
              Cancelar la sesión inmediatamente al guardar
            </label>
          }

          <div class="actions-row" style="grid-column: 1 / -1; margin-top: 0;">
            <button type="submit" class="btn btn-primary" [disabled]="guardando()">
              {{ guardando() ? 'Registrando...' : 'Registrar novedad' }}
            </button>
          </div>
        </form>
      </section>

      <section class="panel" aria-label="Historial de novedades">
        @if (loading()) {
          <div class="state-box" role="status"><p>Cargando historial de novedades...</p></div>
        } @else if (error()) {
          <div class="state-box" role="alert">
            <p>{{ error() }}</p>
            <button type="button" class="btn btn-primary" (click)="cargarTodo()">Reintentar</button>
          </div>
        } @else if (novedades().length === 0) {
          <div class="state-box"><p>Aún no se han registrado novedades sobre las sesiones.</p></div>
        } @else {
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Sesión</th>
                  <th>Tipo</th>
                  <th>Descripción</th>
                  <th>Usuario</th>
                  <th>Estado</th>
                  @if (auth.canManageSchedule()) { <th>Acción</th> }
                </tr>
              </thead>
              <tbody>
                @for (n of novedades(); track n.id) {
                  <tr>
                    <td class="tabular">{{ n.fecha.slice(0, 16).replace('T', ' ') }}</td>
                    <td class="tabular">#{{ n.sesion }}</td>
                    <td>{{ n.tipo_novedad }}</td>
                    <td>{{ n.descripcion }}</td>
                    <td>{{ n.usuario_nombre || n.usuario }}</td>
                    <td>
                      <span class="status-tag" [class]="claseEstado(n.estado)">{{ n.estado }}</span>
                    </td>
                    @if (auth.canManageSchedule()) {
                      <td>
                        @if (n.estado === 'REGISTRADA') {
                          <button type="button" class="btn btn-sm" [disabled]="guardando()" (click)="aprobar(n)">
                            Aprobar
                          </button>
                        }
                      </td>
                    }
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
  `,
})
export class NovedadesComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  readonly novedades = signal<NovedadProgramacion[]>([]);
  readonly sesiones = signal<ProgramacionSesion[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly guardando = signal(false);
  readonly feedbackOk = signal('');
  readonly feedbackError = signal('');

  form = {
    sesion: '',
    tipo_novedad: 'CAMBIO_HORARIO',
    descripcion: '',
    aplicar_cancelacion: false,
  };

  ngOnInit(): void {
    this.cargarTodo();
  }

  cargarTodo(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      novedades: this.api.list<NovedadProgramacion>('novedades'),
      sesiones: this.api.list<ProgramacionSesion>('sesiones'),
    }).subscribe({
      next: (r) => {
        this.novedades.set(r.novedades);
        this.sesiones.set(r.sesiones);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  registrarNovedad(): void {
    this.feedbackOk.set('');
    this.feedbackError.set('');
    const cancelaSesion = this.form.aplicar_cancelacion && this.form.tipo_novedad === 'CANCELACION';
    this.guardando.set(true);
    this.api
      .create<NovedadProgramacion>('novedades', {
        sesion: Number(this.form.sesion),
        tipo_novedad: this.form.tipo_novedad,
        descripcion: this.form.descripcion,
        aplicar_cancelacion: this.form.aplicar_cancelacion,
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.form = {
            sesion: '',
            tipo_novedad: 'CAMBIO_HORARIO',
            descripcion: '',
            aplicar_cancelacion: false,
          };
          this.feedbackOk.set('Novedad registrada con trazabilidad.');
          this.recargarNovedades(cancelaSesion);
        },
        error: (err) => {
          this.guardando.set(false);
          this.feedbackError.set(extractErrorMessage(err));
        },
      });
  }

  aprobar(n: NovedadProgramacion): void {
    this.feedbackOk.set('');
    this.feedbackError.set('');
    this.guardando.set(true);
    this.api.update<NovedadProgramacion>('novedades', n.id, { estado: 'APROBADA' }).subscribe({
      next: () => {
        this.guardando.set(false);
        this.feedbackOk.set(`Novedad #${n.id} aprobada.`);
        this.recargarNovedades(false);
      },
      error: (err) => {
        this.guardando.set(false);
        this.feedbackError.set(extractErrorMessage(err));
      },
    });
  }

  private recargarNovedades(incluirSesiones: boolean): void {
    this.api.list<NovedadProgramacion>('novedades').subscribe({
      next: (lista) => this.novedades.set(lista),
      error: (err) => this.feedbackError.set(extractErrorMessage(err)),
    });
    if (incluirSesiones) {
      this.api.list<ProgramacionSesion>('sesiones').subscribe({
        next: (lista) => this.sesiones.set(lista),
        error: (err) => this.feedbackError.set(extractErrorMessage(err)),
      });
    }
  }

  claseEstado(estado: string): string {
    if (estado === 'APROBADA' || estado === 'APLICADA') return 'status-ok';
    if (estado === 'RECHAZADA') return 'status-err';
    return 'status-warn';
  }
}
