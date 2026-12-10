import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, extractErrorMessage } from '../../../core/api.service';
import { Ficha, Programa } from '../../../core/models';
import { FeedbackEvento } from '../catalogo-programas/catalogo-programas.component';

@Component({
  selector: 'app-catalogo-fichas',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './catalogo-fichas.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogoFichasComponent {
  private readonly api = inject(ApiService);

  readonly programas = input.required<Programa[]>();
  readonly fichas = input.required<Ficha[]>();
  readonly canManage = input.required<boolean>();

  readonly recursoCambiado = output<string>();
  readonly notificar = output<FeedbackEvento>();

  readonly guardando = signal(false);

  formFicha = {
    numero_ficha: '',
    programa: '',
    jornada: 'MANANA',
    numero_aprendices: 25,
    fecha_inicio: '',
    fecha_fin: '',
  };

  crearFicha(): void {
    if (this.guardando()) return;
    this.guardando.set(true);
    this.api.create<Ficha>('fichas', { ...this.formFicha, programa: Number(this.formFicha.programa) }).subscribe({
      next: () => {
        this.guardando.set(false);
        this.formFicha = {
          numero_ficha: '',
          programa: '',
          jornada: 'MANANA',
          numero_aprendices: 25,
          fecha_inicio: '',
          fecha_fin: '',
        };
        this.notificar.emit({ tipo: 'ok', mensaje: 'Ficha creada correctamente.' });
        this.recursoCambiado.emit('fichas');
      },
      error: (err) => {
        this.guardando.set(false);
        this.notificar.emit({ tipo: 'err', mensaje: extractErrorMessage(err) });
      },
    });
  }
}
