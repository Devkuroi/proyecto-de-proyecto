import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  WritableSignal,
  inject,
  signal,
} from '@angular/core';
import { forkJoin } from 'rxjs';
import { ApiService, extractErrorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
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
} from '../../core/models';
import { moverTabConTeclado } from '../../core/tab-navigation';
import { CatalogoAmbientesComponent } from './catalogo-ambientes/catalogo-ambientes.component';
import { CatalogoCurriculoComponent } from './catalogo-curriculo/catalogo-curriculo.component';
import { CatalogoFichasComponent } from './catalogo-fichas/catalogo-fichas.component';
import {
  CatalogoProgramasComponent,
  FeedbackEvento,
} from './catalogo-programas/catalogo-programas.component';
import { CatalogoProyectosComponent } from './catalogo-proyectos/catalogo-proyectos.component';

type TabCatalogo = 'programas' | 'curriculo' | 'proyectos' | 'ambientes' | 'fichas';

@Component({
  selector: 'app-catalogo',
  standalone: true,
  imports: [
    CatalogoProgramasComponent,
    CatalogoCurriculoComponent,
    CatalogoProyectosComponent,
    CatalogoAmbientesComponent,
    CatalogoFichasComponent,
  ],
  templateUrl: './catalogo.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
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

  private readonly destinosPorRecurso: Record<string, WritableSignal<unknown[]>> = {
    programas: this.programas as WritableSignal<unknown[]>,
    competencias: this.competencias as WritableSignal<unknown[]>,
    resultados: this.resultados as WritableSignal<unknown[]>,
    'programa-competencias': this.programaCompetencias as WritableSignal<unknown[]>,
    'competencia-resultados': this.competenciaResultados as WritableSignal<unknown[]>,
    'proyectos-formativos': this.proyectos as WritableSignal<unknown[]>,
    'actividades-proyecto': this.actividadesProyecto as WritableSignal<unknown[]>,
    'actividad-proyecto-resultados': this.actividadesProyectoResultados as WritableSignal<unknown[]>,
    'actividades-aprendizaje': this.actividadesAprendizaje as WritableSignal<unknown[]>,
    departamentos: this.departamentos as WritableSignal<unknown[]>,
    municipios: this.municipios as WritableSignal<unknown[]>,
    ambientes: this.ambientes as WritableSignal<unknown[]>,
    fichas: this.fichas as WritableSignal<unknown[]>,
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

  mostrarFeedback(evento: FeedbackEvento): void {
    this.feedbackOk.set(evento.tipo === 'ok' ? evento.mensaje : '');
    this.feedbackError.set(evento.tipo === 'err' ? evento.mensaje : '');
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
      actividadesProyectoResultados: this.api.list<ActividadProyectoResultado>(
        'actividad-proyecto-resultados'
      ),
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

  recargarRecurso(recurso: string): void {
    const destino = this.destinosPorRecurso[recurso];
    if (!destino) return;
    this.api.list<unknown>(recurso).subscribe({
      next: (lista) => destino.set(lista),
      error: (err) => this.feedbackError.set(extractErrorMessage(err)),
    });
  }
}
