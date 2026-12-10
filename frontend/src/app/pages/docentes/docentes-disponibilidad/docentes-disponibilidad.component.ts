import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, extractErrorMessage } from '../../../core/api.service';
import {
  Ambiente,
  DisponibilidadAmbiente,
  DisponibilidadDocente,
  Docente,
} from '../../../core/models';
import { FeedbackEvento } from '../../catalogo/catalogo-programas/catalogo-programas.component';

@Component({
  selector: 'app-docentes-disponibilidad',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './docentes-disponibilidad.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocentesDisponibilidadComponent {
  private readonly api = inject(ApiService);

  readonly docentes = input.required<Docente[]>();
  readonly ambientes = input.required<Ambiente[]>();
  readonly dispDocentes = input.required<DisponibilidadDocente[]>();
  readonly dispAmbientes = input.required<DisponibilidadAmbiente[]>();
  readonly mapaDocentes = input.required<Map<number, string>>();
  readonly mapaAmbientes = input.required<Map<number, string>>();
  readonly canManageDocente = input.required<boolean>();
  readonly canManageAmbiente = input.required<boolean>();

  readonly recursoCambiado = output<string>();
  readonly notificar = output<FeedbackEvento>();

  readonly guardando = signal(false);

  readonly diasSemana = [
    { valor: 1, nombre: 'Lunes' },
    { valor: 2, nombre: 'Martes' },
    { valor: 3, nombre: 'Miércoles' },
    { valor: 4, nombre: 'Jueves' },
    { valor: 5, nombre: 'Viernes' },
    { valor: 6, nombre: 'Sábado' },
    { valor: 7, nombre: 'Domingo' },
  ];

  formDispDoc = { docente: '', dia_semana: 1, jornada: 'MANANA', hora_inicio: '07:00', hora_fin: '12:00' };
  formDispAmb = { ambiente: '', dia_semana: 1, jornada: 'MANANA', hora_inicio: '07:00', hora_fin: '12:00' };

  nombreDia(dia: number): string {
    return this.diasSemana.find((d) => d.valor === dia)?.nombre ?? String(dia);
  }

  nombreDocente(id: number): string {
    return this.mapaDocentes().get(id) ?? `#${id}`;
  }

  nombreAmbiente(id: number): string {
    return this.mapaAmbientes().get(id) ?? `#${id}`;
  }

  crearDispDocente(): void {
    if (this.guardando()) return;
    this.guardando.set(true);
    this.api
      .create<DisponibilidadDocente>('disponibilidades-docente', {
        docente: Number(this.formDispDoc.docente),
        dia_semana: Number(this.formDispDoc.dia_semana),
        jornada: this.formDispDoc.jornada,
        hora_inicio: `${this.formDispDoc.hora_inicio}:00`,
        hora_fin: `${this.formDispDoc.hora_fin}:00`,
        disponible: true,
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.formDispDoc = {
            docente: '',
            dia_semana: 1,
            jornada: 'MANANA',
            hora_inicio: '07:00',
            hora_fin: '12:00',
          };
          this.notificar.emit({ tipo: 'ok', mensaje: 'Franja horaria del docente guardada.' });
          this.recursoCambiado.emit('disponibilidades-docente');
        },
        error: (err) => {
          this.guardando.set(false);
          this.notificar.emit({ tipo: 'err', mensaje: extractErrorMessage(err) });
        },
      });
  }

  crearDispAmbiente(): void {
    if (this.guardando()) return;
    this.guardando.set(true);
    this.api
      .create<DisponibilidadAmbiente>('disponibilidades-ambiente', {
        ambiente: Number(this.formDispAmb.ambiente),
        dia_semana: Number(this.formDispAmb.dia_semana),
        jornada: this.formDispAmb.jornada,
        hora_inicio: `${this.formDispAmb.hora_inicio}:00`,
        hora_fin: `${this.formDispAmb.hora_fin}:00`,
        disponible: true,
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.formDispAmb = {
            ambiente: '',
            dia_semana: 1,
            jornada: 'MANANA',
            hora_inicio: '07:00',
            hora_fin: '12:00',
          };
          this.notificar.emit({ tipo: 'ok', mensaje: 'Franja horaria del ambiente guardada.' });
          this.recursoCambiado.emit('disponibilidades-ambiente');
        },
        error: (err) => {
          this.guardando.set(false);
          this.notificar.emit({ tipo: 'err', mensaje: extractErrorMessage(err) });
        },
      });
  }
}
