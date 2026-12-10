import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService, extractErrorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { NovedadProgramacion, ProgramacionSesion } from '../../core/models';

@Component({
  selector: 'app-novedades',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './novedades.component.html',
  styleUrl: './novedades.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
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
