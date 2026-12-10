import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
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

  formDepto = { codigo: '', nombre: '' };
  formMun = { departamento: '', codigo: '', nombre: '' };
  formAmbiente = { municipio: '', codigo: '', nombre: '', tipo: 'AULA', capacidad_aprendices: 30 };

  private enviar<T>(recurso: string, payload: unknown, mensajeOk: string, onReset: () => void): void {
    if (this.guardando()) return;
    this.guardando.set(true);
    this.api.create<T>(recurso, payload).subscribe({
      next: () => {
        this.guardando.set(false);
        onReset();
        this.notificar.emit({ tipo: 'ok', mensaje: mensajeOk });
        this.recursoCambiado.emit(recurso);
      },
      error: (err) => {
        this.guardando.set(false);
        this.notificar.emit({ tipo: 'err', mensaje: extractErrorMessage(err) });
      },
    });
  }

  crearDepartamento(): void {
    this.enviar<Departamento>('departamentos', this.formDepto, 'Departamento registrado.', () => {
      this.formDepto = { codigo: '', nombre: '' };
    });
  }

  crearMunicipio(): void {
    this.enviar<Municipio>(
      'municipios',
      { ...this.formMun, departamento: Number(this.formMun.departamento) },
      'Municipio registrado.',
      () => (this.formMun = { departamento: '', codigo: '', nombre: '' })
    );
  }

  crearAmbiente(): void {
    this.enviar<Ambiente>(
      'ambientes',
      { ...this.formAmbiente, municipio: Number(this.formAmbiente.municipio) },
      'Ambiente registrado.',
      () => (this.formAmbiente = { municipio: '', codigo: '', nombre: '', tipo: 'AULA', capacidad_aprendices: 30 })
    );
  }
}
