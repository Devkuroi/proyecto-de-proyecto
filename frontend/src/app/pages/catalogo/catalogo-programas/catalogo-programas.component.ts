import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, extractErrorMessage } from '../../../core/api.service';
import { Programa } from '../../../core/models';

export interface FeedbackEvento {
  tipo: 'ok' | 'err';
  mensaje: string;
}

@Component({
  selector: 'app-catalogo-programas',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './catalogo-programas.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogoProgramasComponent {
  private readonly api = inject(ApiService);

  readonly programas = input.required<Programa[]>();
  readonly canManage = input.required<boolean>();
  readonly recursoCambiado = output<string>();
  readonly notificar = output<FeedbackEvento>();

  readonly guardando = signal(false);
  formPrograma = { codigo: '', nombre: '', nivel_formacion: 'Tecnólogo', duracion_horas: 2200 };

  crearPrograma(): void {
    if (this.guardando()) return;
    this.guardando.set(true);
    this.api.create<Programa>('programas', this.formPrograma).subscribe({
      next: () => {
        this.guardando.set(false);
        this.formPrograma = { codigo: '', nombre: '', nivel_formacion: 'Tecnólogo', duracion_horas: 2200 };
        this.notificar.emit({ tipo: 'ok', mensaje: 'Programa registrado correctamente.' });
        this.recursoCambiado.emit('programas');
      },
      error: (err) => {
        this.guardando.set(false);
        this.notificar.emit({ tipo: 'err', mensaje: extractErrorMessage(err) });
      },
    });
  }

  alternarEstadoPrograma(p: Programa): void {
    if (this.guardando()) return;
    const estado = p.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    this.guardando.set(true);
    this.api.update<Programa>('programas', p.id, { estado }).subscribe({
      next: () => {
        this.guardando.set(false);
        this.notificar.emit({
          tipo: 'ok',
          mensaje: `Estado del programa ${p.codigo} actualizado a ${estado}.`,
        });
        this.recursoCambiado.emit('programas');
      },
      error: (err) => {
        this.guardando.set(false);
        this.notificar.emit({ tipo: 'err', mensaje: extractErrorMessage(err) });
      },
    });
  }
}
