import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  WritableSignal,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService, extractErrorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import {
  ActividadAprendizaje,
  ActividadProyecto,
  ActividadProyectoResultado,
  Ambiente,
  Competencia,
  CompetenciaResultado,
  Departamento,
  Ficha,
  Municipio,
  Programa,
  ProgramaCompetencia,
  ProyectoFormativo,
  ResultadoAprendizaje,
} from '../core/models';
import { moverTabConTeclado } from '../core/tab-navigation';

type TabCatalogo = 'programas' | 'curriculo' | 'proyectos' | 'ambientes' | 'fichas';

@Component({
  selector: 'app-catalogo',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="module-header">
      <h1>Catálogo curricular, ambientes y fichas</h1>
    </header>

    <div class="tabs" role="tablist" aria-label="Secciones del catálogo">
      @for (item of tabsMeta; track item.id) {
        <button
          type="button"
          role="tab"
          class="tab-btn"
          [id]="'tab-' + item.id"
          [class.active]="tab() === item.id"
          [attr.aria-selected]="tab() === item.id"
          [attr.tabindex]="tab() === item.id ? 0 : -1"
          [attr.aria-controls]="'panel-' + item.id"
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
      <div class="state-box" role="status"><p>Cargando catálogos académicos...</p></div>
    } @else if (loadError()) {
      <div class="state-box" role="alert">
        <p>{{ loadError() }}</p>
        <button type="button" class="btn btn-primary" (click)="cargarTodo()">Reintentar</button>
      </div>
    } @else {
      <div role="tabpanel" [id]="'panel-' + tab()" [attr.aria-labelledby]="'tab-' + tab()">
        @if (tab() === 'programas') {
          <div [class.split-workspace]="auth.canManageCatalog()">
            @if (auth.canManageCatalog()) {
              <section class="panel">
                <h2>Registrar programa</h2>
                <form class="field-grid" style="margin-top: 0.9rem;" (ngSubmit)="crearPrograma()">
                  <div class="field">
                    <label for="p-cod">Código único</label>
                    <input id="p-cod" name="pCod" required [(ngModel)]="formPrograma.codigo" />
                  </div>
                  <div class="field">
                    <label for="p-nom">Nombre</label>
                    <input id="p-nom" name="pNom" required [(ngModel)]="formPrograma.nombre" />
                  </div>
                  <div class="field">
                    <label for="p-niv">Nivel de formación</label>
                    <input id="p-niv" name="pNiv" required [(ngModel)]="formPrograma.nivel_formacion" />
                  </div>
                  <div class="field">
                    <label for="p-hor">Duración (horas)</label>
                    <input id="p-hor" name="pHor" type="number" min="1" required [(ngModel)]="formPrograma.duracion_horas" />
                  </div>
                  <div class="actions-row" style="margin-top: 0;">
                    <button type="submit" class="btn btn-primary" [disabled]="guardando()">Guardar programa</button>
                  </div>
                </form>
              </section>
            }

            <section class="panel">
              @if (programas().length === 0) {
                <div class="state-box"><p>Aún no hay programas registrados.</p></div>
              } @else {
                <div class="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Nombre</th>
                        <th>Nivel</th>
                        <th>Duración</th>
                        <th>Estado</th>
                        @if (auth.canManageCatalog()) { <th>Acción</th> }
                      </tr>
                    </thead>
                    <tbody>
                      @for (p of programas(); track p.id) {
                        <tr>
                          <td class="tabular"><strong>{{ p.codigo }}</strong></td>
                          <td>{{ p.nombre }}</td>
                          <td>{{ p.nivel_formacion }}</td>
                          <td class="tabular">{{ p.duracion_horas }} h</td>
                          <td>
                            <span class="status-tag" [class]="p.estado === 'ACTIVO' ? 'status-ok' : 'status-warn'">
                              {{ p.estado }}
                            </span>
                          </td>
                          @if (auth.canManageCatalog()) {
                            <td>
                              <button type="button" class="btn btn-sm" [disabled]="guardando()" (click)="alternarEstadoPrograma(p)">
                                {{ p.estado === 'ACTIVO' ? 'Inactivar' : 'Activar' }}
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
          </div>
        }

        @if (tab() === 'curriculo') {
          @if (auth.canManageCatalog()) {
            <section class="panel">
              <h2>Crear competencia, resultado y asociaciones curriculares</h2>
              <form class="field-grid" style="margin-top: 0.9rem;" (ngSubmit)="crearCompetencia()">
                <div class="field">
                  <label for="c-cod">Código competencia</label>
                  <input id="c-cod" name="cCod" required [(ngModel)]="formComp.codigo" />
                </div>
                <div class="field">
                  <label for="c-nom">Nombre competencia</label>
                  <input id="c-nom" name="cNom" required [(ngModel)]="formComp.nombre" />
                </div>
                <div class="actions-row" style="margin-top: 0; align-self: end;">
                  <button type="submit" class="btn btn-primary" [disabled]="guardando()">Crear competencia</button>
                </div>
              </form>

              <form class="field-grid" style="margin-top: 1.1rem;" (ngSubmit)="crearResultado()">
                <div class="field">
                  <label for="r-cod">Código resultado</label>
                  <input id="r-cod" name="rCod" required [(ngModel)]="formRes.codigo" />
                </div>
                <div class="field">
                  <label for="r-nom">Nombre resultado</label>
                  <input id="r-nom" name="rNom" required [(ngModel)]="formRes.nombre" />
                </div>
                <div class="actions-row" style="margin-top: 0; align-self: end;">
                  <button type="submit" class="btn btn-primary" [disabled]="guardando()">Crear resultado</button>
                </div>
              </form>

              <form class="field-grid" style="margin-top: 1.1rem;" (ngSubmit)="asociarProgramaCompetencia()">
                <div class="field">
                  <label for="pc-prog">Programa</label>
                  <select id="pc-prog" name="pcProg" required [(ngModel)]="formProgComp.programa">
                    <option value="">Seleccionar programa</option>
                    @for (p of programas(); track p.id) {
                      <option [value]="p.id">{{ p.codigo }} - {{ p.nombre }}</option>
                    }
                  </select>
                </div>
                <div class="field">
                  <label for="pc-comp">Competencia</label>
                  <select id="pc-comp" name="pcComp" required [(ngModel)]="formProgComp.competencia">
                    <option value="">Seleccionar competencia</option>
                    @for (c of competencias(); track c.id) {
                      <option [value]="c.id">{{ c.codigo }} - {{ c.nombre }}</option>
                    }
                  </select>
                </div>
                <div class="field">
                  <label for="pc-ord">Orden</label>
                  <input id="pc-ord" name="pcOrd" type="number" min="1" required [(ngModel)]="formProgComp.orden" />
                </div>
                <div class="field">
                  <label for="pc-hor">Horas</label>
                  <input id="pc-hor" name="pcHor" type="number" min="1" required [(ngModel)]="formProgComp.horas" />
                </div>
                <div class="actions-row" style="margin-top: 0; align-self: end;">
                  <button type="submit" class="btn btn-primary" [disabled]="guardando()">Asociar a programa</button>
                </div>
              </form>

              <form class="field-grid" style="margin-top: 1.1rem;" (ngSubmit)="asociarCompetenciaResultado()">
                <div class="field">
                  <label for="cr-comp">Competencia</label>
                  <select id="cr-comp" name="crComp" required [(ngModel)]="formCompRes.competencia">
                    <option value="">Seleccionar competencia</option>
                    @for (c of competencias(); track c.id) {
                      <option [value]="c.id">{{ c.codigo }} - {{ c.nombre }}</option>
                    }
                  </select>
                </div>
                <div class="field">
                  <label for="cr-res">Resultado de aprendizaje</label>
                  <select id="cr-res" name="crRes" required [(ngModel)]="formCompRes.resultado">
                    <option value="">Seleccionar resultado</option>
                    @for (r of resultados(); track r.id) {
                      <option [value]="r.id">{{ r.codigo }} - {{ r.nombre }}</option>
                    }
                  </select>
                </div>
                <div class="actions-row" style="margin-top: 0; align-self: end;">
                  <button type="submit" class="btn btn-primary" [disabled]="guardando()">Asociar resultado</button>
                </div>
              </form>
            </section>
          }

          <section class="panel">
            <h2>Competencias ({{ competencias().length }}) y Resultados ({{ resultados().length }})</h2>
            <div class="field-grid" style="margin-top: 1rem;">
              <div>
                @if (competencias().length === 0) {
                  <div class="state-box"><p>Sin competencias registradas.</p></div>
                } @else {
                  <div class="table-wrap">
                    <table>
                      <thead><tr><th>Código</th><th>Competencia</th></tr></thead>
                      <tbody>
                        @for (c of competencias(); track c.id) {
                          <tr><td class="tabular">{{ c.codigo }}</td><td>{{ c.nombre }}</td></tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }
              </div>
              <div>
                @if (resultados().length === 0) {
                  <div class="state-box"><p>Sin resultados registrados.</p></div>
                } @else {
                  <div class="table-wrap">
                    <table>
                      <thead><tr><th>Código</th><th>Resultado de aprendizaje</th></tr></thead>
                      <tbody>
                        @for (r of resultados(); track r.id) {
                          <tr><td class="tabular">{{ r.codigo }}</td><td>{{ r.nombre }}</td></tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }
              </div>
            </div>

            @if (programaCompetencias().length > 0 || competenciaResultados().length > 0) {
              <div class="field-grid" style="margin-top: 1.25rem;">
                @if (programaCompetencias().length > 0) {
                  <div class="table-wrap">
                    <table>
                      <thead><tr><th>Programa</th><th>Competencia</th><th>Orden</th><th>Horas</th></tr></thead>
                      <tbody>
                        @for (pc of programaCompetencias(); track pc.id) {
                          <tr>
                            <td>{{ pc.programa_nombre || pc.programa }}</td>
                            <td>{{ pc.competencia_nombre || pc.competencia }}</td>
                            <td class="tabular">{{ pc.orden }}</td>
                            <td class="tabular">{{ pc.horas }} h</td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }
                @if (competenciaResultados().length > 0) {
                  <div class="table-wrap">
                    <table>
                      <thead><tr><th>Competencia</th><th>Resultado</th></tr></thead>
                      <tbody>
                        @for (cr of competenciaResultados(); track cr.id) {
                          <tr>
                            <td>{{ cr.competencia_nombre || cr.competencia }}</td>
                            <td>{{ cr.resultado_nombre || cr.resultado }}</td>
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

        @if (tab() === 'proyectos') {
          <div [class.split-workspace]="auth.canManageCatalog()">
            @if (auth.canManageCatalog()) {
              <section class="panel">
                <h2>Planeación pedagógica</h2>
                <form class="field-grid" style="margin-top: 0.9rem;" (ngSubmit)="crearProyecto()">
                  <div class="field">
                    <label for="pf-prog">Programa</label>
                    <select id="pf-prog" name="pfProg" required [(ngModel)]="formProyecto.programa">
                      <option value="">Seleccionar programa</option>
                      @for (p of programas(); track p.id) {
                        <option [value]="p.id">{{ p.codigo }} - {{ p.nombre }}</option>
                      }
                    </select>
                  </div>
                  <div class="field">
                    <label for="pf-cod">Código proyecto</label>
                    <input id="pf-cod" name="pfCod" required [(ngModel)]="formProyecto.codigo" />
                  </div>
                  <div class="field">
                    <label for="pf-nom">Nombre proyecto</label>
                    <input id="pf-nom" name="pfNom" required [(ngModel)]="formProyecto.nombre" />
                  </div>
                  <div class="actions-row" style="margin-top: 0;">
                    <button type="submit" class="btn btn-primary" [disabled]="guardando()">Guardar proyecto</button>
                  </div>
                </form>

                <hr class="divider" />

                <form class="field-grid" (ngSubmit)="crearActividadProyecto()">
                  <div class="field">
                    <label for="ap-proy">Proyecto formativo</label>
                    <select id="ap-proy" name="apProy" required [(ngModel)]="formActProy.proyecto">
                      <option value="">Seleccionar proyecto</option>
                      @for (pf of proyectos(); track pf.id) {
                        <option [value]="pf.id">{{ pf.codigo }} - {{ pf.nombre }}</option>
                      }
                    </select>
                  </div>
                  <div class="field">
                    <label for="ap-cod">Código actividad</label>
                    <input id="ap-cod" name="apCod" required [(ngModel)]="formActProy.codigo" />
                  </div>
                  <div class="field">
                    <label for="ap-nom">Actividad de proyecto</label>
                    <input id="ap-nom" name="apNom" required [(ngModel)]="formActProy.nombre" />
                  </div>
                  <div class="actions-row" style="margin-top: 0;">
                    <button type="submit" class="btn btn-primary" [disabled]="guardando()">Guardar actividad de proyecto</button>
                  </div>
                </form>

                <hr class="divider" />

                <form class="field-grid" (ngSubmit)="vincularActividadResultado()">
                  <div class="field">
                    <label for="apr-act">Actividad de proyecto</label>
                    <select id="apr-act" name="aprAct" required [(ngModel)]="formActProyRes.actividad_proyecto">
                      <option value="">Seleccionar actividad</option>
                      @for (ap of actividadesProyecto(); track ap.id) {
                        <option [value]="ap.id">{{ ap.codigo }} - {{ ap.nombre }}</option>
                      }
                    </select>
                  </div>
                  <div class="field">
                    <label for="apr-res">Resultado</label>
                    <select id="apr-res" name="aprRes" required [(ngModel)]="formActProyRes.resultado">
                      <option value="">Seleccionar resultado</option>
                      @for (r of resultados(); track r.id) {
                        <option [value]="r.id">{{ r.codigo }} - {{ r.nombre }}</option>
                      }
                    </select>
                  </div>
                  <div class="field">
                    <label for="apr-hor">Horas planeadas</label>
                    <input id="apr-hor" name="aprHor" type="number" step="0.25" min="0.25" required [(ngModel)]="formActProyRes.horas_planeadas" />
                  </div>
                  <div class="actions-row" style="margin-top: 0;">
                    <button type="submit" class="btn btn-primary" [disabled]="guardando()">Vincular resultado</button>
                  </div>
                </form>

                <hr class="divider" />

                <form class="field-grid" (ngSubmit)="crearActividadAprendizaje()">
                  <div class="field">
                    <label for="aa-res">Resultado</label>
                    <select id="aa-res" name="aaRes" required [(ngModel)]="formActApr.resultado">
                      <option value="">Seleccionar resultado</option>
                      @for (r of resultados(); track r.id) {
                        <option [value]="r.id">{{ r.codigo }} - {{ r.nombre }}</option>
                      }
                    </select>
                  </div>
                  <div class="field">
                    <label for="aa-nom">Actividad de aprendizaje</label>
                    <input id="aa-nom" name="aaNom" required [(ngModel)]="formActApr.nombre" />
                  </div>
                  <div class="field">
                    <label for="aa-hor">Horas estimadas</label>
                    <input id="aa-hor" name="aaHor" type="number" step="0.25" min="0.25" required [(ngModel)]="formActApr.horas_estimadas" />
                  </div>
                  <div class="actions-row" style="margin-top: 0;">
                    <button type="submit" class="btn btn-primary" [disabled]="guardando()">Guardar actividad de aprendizaje</button>
                  </div>
                </form>
              </section>
            }

            <section class="panel">
              <h2>Proyectos formativos ({{ proyectos().length }})</h2>
              @if (proyectos().length === 0) {
                <div class="state-box" style="margin-top: 0.75rem;"><p>No hay proyectos formativos registrados.</p></div>
              } @else {
                <div class="table-wrap" style="margin-top: 0.75rem;">
                  <table>
                    <thead><tr><th>Código</th><th>Proyecto</th><th>Programa</th><th>Estado</th></tr></thead>
                    <tbody>
                      @for (pf of proyectos(); track pf.id) {
                        <tr>
                          <td class="tabular">{{ pf.codigo }}</td>
                          <td>{{ pf.nombre }}</td>
                          <td>{{ pf.programa_nombre || pf.programa }}</td>
                           <td>
                             <span class="status-tag" [class]="pf.estado === 'ACTIVO' ? 'status-ok' : 'status-warn'">
                               {{ pf.estado }}
                             </span>
                           </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }

              @if (actividadesProyectoResultados().length > 0) {
                <h2 style="margin-top: 1.5rem;">Actividades de proyecto vinculadas</h2>
                <div class="table-wrap" style="margin-top: 0.75rem;">
                  <table>
                    <thead><tr><th>Actividad</th><th>Resultado</th><th>Horas planeadas</th></tr></thead>
                    <tbody>
                      @for (apr of actividadesProyectoResultados(); track apr.id) {
                        <tr>
                          <td>{{ apr.actividad_nombre || apr.actividad_proyecto }}</td>
                          <td>{{ apr.resultado_nombre || apr.resultado }}</td>
                          <td class="tabular">{{ apr.horas_planeadas }} h</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }

              @if (actividadesAprendizaje().length > 0) {
                <h2 style="margin-top: 1.5rem;">Actividades de aprendizaje</h2>
                <div class="table-wrap" style="margin-top: 0.75rem;">
                  <table>
                    <thead><tr><th>Resultado</th><th>Actividad</th><th>Horas</th></tr></thead>
                    <tbody>
                      @for (aa of actividadesAprendizaje(); track aa.id) {
                        <tr>
                          <td>{{ aa.resultado_nombre || aa.resultado }}</td>
                          <td>{{ aa.nombre }}</td>
                          <td class="tabular">{{ aa.horas_estimadas }} h</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </section>
          </div>
        }

        @if (tab() === 'ambientes') {
          @if (auth.canManageCatalog()) {
            <section class="panel">
              <h2>Ubicación geográfica y ambientes de formación</h2>

              <form class="field-grid" style="margin-top: 0.9rem;" (ngSubmit)="crearDepartamento()">
                <div class="field">
                  <label for="dep-cod">Código departamento</label>
                  <input id="dep-cod" name="depCod" required [(ngModel)]="formDepto.codigo" />
                </div>
                <div class="field">
                  <label for="dep-nom">Nombre departamento</label>
                  <input id="dep-nom" name="depNom" required [(ngModel)]="formDepto.nombre" />
                </div>
                <div class="actions-row" style="margin-top: 0; align-self: end;">
                  <button type="submit" class="btn btn-primary" [disabled]="guardando()">Guardar departamento</button>
                </div>
              </form>

              <form class="field-grid" style="margin-top: 1.1rem;" (ngSubmit)="crearMunicipio()">
                <div class="field">
                  <label for="mun-dep">Departamento</label>
                  <select id="mun-dep" name="munDep" required [(ngModel)]="formMun.departamento">
                    <option value="">Seleccionar departamento</option>
                    @for (d of departamentos(); track d.id) {
                      <option [value]="d.id">{{ d.nombre }}</option>
                    }
                  </select>
                </div>
                <div class="field">
                  <label for="mun-cod">Código municipio</label>
                  <input id="mun-cod" name="munCod" required [(ngModel)]="formMun.codigo" />
                </div>
                <div class="field">
                  <label for="mun-nom">Nombre municipio</label>
                  <input id="mun-nom" name="munNom" required [(ngModel)]="formMun.nombre" />
                </div>
                <div class="actions-row" style="margin-top: 0; align-self: end;">
                  <button type="submit" class="btn btn-primary" [disabled]="guardando()">Guardar municipio</button>
                </div>
              </form>

              <form class="field-grid" style="margin-top: 1.1rem;" (ngSubmit)="crearAmbiente()">
                <div class="field">
                  <label for="a-mun">Municipio</label>
                  <select id="a-mun" name="aMun" required [(ngModel)]="formAmbiente.municipio">
                    <option value="">Seleccionar municipio</option>
                    @for (m of municipios(); track m.id) {
                      <option [value]="m.id">{{ m.nombre }} ({{ m.departamento_nombre }})</option>
                    }
                  </select>
                </div>
                <div class="field">
                  <label for="a-cod">Código único ambiente</label>
                  <input id="a-cod" name="aCod" required [(ngModel)]="formAmbiente.codigo" />
                </div>
                <div class="field">
                  <label for="a-nom">Nombre ambiente</label>
                  <input id="a-nom" name="aNom" required [(ngModel)]="formAmbiente.nombre" />
                </div>
                <div class="field">
                  <label for="a-tipo">Tipo</label>
                  <select id="a-tipo" name="aTipo" [(ngModel)]="formAmbiente.tipo">
                    <option value="AULA">Aula</option>
                    <option value="LABORATORIO">Laboratorio</option>
                    <option value="TALLER">Taller</option>
                    <option value="AUDITORIO">Auditorio</option>
                    <option value="VIRTUAL">Virtual</option>
                  </select>
                </div>
                <div class="field">
                  <label for="a-cap">Capacidad</label>
                  <input id="a-cap" name="aCap" type="number" min="1" required [(ngModel)]="formAmbiente.capacidad_aprendices" />
                </div>
                <div class="actions-row" style="margin-top: 0; align-self: end;">
                  <button type="submit" class="btn btn-primary" [disabled]="guardando()">Guardar ambiente</button>
                </div>
              </form>
            </section>
          }

          <section class="panel">
            @if (ambientes().length === 0) {
              <div class="state-box"><p>No hay ambientes registrados todavía.</p></div>
            } @else {
              <div class="table-wrap">
                <table>
                  <thead><tr><th>Código</th><th>Nombre</th><th>Municipio</th><th>Tipo</th><th>Capacidad</th><th>Estado</th></tr></thead>
                  <tbody>
                    @for (a of ambientes(); track a.id) {
                      <tr>
                        <td class="tabular"><strong>{{ a.codigo }}</strong></td>
                        <td>{{ a.nombre }}</td>
                        <td>{{ a.municipio_nombre || a.municipio }}</td>
                        <td>{{ a.tipo }}</td>
                        <td class="tabular">{{ a.capacidad_aprendices }}</td>
                        <td>
                          <span class="status-tag" [class]="a.estado === 'ACTIVO' ? 'status-ok' : 'status-warn'">
                            {{ a.estado }}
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

        @if (tab() === 'fichas') {
          <div [class.split-workspace]="auth.canManageCatalog()">
            @if (auth.canManageCatalog()) {
              <section class="panel">
                <h2>Crear ficha de formación</h2>
                <form class="field-grid" style="margin-top: 0.9rem;" (ngSubmit)="crearFicha()">
                  <div class="field">
                    <label for="fi-num">Número de ficha</label>
                    <input id="fi-num" name="fiNum" required [(ngModel)]="formFicha.numero_ficha" />
                  </div>
                  <div class="field">
                    <label for="fi-prog">Programa</label>
                    <select id="fi-prog" name="fiProg" required [(ngModel)]="formFicha.programa">
                      <option value="">Seleccionar programa</option>
                      @for (p of programas(); track p.id) {
                        <option [value]="p.id">{{ p.codigo }} - {{ p.nombre }}</option>
                      }
                    </select>
                  </div>
                  <div class="field">
                    <label for="fi-jor">Jornada</label>
                    <select id="fi-jor" name="fiJor" [(ngModel)]="formFicha.jornada">
                      <option value="MANANA">Mañana</option>
                      <option value="TARDE">Tarde</option>
                      <option value="NOCHE">Noche</option>
                    </select>
                  </div>
                  <div class="field">
                    <label for="fi-apr">Aprendices</label>
                    <input id="fi-apr" name="fiApr" type="number" min="1" required [(ngModel)]="formFicha.numero_aprendices" />
                  </div>
                  <div class="field">
                    <label for="fi-ini">Fecha inicio</label>
                    <input id="fi-ini" name="fiIni" type="date" required [(ngModel)]="formFicha.fecha_inicio" />
                  </div>
                  <div class="field">
                    <label for="fi-fin">Fecha fin</label>
                    <input id="fi-fin" name="fiFin" type="date" required [(ngModel)]="formFicha.fecha_fin" />
                  </div>
                  <div class="actions-row" style="margin-top: 0;">
                    <button type="submit" class="btn btn-primary" [disabled]="guardando()">Guardar ficha</button>
                  </div>
                </form>
              </section>
            }

            <section class="panel">
              @if (fichas().length === 0) {
                <div class="state-box"><p>No hay fichas registradas.</p></div>
              } @else {
                <div class="table-wrap">
                  <table>
                    <thead><tr><th>Ficha</th><th>Programa</th><th>Jornada</th><th>Aprendices</th><th>Vigencia</th></tr></thead>
                    <tbody>
                      @for (f of fichas(); track f.id) {
                        <tr>
                          <td class="tabular"><strong>{{ f.numero_ficha }}</strong></td>
                          <td>{{ f.programa_nombre || f.programa }}</td>
                          <td>{{ f.jornada }}</td>
                          <td class="tabular">{{ f.numero_aprendices }}</td>
                          <td class="tabular">{{ f.fecha_inicio }} a {{ f.fecha_fin }}</td>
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
  styles: `
    .divider {
      border: 0;
      border-top: 1px solid var(--border);
      margin: 1.25rem 0;
    }
  `,
})
export class CatalogoComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  readonly tabsMeta: readonly { id: TabCatalogo; label: string }[] = [
    { id: 'programas', label: 'Programas' },
    { id: 'curriculo', label: 'Competencias y resultados' },
    { id: 'proyectos', label: 'Proyectos formativos' },
    { id: 'ambientes', label: 'Ambientes y municipios' },
    { id: 'fichas', label: 'Fichas' },
  ];

  readonly tab = signal<TabCatalogo>('programas');
  readonly loading = signal(true);
  readonly guardando = signal(false);
  readonly loadError = signal('');
  readonly feedbackOk = signal('');
  readonly feedbackError = signal('');

  readonly programas = signal<Programa[]>([]);
  readonly competencias = signal<Competencia[]>([]);
  readonly resultados = signal<ResultadoAprendizaje[]>([]);
  readonly programaCompetencias = signal<ProgramaCompetencia[]>([]);
  readonly competenciaResultados = signal<CompetenciaResultado[]>([]);
  readonly proyectos = signal<ProyectoFormativo[]>([]);
  readonly actividadesProyecto = signal<ActividadProyecto[]>([]);
  readonly actividadesProyectoResultados = signal<ActividadProyectoResultado[]>([]);
  readonly actividadesAprendizaje = signal<ActividadAprendizaje[]>([]);
  readonly departamentos = signal<Departamento[]>([]);
  readonly municipios = signal<Municipio[]>([]);
  readonly ambientes = signal<Ambiente[]>([]);
  readonly fichas = signal<Ficha[]>([]);

  formPrograma = { codigo: '', nombre: '', nivel_formacion: 'Tecnólogo', duracion_horas: 2200 };
  formComp = { codigo: '', nombre: '' };
  formRes = { codigo: '', nombre: '' };
  formProgComp = { programa: '', competencia: '', orden: 1, horas: 40 };
  formCompRes = { competencia: '', resultado: '' };
  formProyecto = { programa: '', codigo: '', nombre: '' };
  formActProy = { proyecto: '', codigo: '', nombre: '' };
  formActProyRes = { actividad_proyecto: '', resultado: '', horas_planeadas: '20.00' };
  formActApr = { resultado: '', nombre: '', horas_estimadas: '4.00' };
  formDepto = { codigo: '', nombre: '' };
  formMun = { departamento: '', codigo: '', nombre: '' };
  formAmbiente = { municipio: '', codigo: '', nombre: '', tipo: 'AULA', capacidad_aprendices: 30 };
  formFicha = {
    numero_ficha: '',
    programa: '',
    jornada: 'MANANA',
    numero_aprendices: 25,
    fecha_inicio: '',
    fecha_fin: '',
  };

  ngOnInit(): void {
    this.cargarTodo();
  }

  navegarTabs(event: KeyboardEvent, actual: TabCatalogo): void {
    moverTabConTeclado(
      event,
      this.tabsMeta.map((t) => t.id),
      actual,
      (siguiente) => this.tab.set(siguiente)
    );
  }

  cargarTodo(): void {
    this.loading.set(true);
    this.loadError.set('');
    forkJoin({
      programas: this.api.list<Programa>('programas'),
      competencias: this.api.list<Competencia>('competencias'),
      resultados: this.api.list<ResultadoAprendizaje>('resultados'),
      programaCompetencias: this.api.list<ProgramaCompetencia>('programa-competencias'),
      competenciaResultados: this.api.list<CompetenciaResultado>('competencia-resultados'),
      proyectos: this.api.list<ProyectoFormativo>('proyectos-formativos'),
      actividadesProyecto: this.api.list<ActividadProyecto>('actividades-proyecto'),
      actividadesProyectoResultados: this.api.list<ActividadProyectoResultado>('actividad-proyecto-resultados'),
      actividadesAprendizaje: this.api.list<ActividadAprendizaje>('actividades-aprendizaje'),
      departamentos: this.api.list<Departamento>('departamentos'),
      municipios: this.api.list<Municipio>('municipios'),
      ambientes: this.api.list<Ambiente>('ambientes'),
      fichas: this.api.list<Ficha>('fichas'),
    }).subscribe({
      next: (r) => {
        this.programas.set(r.programas);
        this.competencias.set(r.competencias);
        this.resultados.set(r.resultados);
        this.programaCompetencias.set(r.programaCompetencias);
        this.competenciaResultados.set(r.competenciaResultados);
        this.proyectos.set(r.proyectos);
        this.actividadesProyecto.set(r.actividadesProyecto);
        this.actividadesProyectoResultados.set(r.actividadesProyectoResultados);
        this.actividadesAprendizaje.set(r.actividadesAprendizaje);
        this.departamentos.set(r.departamentos);
        this.municipios.set(r.municipios);
        this.ambientes.set(r.ambientes);
        this.fichas.set(r.fichas);
        this.loading.set(false);
      },
      error: (err) => {
        this.loadError.set(extractErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  private recargarRecurso<T>(recurso: string, destino: WritableSignal<T[]>): void {
    this.api.list<T>(recurso).subscribe({
      next: (lista) => destino.set(lista),
      error: (err) => this.feedbackError.set(extractErrorMessage(err)),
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
        this.recargarRecurso(recurso, destino);
      },
      error: (err) => {
        this.guardando.set(false);
        this.feedbackError.set(extractErrorMessage(err));
      },
    });
  }

  crearPrograma(): void {
    this.enviar<Programa>(
      'programas',
      this.programas,
      this.formPrograma,
      'Programa registrado correctamente.',
      () => (this.formPrograma = { codigo: '', nombre: '', nivel_formacion: 'Tecnólogo', duracion_horas: 2200 })
    );
  }

  alternarEstadoPrograma(p: Programa): void {
    if (this.guardando()) return;
    this.feedbackOk.set('');
    this.feedbackError.set('');
    const estado = p.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    this.guardando.set(true);
    this.api.update<Programa>('programas', p.id, { estado }).subscribe({
      next: () => {
        this.guardando.set(false);
        this.feedbackOk.set(`Estado del programa ${p.codigo} actualizado a ${estado}.`);
        this.recargarRecurso('programas', this.programas);
      },
      error: (err) => {
        this.guardando.set(false);
        this.feedbackError.set(extractErrorMessage(err));
      },
    });
  }

  crearCompetencia(): void {
    this.enviar<Competencia>(
      'competencias',
      this.competencias,
      this.formComp,
      'Competencia creada.',
      () => (this.formComp = { codigo: '', nombre: '' })
    );
  }

  crearResultado(): void {
    this.enviar<ResultadoAprendizaje>(
      'resultados',
      this.resultados,
      this.formRes,
      'Resultado de aprendizaje creado.',
      () => (this.formRes = { codigo: '', nombre: '' })
    );
  }

  asociarProgramaCompetencia(): void {
    this.enviar<ProgramaCompetencia>(
      'programa-competencias',
      this.programaCompetencias,
      {
        programa: Number(this.formProgComp.programa),
        competencia: Number(this.formProgComp.competencia),
        orden: Number(this.formProgComp.orden),
        horas: Number(this.formProgComp.horas),
      },
      'Competencia asociada al programa.',
      () => (this.formProgComp = { programa: '', competencia: '', orden: 1, horas: 40 })
    );
  }

  asociarCompetenciaResultado(): void {
    this.enviar<CompetenciaResultado>(
      'competencia-resultados',
      this.competenciaResultados,
      {
        competencia: Number(this.formCompRes.competencia),
        resultado: Number(this.formCompRes.resultado),
      },
      'Resultado asociado a la competencia.',
      () => (this.formCompRes = { competencia: '', resultado: '' })
    );
  }

  crearProyecto(): void {
    this.enviar<ProyectoFormativo>(
      'proyectos-formativos',
      this.proyectos,
      { ...this.formProyecto, programa: Number(this.formProyecto.programa) },
      'Proyecto formativo registrado.',
      () => (this.formProyecto = { programa: '', codigo: '', nombre: '' })
    );
  }

  crearActividadProyecto(): void {
    this.enviar<ActividadProyecto>(
      'actividades-proyecto',
      this.actividadesProyecto,
      { ...this.formActProy, proyecto: Number(this.formActProy.proyecto) },
      'Actividad de proyecto registrada.',
      () => (this.formActProy = { proyecto: '', codigo: '', nombre: '' })
    );
  }

  vincularActividadResultado(): void {
    this.enviar<ActividadProyectoResultado>(
      'actividad-proyecto-resultados',
      this.actividadesProyectoResultados,
      {
        actividad_proyecto: Number(this.formActProyRes.actividad_proyecto),
        resultado: Number(this.formActProyRes.resultado),
        horas_planeadas: this.formActProyRes.horas_planeadas,
      },
      'Resultado vinculado a la actividad de proyecto.',
      () => (this.formActProyRes = { actividad_proyecto: '', resultado: '', horas_planeadas: '20.00' })
    );
  }

  crearActividadAprendizaje(): void {
    this.enviar<ActividadAprendizaje>(
      'actividades-aprendizaje',
      this.actividadesAprendizaje,
      {
        resultado: Number(this.formActApr.resultado),
        nombre: this.formActApr.nombre,
        horas_estimadas: this.formActApr.horas_estimadas,
      },
      'Actividad de aprendizaje registrada.',
      () => (this.formActApr = { resultado: '', nombre: '', horas_estimadas: '4.00' })
    );
  }

  crearDepartamento(): void {
    this.enviar<Departamento>(
      'departamentos',
      this.departamentos,
      this.formDepto,
      'Departamento registrado.',
      () => (this.formDepto = { codigo: '', nombre: '' })
    );
  }

  crearMunicipio(): void {
    this.enviar<Municipio>(
      'municipios',
      this.municipios,
      { ...this.formMun, departamento: Number(this.formMun.departamento) },
      'Municipio registrado.',
      () => (this.formMun = { departamento: '', codigo: '', nombre: '' })
    );
  }

  crearAmbiente(): void {
    this.enviar<Ambiente>(
      'ambientes',
      this.ambientes,
      { ...this.formAmbiente, municipio: Number(this.formAmbiente.municipio) },
      'Ambiente registrado.',
      () => (this.formAmbiente = { municipio: '', codigo: '', nombre: '', tipo: 'AULA', capacidad_aprendices: 30 })
    );
  }

  crearFicha(): void {
    this.enviar<Ficha>(
      'fichas',
      this.fichas,
      { ...this.formFicha, programa: Number(this.formFicha.programa) },
      'Ficha creada correctamente.',
      () =>
        (this.formFicha = {
          numero_ficha: '',
          programa: '',
          jornada: 'MANANA',
          numero_aprendices: 25,
          fecha_inicio: '',
          fecha_fin: '',
        })
    );
  }
}
