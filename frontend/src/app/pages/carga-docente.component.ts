import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService, extractErrorMessage } from '../core/api.service';
import { CargaMensual } from '../core/models';

@Component({
  selector: 'app-carga-docente',
  standalone: true,
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="module-header">
      <h1>Control de carga horaria mensual</h1>
    </header>

    <section class="panel" aria-label="Selección de período">
      <form class="field-grid" (ngSubmit)="cargar()">
        <div class="field">
          <label for="c-anio">Año</label>
          <input id="c-anio" name="anio" type="number" min="2020" max="2040" required [(ngModel)]="anio" />
        </div>

        <div class="field">
          <label for="c-mes">Mes</label>
          <select id="c-mes" name="mes" [(ngModel)]="mes">
            @for (m of meses; track m.valor) {
              <option [value]="m.valor">{{ m.nombre }}</option>
            }
          </select>
        </div>

        <div class="actions-row" style="margin-top: 0; align-self: end;">
          <button type="submit" class="btn btn-primary">Consultar carga</button>
        </div>
      </form>
    </section>

    @if (!loading() && !error() && filas().length > 0) {
      <section class="summary-strip" aria-label="Resumen del período consultado">
        <div class="summary-cell">
          <span class="summary-label">Docentes evaluados</span>
          <strong class="summary-val tabular">{{ filas().length }}</strong>
        </div>
        <div class="summary-cell">
          <span class="summary-label">Pendiente</span>
          <strong class="summary-val tabular">{{ resumen().pendientes }}</strong>
        </div>
        <div class="summary-cell">
          <span class="summary-label">Cumplido</span>
          <strong class="summary-val tabular">{{ resumen().cumplidos }}</strong>
        </div>
        <div class="summary-cell">
          <span class="summary-label">Excedido</span>
          <strong class="summary-val tabular">{{ resumen().excedidos }}</strong>
        </div>
      </section>
    }

    <section class="panel" aria-label="Detalle de carga por docente">
      @if (loading()) {
        <div class="state-box" role="status">
          <p>Calculando horas programadas del período...</p>
        </div>
      } @else if (error()) {
        <div class="state-box" role="alert">
          <p>{{ error() }}</p>
          <button type="button" class="btn btn-primary" (click)="cargar()">Reintentar</button>
        </div>
      } @else if (filas().length === 0) {
        <div class="state-box">
          <p>No hay docentes registrados para calcular carga en este período.</p>
          <a routerLink="/docentes" class="btn btn-primary">Registrar docentes</a>
        </div>
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Docente</th>
                <th>Identificación</th>
                <th>Programadas</th>
                <th>Meta mensual</th>
                <th>Diferencia</th>
                <th>Avance</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              @for (f of filas(); track f.docente_id) {
                <tr>
                  <td><strong>{{ f.docente_nombre }}</strong></td>
                  <td class="tabular">{{ f.identificacion }}</td>
                  <td class="tabular">{{ f.horas_programadas }} h</td>
                  <td class="tabular">{{ f.horas_meta_mensual }} h</td>
                  <td class="tabular">{{ f.diferencia > 0 ? '+' : '' }}{{ f.diferencia }} h</td>
                  <td style="min-width: 140px;">
                    <div class="meter-track" [attr.aria-label]="'Avance ' + porcentaje(f) + ' por ciento'">
                      <div class="meter-fill" [style.width.%]="porcentaje(f)"></div>
                    </div>
                  </td>
                  <td>
                    <span class="status-tag" [class]="claseEstado(f.estado)">
                      {{ f.estado }}
                    </span>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: `
    .summary-strip {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr));
      gap: 0.75rem;
      margin: 1.25rem 0;
    }
    .summary-cell {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 0.9rem 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }
    .summary-label {
      font-size: 0.82rem;
      color: var(--ink-muted);
    }
    .summary-val {
      font-family: var(--font-display);
      font-size: 1.5rem;
    }
    .meter-track {
      height: 8px;
      background: var(--surface-alt);
      border: 1px solid var(--border-strong);
      border-radius: var(--radius-sm);
      overflow: hidden;
    }
    .meter-fill {
      height: 100%;
      background: var(--ink);
    }
  `,
})
export class CargaDocenteComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private cargaSub?: Subscription;

  readonly hoy = new Date();
  anio = this.hoy.getFullYear();
  mes = this.hoy.getMonth() + 1;

  readonly meses = [
    { valor: 1, nombre: 'Enero' },
    { valor: 2, nombre: 'Febrero' },
    { valor: 3, nombre: 'Marzo' },
    { valor: 4, nombre: 'Abril' },
    { valor: 5, nombre: 'Mayo' },
    { valor: 6, nombre: 'Junio' },
    { valor: 7, nombre: 'Julio' },
    { valor: 8, nombre: 'Agosto' },
    { valor: 9, nombre: 'Septiembre' },
    { valor: 10, nombre: 'Octubre' },
    { valor: 11, nombre: 'Noviembre' },
    { valor: 12, nombre: 'Diciembre' },
  ];

  readonly filas = signal<CargaMensual[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly resumen = computed(() => {
    const lista = this.filas();
    return {
      pendientes: lista.filter((f) => f.estado === 'Pendiente').length,
      cumplidos: lista.filter((f) => f.estado === 'Cumplido').length,
      excedidos: lista.filter((f) => f.estado === 'Excedido').length,
    };
  });

  ngOnInit(): void {
    this.cargar();
  }

  ngOnDestroy(): void {
    this.cargaSub?.unsubscribe();
  }

  cargar(): void {
    this.cargaSub?.unsubscribe();
    this.loading.set(true);
    this.error.set('');
    this.cargaSub = this.api.cargaMensual(Number(this.anio), Number(this.mes)).subscribe({
      next: (data) => {
        this.filas.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  porcentaje(f: CargaMensual): number {
    if (!f.horas_meta_mensual) return 0;
    return Math.min(100, Math.round((Number(f.horas_programadas) / Number(f.horas_meta_mensual)) * 100));
  }

  claseEstado(estado: string): string {
    if (estado === 'Cumplido') return 'status-ok';
    if (estado === 'Excedido') return 'status-err';
    return 'status-warn';
  }
}
