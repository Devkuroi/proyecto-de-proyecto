import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription, forkJoin } from 'rxjs';
import { ApiService, extractErrorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import {
  Ambiente,
  Docente,
  Ficha,
  ProgramacionSesion,
  ResultadoAprendizaje,
} from '../core/models';

interface FilaDocenteForm {
  docente: number | '';
  horas_asignadas: string;
}

interface FilaResultadoForm {
  resultado: number | '';
  horas_asignadas: string;
}

function fechaLocalISO(fecha = new Date()): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

@Component({
  selector: 'app-programacion',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="module-header">
      <h1>Programación de sesiones y control de cruces</h1>
      @if (auth.canManageSchedule()) {
        <button type="button" class="btn btn-primary" (click)="abrirModal()">
          Programar sesión
        </button>
      }
    </header>

    <section class="panel" aria-label="Filtros de programación">
      <form class="field-grid" (ngSubmit)="cargarSesiones()">
        <div class="field">
          <label for="f-ficha">Ficha</label>
          <select id="f-ficha" name="ficha" [(ngModel)]="filtroFicha">
            <option value="">Todas las fichas</option>
            @for (f of fichas(); track f.id) {
              <option [value]="f.id">{{ f.numero_ficha }} ({{ f.jornada }})</option>
            }
          </select>
        </div>

        <div class="field">
          <label for="f-ambiente">Ambiente</label>
          <select id="f-ambiente" name="ambiente" [(ngModel)]="filtroAmbiente">
            <option value="">Todos los ambientes</option>
            @for (a of ambientes(); track a.id) {
              <option [value]="a.id">{{ a.codigo }} - {{ a.nombre }}</option>
            }
          </select>
        </div>

        <div class="field">
          <label for="f-docente">Docente</label>
          <select id="f-docente" name="docente" [(ngModel)]="filtroDocente">
            <option value="">Todos los docentes</option>
            @for (d of docentes(); track d.id) {
              <option [value]="d.id">{{ d.nombres }} {{ d.apellidos }}</option>
            }
          </select>
        </div>

        <div class="field">
          <label for="f-desde">Desde</label>
          <input id="f-desde" name="desde" type="date" [(ngModel)]="filtroDesde" />
        </div>

        <div class="field">
          <label for="f-hasta">Hasta</label>
          <input id="f-hasta" name="hasta" type="date" [(ngModel)]="filtroHasta" />
        </div>

        <div class="actions-row" style="margin-top: 0; align-self: end;">
          <button type="submit" class="btn btn-primary">Filtrar</button>
          <button type="button" class="btn" (click)="limpiarFiltros()">Limpiar</button>
        </div>
      </form>
    </section>

    <section class="panel" aria-label="Listado de sesiones programadas">
      @if (loading()) {
        <div class="state-box" role="status">
          <p>Cargando sesiones programadas...</p>
        </div>
      } @else if (error()) {
        <div class="state-box" role="alert">
          <p>{{ error() }}</p>
          <button type="button" class="btn btn-primary" (click)="cargarTodo()">Reintentar</button>
        </div>
      } @else if (sesiones().length === 0) {
        <div class="state-box">
          @if (filtrosAplicados()) {
            <p>Ninguna sesión coincide con los filtros aplicados.</p>
            <button type="button" class="btn btn-primary" (click)="limpiarFiltros()">
              Limpiar filtros
            </button>
          } @else {
            <p>Aún no hay sesiones programadas en el sistema.</p>
            @if (auth.canManageSchedule()) {
              <button type="button" class="btn btn-primary" (click)="abrirModal()">
                Programar primera sesión
              </button>
            }
          }
        </div>
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Fecha y horario</th>
                <th>Ficha</th>
                <th>Ambiente</th>
                <th>Docentes</th>
                <th>Resultados</th>
                <th>Duración</th>
                <th>Estado</th>
                @if (auth.canManageSchedule()) {
                  <th>Acción</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (s of sesiones(); track s.id) {
                <tr>
                  <td class="tabular">
                    <strong>{{ s.fecha }}</strong><br />
                    {{ s.hora_inicio.slice(0, 5) }} a {{ s.hora_fin.slice(0, 5) }} ({{ s.jornada }})
                  </td>
                  <td class="tabular">{{ s.ficha_numero || s.ficha }}</td>
                  <td>{{ s.ambiente_nombre || s.ambiente }}</td>
                  <td>
                    @for (d of s.docentes; track d.docente) {
                      <div>{{ d.docente_nombre || d.docente }} ({{ d.horas_asignadas }} h)</div>
                    }
                  </td>
                  <td>
                    @for (r of s.resultados; track r.resultado) {
                      <div>{{ r.resultado_nombre || r.resultado }} ({{ r.horas_asignadas }} h)</div>
                    }
                  </td>
                  <td class="tabular">{{ s.duracion_horas }} h</td>
                  <td>
                    <span class="status-tag" [class]="claseEstado(s.estado)">
                      {{ s.estado }}
                    </span>
                  </td>
                  @if (auth.canManageSchedule()) {
                    <td>
                      <button type="button" class="btn btn-sm" (click)="abrirModal(s)">
                        Editar
                      </button>
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>

    @if (modalAbierto()) {
      <div class="modal-backdrop" (click)="cerrarModal()">
        <div
          #modalDialog
          class="modal-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-sesion-titulo"
          tabindex="-1"
          (click)="$event.stopPropagation()"
          (keydown)="manejarTecladoModal($event)"
        >
          <div class="modal-header">
            <h2 id="modal-sesion-titulo">
              {{ editandoId() ? 'Editar sesión programada' : 'Nueva sesión de formación' }}
            </h2>
            <button type="button" class="btn btn-sm" (click)="cerrarModal()">Cerrar</button>
          </div>

          @if (formError()) {
            <div class="alert alert-err" role="alert">{{ formError() }}</div>
          }
          @if (validacionOk()) {
            <div class="alert alert-ok" role="status">{{ validacionOk() }}</div>
          }

          <form (ngSubmit)="guardarSesion()">
            <div class="field-grid">
              <div class="field">
                <label for="s-ficha">Ficha</label>
                <select id="s-ficha" name="sFicha" required [(ngModel)]="form.ficha">
                  <option value="">Seleccionar ficha</option>
                  @for (f of fichas(); track f.id) {
                    <option [value]="f.id">{{ f.numero_ficha }} - {{ f.programa_nombre }}</option>
                  }
                </select>
              </div>

              <div class="field">
                <label for="s-ambiente">Ambiente</label>
                <select id="s-ambiente" name="sAmbiente" required [(ngModel)]="form.ambiente">
                  <option value="">Seleccionar ambiente</option>
                  @for (a of ambientes(); track a.id) {
                    <option [value]="a.id">{{ a.codigo }} - {{ a.nombre }} (cap. {{ a.capacidad_aprendices }})</option>
                  }
                </select>
              </div>

              <div class="field">
                <label for="s-fecha">Fecha</label>
                <input id="s-fecha" name="sFecha" type="date" required [(ngModel)]="form.fecha" />
              </div>

              <div class="field">
                <label for="s-jornada">Jornada</label>
                <select id="s-jornada" name="sJornada" required [(ngModel)]="form.jornada">
                  <option value="MANANA">Mañana</option>
                  <option value="TARDE">Tarde</option>
                  <option value="NOCHE">Noche</option>
                </select>
              </div>

              <div class="field">
                <label for="s-inicio">Hora inicio</label>
                <input id="s-inicio" name="sInicio" type="time" required [(ngModel)]="form.hora_inicio" />
              </div>

              <div class="field">
                <label for="s-fin">Hora fin</label>
                <input id="s-fin" name="sFin" type="time" required [(ngModel)]="form.hora_fin" />
              </div>

              @if (editandoId()) {
                <div class="field">
                  <label for="s-estado">Estado</label>
                  <select id="s-estado" name="sEstado" [(ngModel)]="form.estado">
                    <option value="PROGRAMADA">Programada</option>
                    <option value="REPROGRAMADA">Reprogramada</option>
                    <option value="EJECUTADA">Ejecutada</option>
                    <option value="CANCELADA">Cancelada</option>
                  </select>
                </div>
              }
            </div>

            <div style="margin-top: 1.15rem;">
              <div class="sub-bar">
                <h3>Docentes asignados</h3>
                <button type="button" class="btn btn-sm" (click)="agregarDocente()">Agregar docente</button>
              </div>
              @for (fila of formDocentes; track $index) {
                <div class="inline-row">
                  <div class="field field-main">
                    <label [attr.for]="'sd-' + $index">Docente</label>
                    <select [id]="'sd-' + $index" [name]="'sd-' + $index" [(ngModel)]="fila.docente" required>
                      <option value="">Seleccionar docente</option>
                      @for (d of docentes(); track d.id) {
                        <option [value]="d.id">{{ d.nombres }} {{ d.apellidos }}</option>
                      }
                    </select>
                  </div>
                  <div class="field field-hours">
                    <label [attr.for]="'sdh-' + $index">Horas</label>
                    <input
                      [id]="'sdh-' + $index"
                      [name]="'sdh-' + $index"
                      type="number"
                      step="0.25"
                      min="0.25"
                      required
                      [(ngModel)]="fila.horas_asignadas"
                    />
                  </div>
                  @if (formDocentes.length > 1) {
                    <button type="button" class="btn btn-sm" (click)="quitarDocente($index)">Quitar</button>
                  }
                </div>
              }
            </div>

            <div style="margin-top: 1.15rem;">
              <div class="sub-bar">
                <h3>Resultados de aprendizaje (la suma debe coincidir con la duración)</h3>
                <button type="button" class="btn btn-sm" (click)="agregarResultado()">Agregar resultado</button>
              </div>
              @for (fila of formResultados; track $index) {
                <div class="inline-row">
                  <div class="field field-main">
                    <label [attr.for]="'sr-' + $index">Resultado</label>
                    <select [id]="'sr-' + $index" [name]="'sr-' + $index" [(ngModel)]="fila.resultado" required>
                      <option value="">Seleccionar resultado</option>
                      @for (r of resultados(); track r.id) {
                        <option [value]="r.id">{{ r.codigo }} - {{ r.nombre }}</option>
                      }
                    </select>
                  </div>
                  <div class="field field-hours">
                    <label [attr.for]="'srh-' + $index">Horas</label>
                    <input
                      [id]="'srh-' + $index"
                      [name]="'srh-' + $index"
                      type="number"
                      step="0.25"
                      min="0.25"
                      required
                      [(ngModel)]="fila.horas_asignadas"
                    />
                  </div>
                  @if (formResultados.length > 1) {
                    <button type="button" class="btn btn-sm" (click)="quitarResultado($index)">Quitar</button>
                  }
                </div>
              }
            </div>

            <div class="field" style="margin-top: 1rem;">
              <label for="s-obs">Observaciones</label>
              <textarea id="s-obs" name="sObs" [(ngModel)]="form.observaciones"></textarea>
            </div>

            <div class="actions-row">
              <button type="button" class="btn" [disabled]="guardando()" (click)="validarCruces()">
                Validar cruces ahora
              </button>
              <button type="submit" class="btn btn-primary" [disabled]="guardando()">
                {{ guardando() ? 'Guardando...' : 'Guardar sesión' }}
              </button>
              <button type="button" class="btn" (click)="cerrarModal()">Cancelar</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: `
    .sub-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 0.65rem;
      flex-wrap: wrap;
    }
    .sub-bar h3 {
      font-family: var(--font-sans);
      font-size: 0.92rem;
      font-weight: 600;
    }
    .inline-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.65rem;
      align-items: flex-end;
      margin-bottom: 0.65rem;
    }
    .field-main {
      flex: 2 1 200px;
    }
    .field-hours {
      flex: 1 1 110px;
    }
  `,
})
export class ProgramacionComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  @ViewChild('modalDialog') modalDialog?: ElementRef<HTMLElement>;
  private ultimoFoco: HTMLElement | null = null;
  private sesionesSub?: Subscription;
  private focoTimer: ReturnType<typeof setTimeout> | null = null;

  readonly sesiones = signal<ProgramacionSesion[]>([]);
  readonly fichas = signal<Ficha[]>([]);
  readonly ambientes = signal<Ambiente[]>([]);
  readonly docentes = signal<Docente[]>([]);
  readonly resultados = signal<ResultadoAprendizaje[]>([]);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly filtrosAplicados = signal(false);
  readonly modalAbierto = signal(false);
  readonly editandoId = signal<number | null>(null);
  readonly guardando = signal(false);
  readonly formError = signal('');
  readonly validacionOk = signal('');

  filtroFicha = '';
  filtroAmbiente = '';
  filtroDocente = '';
  filtroDesde = '';
  filtroHasta = '';

  form = {
    ficha: '' as number | '',
    ambiente: '' as number | '',
    fecha: '',
    jornada: 'MANANA',
    hora_inicio: '08:00',
    hora_fin: '11:00',
    estado: 'PROGRAMADA',
    observaciones: '',
  };
  formDocentes: FilaDocenteForm[] = [{ docente: '', horas_asignadas: '3.00' }];
  formResultados: FilaResultadoForm[] = [{ resultado: '', horas_asignadas: '3.00' }];

  ngOnInit(): void {
    this.cargarTodo();
  }

  ngOnDestroy(): void {
    this.sesionesSub?.unsubscribe();
    if (this.focoTimer !== null) {
      clearTimeout(this.focoTimer);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.modalAbierto()) {
      this.cerrarModal();
    }
  }

  hayFiltrosActivos(): boolean {
    return Boolean(
      this.filtroFicha ||
        this.filtroAmbiente ||
        this.filtroDocente ||
        this.filtroDesde ||
        this.filtroHasta
    );
  }

  cargarTodo(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      sesiones: this.api.list<ProgramacionSesion>('sesiones'),
      fichas: this.api.list<Ficha>('fichas'),
      ambientes: this.api.list<Ambiente>('ambientes'),
      docentes: this.api.list<Docente>('docentes'),
      resultados: this.api.list<ResultadoAprendizaje>('resultados'),
    }).subscribe({
      next: (res) => {
        this.sesiones.set(res.sesiones);
        this.fichas.set(res.fichas);
        this.ambientes.set(res.ambientes);
        this.docentes.set(res.docentes);
        this.resultados.set(res.resultados);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  cargarSesiones(): void {
    this.sesionesSub?.unsubscribe();
    this.loading.set(true);
    this.error.set('');
    this.filtrosAplicados.set(this.hayFiltrosActivos());
    this.sesionesSub = this.api
      .list<ProgramacionSesion>('sesiones', {
        ficha: this.filtroFicha,
        ambiente: this.filtroAmbiente,
        docente: this.filtroDocente,
        fecha_inicio: this.filtroDesde,
        fecha_fin: this.filtroHasta,
      })
      .subscribe({
        next: (data) => {
          this.sesiones.set(data);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(extractErrorMessage(err));
          this.loading.set(false);
        },
      });
  }

  limpiarFiltros(): void {
    this.filtroFicha = '';
    this.filtroAmbiente = '';
    this.filtroDocente = '';
    this.filtroDesde = '';
    this.filtroHasta = '';
    this.cargarSesiones();
  }

  abrirModal(sesion?: ProgramacionSesion): void {
    this.ultimoFoco = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.formError.set('');
    this.validacionOk.set('');
    if (sesion) {
      this.editandoId.set(sesion.id);
      this.form = {
        ficha: sesion.ficha,
        ambiente: sesion.ambiente,
        fecha: sesion.fecha,
        jornada: sesion.jornada,
        hora_inicio: sesion.hora_inicio.slice(0, 5),
        hora_fin: sesion.hora_fin.slice(0, 5),
        estado: sesion.estado,
        observaciones: sesion.observaciones || '',
      };
      this.formDocentes = sesion.docentes.map((d) => ({
        docente: d.docente,
        horas_asignadas: String(d.horas_asignadas),
      }));
      this.formResultados = sesion.resultados.map((r) => ({
        resultado: r.resultado,
        horas_asignadas: String(r.horas_asignadas),
      }));
    } else {
      this.editandoId.set(null);
      this.form = {
        ficha: '',
        ambiente: '',
        fecha: fechaLocalISO(),
        jornada: 'MANANA',
        hora_inicio: '08:00',
        hora_fin: '11:00',
        estado: 'PROGRAMADA',
        observaciones: '',
      };
      this.formDocentes = [{ docente: '', horas_asignadas: '3.00' }];
      this.formResultados = [{ resultado: '', horas_asignadas: '3.00' }];
    }
    this.modalAbierto.set(true);
    if (this.focoTimer !== null) {
      clearTimeout(this.focoTimer);
    }
    this.focoTimer = setTimeout(() => {
      this.focoTimer = null;
      const dialog = this.modalDialog?.nativeElement;
      const primero = dialog?.querySelector<HTMLElement>(
        'button, select, input, textarea, [tabindex]:not([tabindex="-1"])'
      );
      (primero ?? dialog)?.focus();
    });
  }

  cerrarModal(): void {
    this.modalAbierto.set(false);
    this.ultimoFoco?.focus();
    this.ultimoFoco = null;
  }

  manejarTecladoModal(event: KeyboardEvent): void {
    if (event.key !== 'Tab' || !this.modalDialog) return;
    const focables = Array.from(
      this.modalDialog.nativeElement.querySelectorAll<HTMLElement>(
        'button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), [href]'
      )
    );
    if (focables.length === 0) return;
    const primero = focables[0];
    const ultimo = focables[focables.length - 1];
    if (event.shiftKey && document.activeElement === primero) {
      event.preventDefault();
      ultimo.focus();
    } else if (!event.shiftKey && document.activeElement === ultimo) {
      event.preventDefault();
      primero.focus();
    }
  }

  agregarDocente(): void {
    this.formDocentes.push({ docente: '', horas_asignadas: '1.00' });
  }

  quitarDocente(index: number): void {
    this.formDocentes.splice(index, 1);
  }

  agregarResultado(): void {
    this.formResultados.push({ resultado: '', horas_asignadas: '1.00' });
  }

  quitarResultado(index: number): void {
    this.formResultados.splice(index, 1);
  }

  private construirPayload() {
    return {
      ficha: Number(this.form.ficha),
      ambiente: Number(this.form.ambiente),
      fecha: this.form.fecha,
      jornada: this.form.jornada,
      hora_inicio: this.form.hora_inicio.length === 5 ? `${this.form.hora_inicio}:00` : this.form.hora_inicio,
      hora_fin: this.form.hora_fin.length === 5 ? `${this.form.hora_fin}:00` : this.form.hora_fin,
      estado: this.form.estado,
      observaciones: this.form.observaciones,
      docentes: this.formDocentes
        .filter((d) => d.docente !== '')
        .map((d) => ({ docente: Number(d.docente), horas_asignadas: String(d.horas_asignadas) })),
      resultados: this.formResultados
        .filter((r) => r.resultado !== '')
        .map((r) => ({ resultado: Number(r.resultado), horas_asignadas: String(r.horas_asignadas) })),
      ...(this.editandoId() ? { sesion_id: this.editandoId() } : {}),
    };
  }

  validarCruces(): void {
    this.formError.set('');
    this.validacionOk.set('');
    this.guardando.set(true);
    this.api.validarSesion(this.construirPayload()).subscribe({
      next: (res) => {
        this.guardando.set(false);
        this.validacionOk.set(
          `Sin cruces detectados. Duración validada: ${res.duracion_horas} horas.`
        );
      },
      error: (err) => {
        this.guardando.set(false);
        this.formError.set(extractErrorMessage(err));
      },
    });
  }

  guardarSesion(): void {
    this.formError.set('');
    this.validacionOk.set('');
    this.guardando.set(true);
    this.api.guardarSesion(this.construirPayload(), this.editandoId() ?? undefined).subscribe({
      next: () => {
        this.guardando.set(false);
        this.cerrarModal();
        this.cargarSesiones();
      },
      error: (err) => {
        this.guardando.set(false);
        this.formError.set(extractErrorMessage(err));
      },
    });
  }

  claseEstado(estado: string): string {
    if (estado === 'CANCELADA') return 'status-err';
    if (estado === 'REPROGRAMADA') return 'status-warn';
    return 'status-ok';
  }
}
