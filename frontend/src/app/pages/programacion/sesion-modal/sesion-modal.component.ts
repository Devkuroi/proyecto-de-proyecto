import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, extractErrorMessage } from '../../../core/api.service';
import {
  Ambiente,
  Docente,
  Ficha,
  ProgramacionSesion,
  ResultadoAprendizaje,
} from '../../../core/models';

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
  selector: 'app-sesion-modal',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './sesion-modal.component.html',
  styleUrl: './sesion-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SesionModalComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly api = inject(ApiService);

  readonly sesion = input<ProgramacionSesion | null>(null);
  readonly fichas = input.required<Ficha[]>();
  readonly ambientes = input.required<Ambiente[]>();
  readonly docentes = input.required<Docente[]>();
  readonly resultados = input.required<ResultadoAprendizaje[]>();

  readonly cerrar = output<void>();
  readonly guardado = output<void>();

  @ViewChild('modalDialog') modalDialog?: ElementRef<HTMLElement>;
  private focoTimer: ReturnType<typeof setTimeout> | null = null;

  readonly guardando = signal(false);
  readonly formError = signal('');
  readonly validacionOk = signal('');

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
    const actual = this.sesion();
    if (actual) {
      this.form = {
        ficha: actual.ficha,
        ambiente: actual.ambiente,
        fecha: actual.fecha,
        jornada: actual.jornada,
        hora_inicio: actual.hora_inicio.slice(0, 5),
        hora_fin: actual.hora_fin.slice(0, 5),
        estado: actual.estado,
        observaciones: actual.observaciones || '',
      };
      this.formDocentes = actual.docentes.map((d) => ({
        docente: d.docente,
        horas_asignadas: String(d.horas_asignadas),
      }));
      this.formResultados = actual.resultados.map((r) => ({
        resultado: r.resultado,
        horas_asignadas: String(r.horas_asignadas),
      }));
    } else {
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
  }

  ngAfterViewInit(): void {
    this.focoTimer = setTimeout(() => {
      this.focoTimer = null;
      const dialog = this.modalDialog?.nativeElement;
      const primero = dialog?.querySelector<HTMLElement>(
        'button, select, input, textarea, [tabindex]:not([tabindex="-1"])'
      );
      (primero ?? dialog)?.focus();
    });
  }

  ngOnDestroy(): void {
    if (this.focoTimer !== null) {
      clearTimeout(this.focoTimer);
    }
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
    const id = this.sesion()?.id;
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
      ...(id ? { sesion_id: id } : {}),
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
    this.api.guardarSesion(this.construirPayload(), this.sesion()?.id).subscribe({
      next: () => {
        this.guardando.set(false);
        this.guardado.emit();
      },
      error: (err) => {
        this.guardando.set(false);
        this.formError.set(extractErrorMessage(err));
      },
    });
  }
}
