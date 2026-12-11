import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, extractErrorMessage } from '../../../core/api.service';
import { Ambiente, Departamento, Municipio } from '../../../core/models';
import { FeedbackEvento } from '../catalogo-programas/catalogo-programas.component';

@Component({
  selector: 'app-catalogo-ambientes',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './catalogo-ambientes.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogoAmbientesComponent {
  private readonly api = inject(ApiService);

  readonly departamentos = input.required<Departamento[]>();
  readonly municipios = input.required<Municipio[]>();
  readonly ambientes = input.required<Ambiente[]>();
  readonly canManage = input.required<boolean>();

  readonly recursoCambiado = output<string>();
  readonly notificar = output<FeedbackEvento>();

  readonly guardando = signal(false);
  readonly departamentoSeleccionado = signal('');

  readonly municipiosFiltrados = computed(() => {
    const deptoId = Number(this.departamentoSeleccionado());
    if (!deptoId) return [];
    return this.municipios().filter((m) => m.departamento === deptoId);
  });

  formAmbiente = { municipio: '', codigo: '', nombre: '', tipo: 'AULA', capacidad_aprendices: 30 };

  onDepartamentoChange(deptoId: string): void {
    this.departamentoSeleccionado.set(deptoId);
    this.formAmbiente.municipio = '';
  }

  crearAmbiente(): void {
    if (this.guardando()) return;
    this.guardando.set(true);
    this.api
      .create<Ambiente>('ambientes', {
        ...this.formAmbiente,
        municipio: Number(this.formAmbiente.municipio),
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.departamentoSeleccionado.set('');
          this.formAmbiente = {
            municipio: '',
            codigo: '',
            nombre: '',
            tipo: 'AULA',
            capacidad_aprendices: 30,
          };
          this.notificar.emit({ tipo: 'ok', mensaje: 'Ambiente registrado.' });
          this.recursoCambiado.emit('ambientes');
        },
        error: (err) => {
          this.guardando.set(false);
          this.notificar.emit({ tipo: 'err', mensaje: extractErrorMessage(err) });
        },
      });
  }
}
