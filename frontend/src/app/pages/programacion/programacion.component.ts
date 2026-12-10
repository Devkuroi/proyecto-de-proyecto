import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription, forkJoin } from 'rxjs';
import { ApiService, extractErrorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import {
  Ambiente,
  Docente,
  Ficha,
  ProgramacionSesion,
  ResultadoAprendizaje,
} from '../../core/models';
import { SesionModalComponent } from './sesion-modal/sesion-modal.component';

@Component({
  selector: 'app-programacion',
  standalone: true,
  imports: [FormsModule, SesionModalComponent],
  templateUrl: './programacion.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProgramacionComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  private ultimoFoco: HTMLElement | null = null;
  private sesionesSub?: Subscription;

  readonly sesiones = signal<ProgramacionSesion[]>([]);
  readonly fichas = signal<Ficha[]>([]);
  readonly ambientes = signal<Ambiente[]>([]);
  readonly docentes = signal<Docente[]>([]);
  readonly resultados = signal<ResultadoAprendizaje[]>([]);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly filtrosAplicados = signal(false);
  readonly modalAbierto = signal(false);
  readonly sesionEditando = signal<ProgramacionSesion | null>(null);

  filtroFicha = '';
  filtroAmbiente = '';
  filtroDocente = '';
  filtroDesde = '';
  filtroHasta = '';

  ngOnInit(): void {
    this.cargarTodo();
  }

  ngOnDestroy(): void {
    this.sesionesSub?.unsubscribe();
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
    this.sesionEditando.set(sesion ?? null);
    this.modalAbierto.set(true);
  }

  cerrarModal(): void {
    this.modalAbierto.set(false);
    this.sesionEditando.set(null);
    this.ultimoFoco?.focus();
    this.ultimoFoco = null;
  }

  onSesionGuardada(): void {
    this.cerrarModal();
    this.cargarSesiones();
  }

  claseEstado(estado: string): string {
    if (estado === 'CANCELADA') return 'status-err';
    if (estado === 'REPROGRAMADA') return 'status-warn';
    return 'status-ok';
  }
}
