import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, extractErrorMessage } from '../../../core/api.service';
import { Docente, RestriccionDocente } from '../../../core/models';
import { FeedbackEvento } from '../../catalogo/catalogo-programas/catalogo-programas.component';

@Component({
  selector: 'app-docentes-restricciones',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './docentes-restricciones.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocentesRestriccionesComponent {
  private readonly api = inject(ApiService);

  readonly docentes = input.required<Docente[]>();
  readonly restricciones = input.required<RestriccionDocente[]>();
  readonly mapaDocentes = input.required<Map<number, string>>();
  readonly canManage = input.required<boolean>();

  readonly recursoCambiado = output<string>();
  readonly notificar = output<FeedbackEvento>();

  readonly guardando = signal(false);
  formRest = { docente: '', fecha_inicio: '', fecha_fin: '', motivo: '' };

  nombreDocente(id: number): string {
    return this.mapaDocentes().get(id) ?? `#${id}`;
  }

  crearRestriccion(): void {
    if (this.guardando()) return;
    this.guardando.set(true);
    this.api
      .create<RestriccionDocente>('restricciones-docente', {
        docente: Number(this.formRest.docente),
        fecha_inicio: this.formRest.fecha_inicio,
        fecha_fin: this.formRest.fecha_fin,
        motivo: this.formRest.motivo,
        activo: true,
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.formRest = { docente: '', fecha_inicio: '', fecha_fin: '', motivo: '' };
          this.notificar.emit({ tipo: 'ok', mensaje: 'Restricción registrada.' });
          this.recursoCambiado.emit('restricciones-docente');
        },
        error: (err) => {
          this.guardando.set(false);
          this.notificar.emit({ tipo: 'err', mensaje: extractErrorMessage(err) });
        },
      });
  }
}
