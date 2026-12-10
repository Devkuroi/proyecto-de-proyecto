import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  WritableSignal,
  computed,
  inject,
  signal,
} from '@angular/core';
import { forkJoin } from 'rxjs';
import { ApiService, extractErrorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import {
  Ambiente,
  DisponibilidadAmbiente,
  DisponibilidadDocente,
  Docente,
  DocenteResultado,
  RestriccionDocente,
  ResultadoAprendizaje,
} from '../../core/models';
import { moverTabConTeclado } from '../../core/tab-navigation';
import { FeedbackEvento } from '../catalogo/catalogo-programas/catalogo-programas.component';
import { DocentesDisponibilidadComponent } from './docentes-disponibilidad/docentes-disponibilidad.component';
import { DocentesHabilitacionesComponent } from './docentes-habilitaciones/docentes-habilitaciones.component';
import { DocentesListaComponent } from './docentes-lista/docentes-lista.component';
import { DocentesRestriccionesComponent } from './docentes-restricciones/docentes-restricciones.component';

type TabDocentes = 'lista' | 'habilitaciones' | 'disponibilidad' | 'restricciones';

@Component({
  selector: 'app-docentes',
  standalone: true,
  imports: [
    DocentesListaComponent,
    DocentesHabilitacionesComponent,
    DocentesDisponibilidadComponent,
    DocentesRestriccionesComponent,
  ],
  templateUrl: './docentes.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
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

  readonly tab = signal<TabDocentes>('lista');
  readonly loading = signal(true);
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

  readonly mapaDocentes = computed(
    () => new Map(this.docentes().map((d) => [d.id, `${d.nombres} ${d.apellidos}`]))
  );
  readonly mapaAmbientes = computed(
    () => new Map(this.ambientes().map((a) => [a.id, `${a.codigo} - ${a.nombre}`]))
  );

  private readonly destinosPorRecurso: Record<string, WritableSignal<unknown[]>> = {
    docentes: this.docentes as WritableSignal<unknown[]>,
    'docente-resultados': this.habilitaciones as WritableSignal<unknown[]>,
    'disponibilidades-docente': this.dispDocentes as WritableSignal<unknown[]>,
    'disponibilidades-ambiente': this.dispAmbientes as WritableSignal<unknown[]>,
    'restricciones-docente': this.restricciones as WritableSignal<unknown[]>,
  };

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

  mostrarFeedback(evento: FeedbackEvento): void {
    this.feedbackOk.set(evento.tipo === 'ok' ? evento.mensaje : '');
    this.feedbackError.set(evento.tipo === 'err' ? evento.mensaje : '');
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

  recargarRecurso(recurso: string): void {
    const destino = this.destinosPorRecurso[recurso];
    if (!destino) return;
    this.api.list<unknown>(recurso).subscribe({
      next: (lista) => destino.set(lista),
      error: (err) => this.feedbackError.set(extractErrorMessage(err)),
    });
  }
}
