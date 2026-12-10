import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, extractErrorMessage } from '../../../core/api.service';
import { Docente } from '../../../core/models';
import { FeedbackEvento } from '../../catalogo/catalogo-programas/catalogo-programas.component';

@Component({
  selector: 'app-docentes-lista',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './docentes-lista.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocentesListaComponent {
  private readonly api = inject(ApiService);

  readonly docentes = input.required<Docente[]>();
  readonly canManage = input.required<boolean>();
  readonly recursoCambiado = output<string>();
  readonly notificar = output<FeedbackEvento>();

  readonly guardando = signal(false);

  formDocente = {
    identificacion: '',
    nombres: '',
    apellidos: '',
    correo: '',
    tipo_vinculacion: 'TIEMPO_COMPLETO',
    horas_meta_mensual: '160.00',
  };

  crearDocente(): void {
    if (this.guardando()) return;
    this.guardando.set(true);
    this.api.create<Docente>('docentes', this.formDocente).subscribe({
      next: () => {
        this.guardando.set(false);
        this.formDocente = {
          identificacion: '',
          nombres: '',
          apellidos: '',
          correo: '',
          tipo_vinculacion: 'TIEMPO_COMPLETO',
          horas_meta_mensual: '160.00',
        };
        this.notificar.emit({ tipo: 'ok', mensaje: 'Docente registrado.' });
        this.recursoCambiado.emit('docentes');
      },
      error: (err) => {
        this.guardando.set(false);
        this.notificar.emit({ tipo: 'err', mensaje: extractErrorMessage(err) });
      },
    });
  }
}
