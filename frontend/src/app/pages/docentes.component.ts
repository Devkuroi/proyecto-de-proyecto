import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  WritableSignal,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService, extractErrorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import {
  Ambiente,
  DisponibilidadAmbiente,
  DisponibilidadDocente,
  Docente,
  DocenteResultado,
  RestriccionDocente,
  ResultadoAprendizaje,
} from '../core/models';
import { moverTabConTeclado } from '../core/tab-navigation';

type TabDocentes = 'lista' | 'habilitaciones' | 'disponibilidad' | 'restricciones';

@Component({
  selector: 'app-docentes',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="module-header">
      <h1>Docentes, habilitaciones y disponibilidad</h1>
    </header>

    <div class="tabs" role="tablist" aria-label="Gestión de docentes">
      @for (item of tabsMeta; track item.id) {
        <button
          type="button"
          role="tab"
          class="tab-btn"
          [id]="'dtab-' + item.id"
          [class.active]="tab() === item.id"
          [attr.aria-selected]="tab() === item.id"
          [attr.tabindex]="tab() === item.id ? 0 : -1"
          [attr.aria-controls]="'dpanel-' + item.id"
          (click)="tab.set(item.id)"
          (keydown)="navegarTabs($event, item.id)"
        >
          {{ item.label }}
        </button>
      }
    </div>

    @if (feedbackError()) {
      <div class="alert alert-err" role="alert">{{ feedbackError() }}</div>
    }
    @if (feedbackOk()) {
      <div class="alert alert-ok" role="status">{{ feedbackOk() }}</div>
    }

    @if (loading()) {
      <div class="state-box" role="status"><p>Cargando información de docentes...</p></div>
    } @else if (loadError()) {
      <div class="state-box" role="alert">
        <p>{{ loadError() }}</p>
        <button type="button" class="btn btn-primary" (click)="cargarTodo()">Reintentar</button>
      </div>
    } @else {
      <div role="tabpanel" [id]="'dpanel-' + tab()" [attr.aria-labelledby]="'dtab-' + tab()">
        @if (tab() === 'lista') {
          <div [class.split-workspace]="auth.canManageDocentes()">
            @if (auth.canManageDocentes()) {
              <section class="panel">
                <h2>Registrar docente</h2>
                <form class="field-grid" style="margin-top: 0.9rem;" (ngSubmit)="crearDocente()">
                  <div class="field">
                    <label for="d-id">Identificación</label>
                    <input id="d-id" name="dId" required [(ngModel)]="formDocente.identificacion" />
                  </div>
                  <div class="field">
                    <label for="d-nom">Nombres</label>
                    <input id="d-nom" name="dNom" required [(ngModel)]="formDocente.nombres" />
                  </div>
                  <div class="field">
                    <label for="d-ape">Apellidos</label>
                    <input id="d-ape" name="dApe" required [(ngModel)]="formDocente.apellidos" />
                  </div>
                  <div class="field">
                    <label for="d-cor">Correo</label>
                    <input id="d-cor" name="dCor" type="email" required [(ngModel)]="formDocente.correo" />
                  </div>
                  <div class="field">
                    <label for="d-vin">Vinculación</label>
                    <select id="d-vin" name="dVin" [(ngModel)]="formDocente.tipo_vinculacion">
                      <option value="TIEMPO_COMPLETO">Tiempo completo</option>
                      <option value="CATEDRA">Cátedra</option>
                      <option value="PLANTA">Planta</option>
                      <option value="CONTRATISTA">Contratista</option>
                    </select>
                  </div>
                  <div class="field">
                    <label for="d-meta">Meta mensual (horas)</label>
                    <input id="d-meta" name="dMeta" type="number" min="1" required [(ngModel)]="formDocente.horas_meta_mensual" />
                  </div>
                  <div class="actions-row" style="margin-top: 0;">
                    <button type="submit" class="btn btn-primary" [disabled]="guardando()">Guardar docente</button>
                  </div>
                </form>
              </section>
            }

            <section class="panel">
              @if (docentes().length === 0) {
                <div class="state-box"><p>No hay docentes registrados todavía.</p></div>
              } @else {
                <div class="table-wrap">
                  <table>
                    <thead><tr><th>Identificación</th><th>Nombre</th><th>Correo</th><th>Vinculación</th><th>Meta mensual</th></tr></thead>
                    <tbody>
                      @for (d of docentes(); track d.id) {
                        <tr>
                          <td class="tabular">{{ d.identificacion }}</td>
                          <td><strong>{{ d.nombres }} {{ d.apellidos }}</strong></td>
                          <td>{{ d.correo }}</td>
                          <td>{{ d.tipo_vinculacion }}</td>
                          <td class="tabular">{{ d.horas_meta_mensual }} h</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </section>
          </div>
        }

        @if (tab() === 'habilitaciones') {
          @if (auth.canManageDocentes()) {
            <section class="panel">
              <h2>Autorizar resultado a docente</h2>
              <form class="field-grid" style="margin-top: 0.9rem;" (ngSubmit)="crearHabilitacion()">
                <div class="field">
                  <label for="h-doc">Docente</label>
                  <select id="h-doc" name="hDoc" required [(ngModel)]="formHab.docente">
                    <option value="">Seleccionar docente</option>
                    @for (d of docentes(); track d.id) {
                      <option [value]="d.id">{{ d.nombres }} {{ d.apellidos }}</option>
                    }
                  </select>
                </div>
                <div class="field">
                  <label for="h-res">Resultado de aprendizaje</label>
                  <select id="h-res" name="hRes" required [(ngModel)]="formHab.resultado">
                    <option value="">Seleccionar resultado</option>
                    @for (r of resultados(); track r.id) {
                      <option [value]="r.id">{{ r.codigo }} - {{ r.nombre }}</option>
                    }
                  </select>
                </div>
                <div class="actions-row" style="margin-top: 0; align-self: end;">
                  <button type="submit" class="btn btn-primary" [disabled]="guardando()">Autorizar</button>
                </div>
              </form>
            </section>
          }

          <section class="panel">
            @if (habilitaciones().length === 0) {
              <div class="state-box"><p>Sin habilitaciones registradas.</p></div>
            } @else {
              <div class="table-wrap">
                <table>
                  <thead><tr><th>Docente</th><th>Resultado</th><th>Estado</th></tr></thead>
                  <tbody>
                    @for (h of habilitaciones(); track h.id) {
                      <tr>
                        <td>{{ h.docente_nombre || h.docente }}</td>
                        <td>{{ h.resultado_nombre || h.resultado }}</td>
                        <td>
                          <span class="status-tag" [class]="h.autorizado ? 'status-ok' : 'status-err'">
                            {{ h.autorizado ? 'Autorizado' : 'No autorizado' }}
                          </span>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </section>
        }

        @if (tab() === 'disponibilidad') {
          @if (auth.canManageDisponibilidadDocente() || auth.canManageSchedule()) {
            <section class="panel">
              @if (auth.canManageDisponibilidadDocente()) {
                <h2>Disponibilidad semanal de docentes</h2>
                <form class="field-grid" style="margin-top: 0.9rem;" (ngSubmit)="crearDispDocente()">
                  <div class="field">
                    <label for="dd-doc">Docente</label>
                    <select id="dd-doc" name="ddDoc" required [(ngModel)]="formDispDoc.docente">
                      <option value="">Seleccionar docente</option>
                      @for (d of docentes(); track d.id) {
                        <option [value]="d.id">{{ d.nombres }} {{ d.apellidos }}</option>
                      }
                    </select>
                  </div>
                  <div class="field">
                    <label for="dd-dia">Día</label>
                    <select id="dd-dia" name="ddDia" [(ngModel)]="formDispDoc.dia_semana">
                      @for (dia of diasSemana; track dia.valor) {
                        <option [value]="dia.valor">{{ dia.nombre }}</option>
                      }
                    </select>
                  </div>
                  <div class="field">
                    <label for="dd-jor">Jornada</label>
                    <select id="dd-jor" name="ddJor" [(ngModel)]="formDispDoc.jornada">
                      <option value="MANANA">Mañana</option>
                      <option value="TARDE">Tarde</option>
                      <option value="NOCHE">Noche</option>
                    </select>
                  </div>
                  <div class="field">
                    <label for="dd-ini">Hora inicio</label>
                    <input id="dd-ini" name="ddIni" type="time" required [(ngModel)]="formDispDoc.hora_inicio" />
                  </div>
                  <div class="field">
                    <label for="dd-fin">Hora fin</label>
                    <input id="dd-fin" name="ddFin" type="time" required [(ngModel)]="formDispDoc.hora_fin" />
                  </div>
                  <div class="actions-row" style="margin-top: 0; align-self: end;">
                    <button type="submit" class="btn btn-primary" [disabled]="guardando()">Guardar franja docente</button>
                  </div>
                </form>
              }

              @if (auth.canManageSchedule()) {
                <h2 style="margin-top: 1.5rem;">Disponibilidad semanal de ambientes</h2>
                <form class="field-grid" style="margin-top: 0.9rem;" (ngSubmit)="crearDispAmbiente()">
                  <div class="field">
                    <label for="da-amb">Ambiente</label>
                    <select id="da-amb" name="daAmb" required [(ngModel)]="formDispAmb.ambiente">
                      <option value="">Seleccionar ambiente</option>
                      @for (a of ambientes(); track a.id) {
                        <option [value]="a.id">{{ a.codigo }} - {{ a.nombre }}</option>
                      }
                    </select>
                  </div>
                  <div class="field">
                    <label for="da-dia">Día</label>
                    <select id="da-dia" name="daDia" [(ngModel)]="formDispAmb.dia_semana">
                      @for (dia of diasSemana; track dia.valor) {
                        <option [value]="dia.valor">{{ dia.nombre }}</option>
                      }
                    </select>
                  </div>
                  <div class="field">
                    <label for="da-jor">Jornada</label>
                    <select id="da-jor" name="daJor" [(ngModel)]="formDispAmb.jornada">
                      <option value="MANANA">Mañana</option>
                      <option value="TARDE">Tarde</option>
                      <option value="NOCHE">Noche</option>
                    </select>
                  </div>
                  <div class="field">
                    <label for="da-ini">Hora inicio</label>
                    <input id="da-ini" name="daIni" type="time" required [(ngModel)]="formDispAmb.hora_inicio" />
                  </div>
                  <div class="field">
                    <label for="da-fin">Hora fin</label>
                    <input id="da-fin" name="daFin" type="time" required [(ngModel)]="formDispAmb.hora_fin" />
                  </div>
                  <div class="actions-row" style="margin-top: 0; align-self: end;">
                    <button type="submit" class="btn btn-primary" [disabled]="guardando()">Guardar franja ambiente</button>
                  </div>
                </form>
              }
            </section>
          }

          <section class="panel">
            @if (dispDocentes().length === 0 && dispAmbientes().length === 0) {
              <div class="state-box"><p>No hay franjas horarias registradas todavía.</p></div>
            } @else {
              <div class="field-grid">
                @if (dispDocentes().length > 0) {
                  <div class="table-wrap">
                    <table>
                      <thead><tr><th>Docente</th><th>Día</th><th>Jornada</th><th>Horario</th></tr></thead>
                      <tbody>
                        @for (dd of dispDocentes(); track dd.id) {
                          <tr>
                            <td>{{ nombreDocente(dd.docente) }}</td>
                            <td>{{ nombreDia(dd.dia_semana) }}</td>
                            <td>{{ dd.jornada }}</td>
                            <td class="tabular">{{ dd.hora_inicio.slice(0, 5) }} - {{ dd.hora_fin.slice(0, 5) }}</td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }
                @if (dispAmbientes().length > 0) {
                  <div class="table-wrap">
                    <table>
                      <thead><tr><th>Ambiente</th><th>Día</th><th>Jornada</th><th>Horario</th></tr></thead>
                      <tbody>
                        @for (da of dispAmbientes(); track da.id) {
                          <tr>
                            <td>{{ nombreAmbiente(da.ambiente) }}</td>
                            <td>{{ nombreDia(da.dia_semana) }}</td>
                            <td>{{ da.jornada }}</td>
                            <td class="tabular">{{ da.hora_inicio.slice(0, 5) }} - {{ da.hora_fin.slice(0, 5) }}</td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }
              </div>
            }
          </section>
        }

        @if (tab() === 'restricciones') {
          <div [class.split-workspace]="auth.canManageDisponibilidadDocente()">
            @if (auth.canManageDisponibilidadDocente()) {
              <section class="panel">
                <h2>Registrar restricción</h2>
                <form class="field-grid" style="margin-top: 0.9rem;" (ngSubmit)="crearRestriccion()">
                  <div class="field">
                    <label for="re-doc">Docente</label>
                    <select id="re-doc" name="reDoc" required [(ngModel)]="formRest.docente">
                      <option value="">Seleccionar docente</option>
                      @for (d of docentes(); track d.id) {
                        <option [value]="d.id">{{ d.nombres }} {{ d.apellidos }}</option>
                      }
                    </select>
                  </div>
                  <div class="field">
                    <label for="re-ini">Fecha inicio</label>
                    <input id="re-ini" name="reIni" type="date" required [(ngModel)]="formRest.fecha_inicio" />
                  </div>
                  <div class="field">
                    <label for="re-fin">Fecha fin</label>
                    <input id="re-fin" name="reFin" type="date" required [(ngModel)]="formRest.fecha_fin" />
                  </div>
                  <div class="field">
                    <label for="re-mot">Motivo</label>
                    <input id="re-mot" name="reMot" required [(ngModel)]="formRest.motivo" />
                  </div>
                  <div class="actions-row" style="margin-top: 0;">
                    <button type="submit" class="btn btn-primary" [disabled]="guardando()">Registrar restricción</button>
                  </div>
                </form>
              </section>
            }

            <section class="panel">
              @if (restricciones().length === 0) {
                <div class="state-box"><p>No hay restricciones activas registradas.</p></div>
              } @else {
                <div class="table-wrap">
                  <table>
                    <thead><tr><th>Docente</th><th>Período</th><th>Motivo</th><th>Estado</th></tr></thead>
                    <tbody>
                      @for (r of restricciones(); track r.id) {
                        <tr>
                          <td>{{ nombreDocente(r.docente) }}</td>
                          <td class="tabular">{{ r.fecha_inicio }} a {{ r.fecha_fin }}</td>
                          <td>{{ r.motivo }}</td>
                          <td>
                            <span class="status-tag" [class]="r.activo ? 'status-warn' : 'status-ok'">
                              {{ r.activo ? 'Activa' : 'Inactiva' }}
                            </span>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </section>
          </div>
        }
      </div>
    }
  `,
})
export class DocentesComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  readonly tabsMeta: readonly { id: TabDocentes; label: string }[] = [
    { id: 'lista', label: 'Docentes' },
    { id: 'habilitaciones', label: 'Habilitación de resultados' },
    { id: 'disponibilidad', label: 'Disponibilidad horaria' },
    { id: 'restricciones', label: 'Restricciones horarias' },
  ];

  readonly diasSemana = [
    { valor: 1, nombre: 'Lunes' },
    { valor: 2, nombre: 'Martes' },
    { valor: 3, nombre: 'Miércoles' },
    { valor: 4, nombre: 'Jueves' },
    { valor: 5, nombre: 'Viernes' },
    { valor: 6, nombre: 'Sábado' },
    { valor: 7, nombre: 'Domingo' },
  ];

  readonly tab = signal<TabDocentes>('lista');
  readonly loading = signal(true);
  readonly guardando = signal(false);
  readonly loadError = signal('');
  readonly feedbackOk = signal('');
  readonly feedbackError = signal('');

  readonly docentes = signal<Docente[]>([]);
  readonly resultados = signal<ResultadoAprendizaje[]>([]);
  readonly ambientes = signal<Ambiente[]>([]);
  readonly habilitaciones = signal<DocenteResultado[]>([]);
  readonly dispDocentes = signal<DisponibilidadDocente[]>([]);
  readonly dispAmbientes = signal<DisponibilidadAmbiente[]>([]);
  readonly restricciones = signal<RestriccionDocente[]>([]);

  private readonly mapaDocentes = computed(
    () => new Map(this.docentes().map((d) => [d.id, `${d.nombres} ${d.apellidos}`]))
  );
  private readonly mapaAmbientes = computed(
    () => new Map(this.ambientes().map((a) => [a.id, `${a.codigo} - ${a.nombre}`]))
  );

  formDocente = {
    identificacion: '',
    nombres: '',
    apellidos: '',
    correo: '',
    tipo_vinculacion: 'TIEMPO_COMPLETO',
    horas_meta_mensual: '160.00',
  };
  formHab = { docente: '', resultado: '', autorizado: true };
  formDispDoc = { docente: '', dia_semana: 1, jornada: 'MANANA', hora_inicio: '07:00', hora_fin: '12:00' };
  formDispAmb = { ambiente: '', dia_semana: 1, jornada: 'MANANA', hora_inicio: '07:00', hora_fin: '12:00' };
  formRest = { docente: '', fecha_inicio: '', fecha_fin: '', motivo: '' };

  ngOnInit(): void {
    this.cargarTodo();
  }

  navegarTabs(event: KeyboardEvent, actual: TabDocentes): void {
    moverTabConTeclado(
      event,
      this.tabsMeta.map((t) => t.id),
      actual,
      (siguiente) => this.tab.set(siguiente)
    );
  }

  nombreDia(dia: number): string {
    return this.diasSemana.find((d) => d.valor === dia)?.nombre ?? String(dia);
  }

  nombreDocente(id: number): string {
    return this.mapaDocentes().get(id) ?? `#${id}`;
  }

  nombreAmbiente(id: number): string {
    return this.mapaAmbientes().get(id) ?? `#${id}`;
  }

  cargarTodo(): void {
    this.loading.set(true);
    this.loadError.set('');
    forkJoin({
      docentes: this.api.list<Docente>('docentes'),
      resultados: this.api.list<ResultadoAprendizaje>('resultados'),
      ambientes: this.api.list<Ambiente>('ambientes'),
      habilitaciones: this.api.list<DocenteResultado>('docente-resultados'),
      dispDocentes: this.api.list<DisponibilidadDocente>('disponibilidades-docente'),
      dispAmbientes: this.api.list<DisponibilidadAmbiente>('disponibilidades-ambiente'),
      restricciones: this.api.list<RestriccionDocente>('restricciones-docente'),
    }).subscribe({
      next: (r) => {
        this.docentes.set(r.docentes);
        this.resultados.set(r.resultados);
        this.ambientes.set(r.ambientes);
        this.habilitaciones.set(r.habilitaciones);
        this.dispDocentes.set(r.dispDocentes);
        this.dispAmbientes.set(r.dispAmbientes);
        this.restricciones.set(r.restricciones);
        this.loading.set(false);
      },
      error: (err) => {
        this.loadError.set(extractErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  private enviar<T>(
    recurso: string,
    destino: WritableSignal<T[]>,
    payload: unknown,
    mensajeOk: string,
    onReset: () => void
  ): void {
    if (this.guardando()) return;
    this.feedbackOk.set('');
    this.feedbackError.set('');
    this.guardando.set(true);
    this.api.create<T>(recurso, payload).subscribe({
      next: () => {
        this.guardando.set(false);
        onReset();
        this.feedbackOk.set(mensajeOk);
        this.api.list<T>(recurso).subscribe({
          next: (lista) => destino.set(lista),
          error: (err) => this.feedbackError.set(extractErrorMessage(err)),
        });
      },
      error: (err) => {
        this.guardando.set(false);
        this.feedbackError.set(extractErrorMessage(err));
      },
    });
  }

  crearDocente(): void {
    this.enviar<Docente>('docentes', this.docentes, this.formDocente, 'Docente registrado.', () => {
      this.formDocente = {
        identificacion: '',
        nombres: '',
        apellidos: '',
        correo: '',
        tipo_vinculacion: 'TIEMPO_COMPLETO',
        horas_meta_mensual: '160.00',
      };
    });
  }

  crearHabilitacion(): void {
    this.enviar<DocenteResultado>(
      'docente-resultados',
      this.habilitaciones,
      {
        docente: Number(this.formHab.docente),
        resultado: Number(this.formHab.resultado),
        autorizado: true,
      },
      'Habilitación guardada.',
      () => (this.formHab = { docente: '', resultado: '', autorizado: true })
    );
  }

  crearDispDocente(): void {
    this.enviar<DisponibilidadDocente>(
      'disponibilidades-docente',
      this.dispDocentes,
      {
        docente: Number(this.formDispDoc.docente),
        dia_semana: Number(this.formDispDoc.dia_semana),
        jornada: this.formDispDoc.jornada,
        hora_inicio: `${this.formDispDoc.hora_inicio}:00`,
        hora_fin: `${this.formDispDoc.hora_fin}:00`,
        disponible: true,
      },
      'Franja horaria del docente guardada.',
      () =>
        (this.formDispDoc = {
          docente: '',
          dia_semana: 1,
          jornada: 'MANANA',
          hora_inicio: '07:00',
          hora_fin: '12:00',
        })
    );
  }

  crearDispAmbiente(): void {
    this.enviar<DisponibilidadAmbiente>(
      'disponibilidades-ambiente',
      this.dispAmbientes,
      {
        ambiente: Number(this.formDispAmb.ambiente),
        dia_semana: Number(this.formDispAmb.dia_semana),
        jornada: this.formDispAmb.jornada,
        hora_inicio: `${this.formDispAmb.hora_inicio}:00`,
        hora_fin: `${this.formDispAmb.hora_fin}:00`,
        disponible: true,
      },
      'Franja horaria del ambiente guardada.',
      () =>
        (this.formDispAmb = {
          ambiente: '',
          dia_semana: 1,
          jornada: 'MANANA',
          hora_inicio: '07:00',
          hora_fin: '12:00',
        })
    );
  }

  crearRestriccion(): void {
    this.enviar<RestriccionDocente>(
      'restricciones-docente',
      this.restricciones,
      {
        docente: Number(this.formRest.docente),
        fecha_inicio: this.formRest.fecha_inicio,
        fecha_fin: this.formRest.fecha_fin,
        motivo: this.formRest.motivo,
        activo: true,
      },
      'Restricción registrada.',
      () => (this.formRest = { docente: '', fecha_inicio: '', fecha_fin: '', motivo: '' })
    );
  }
}
