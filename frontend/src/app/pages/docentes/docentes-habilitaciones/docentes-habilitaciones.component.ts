import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, extractErrorMessage } from '../../../core/api.service';
import { Docente, DocenteResultado, ResultadoAprendizaje } from '../../../core/models';
import { FeedbackEvento } from '../../catalogo/catalogo-programas/catalogo-programas.component';

@Component({
  selector: 'app-docentes-habilitaciones',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './docentes-habilitaciones.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocentesHabilitacionesComponent {
  private readonly api = inject(ApiService);

  readonly docentes = input.required<Docente[]>();
  readonly resultados = input.required<ResultadoAprendizaje[]>();
  readonly habilitaciones = input.required<DocenteResultado[]>();
  readonly canManage = input.required<boolean>();

  readonly recursoCambiado = output<string>();
  readonly notificar = output<FeedbackEvento>();

  readonly guardando = signal(false);
  formHab = { docente: '', resultado: '', autorizado: true };

  crearHabilitacion(): void {
    if (this.guardando()) return;
    this.guardando.set(true);
    this.api
      .create<DocenteResultado>('docente-resultados', {
        docente: Number(this.formHab.docente),
        resultado: Number(this.formHab.resultado),
        autorizado: true,
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.formHab = { docente: '', resultado: '', autorizado: true };
          this.notificar.emit({ tipo: 'ok', mensaje: 'Habilitación guardada.' });
          this.recursoCambiado.emit('docente-resultados');
        },
        error: (err) => {
          this.guardando.set(false);
          this.notificar.emit({ tipo: 'err', mensaje: extractErrorMessage(err) });
        },
      });
  }
}
