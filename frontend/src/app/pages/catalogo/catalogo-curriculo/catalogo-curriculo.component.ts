import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, extractErrorMessage } from '../../../core/api.service';
import {
  Competencia,
  CompetenciaResultado,
  Programa,
  ProgramaCompetencia,
  ResultadoAprendizaje,
} from '../../../core/models';
import { FeedbackEvento } from '../catalogo-programas/catalogo-programas.component';

@Component({
  selector: 'app-catalogo-curriculo',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './catalogo-curriculo.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogoCurriculoComponent {
  private readonly api = inject(ApiService);

  readonly programas = input.required<Programa[]>();
  readonly competencias = input.required<Competencia[]>();
  readonly resultados = input.required<ResultadoAprendizaje[]>();
  readonly programaCompetencias = input.required<ProgramaCompetencia[]>();
  readonly competenciaResultados = input.required<CompetenciaResultado[]>();
  readonly canManage = input.required<boolean>();

  readonly recursoCambiado = output<string>();
  readonly notificar = output<FeedbackEvento>();

  readonly guardando = signal(false);

  formComp = { codigo: '', nombre: '' };
  formRes = { codigo: '', nombre: '' };
  formProgComp = { programa: '', competencia: '', orden: 1, horas: 40 };
  formCompRes = { competencia: '', resultado: '' };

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

  crearCompetencia(): void {
    this.enviar<Competencia>('competencias', this.formComp, 'Competencia creada.', () => {
      this.formComp = { codigo: '', nombre: '' };
    });
  }

  crearResultado(): void {
    this.enviar<ResultadoAprendizaje>('resultados', this.formRes, 'Resultado de aprendizaje creado.', () => {
      this.formRes = { codigo: '', nombre: '' };
    });
  }

  asociarProgramaCompetencia(): void {
    this.enviar<ProgramaCompetencia>(
      'programa-competencias',
      {
        programa: Number(this.formProgComp.programa),
        competencia: Number(this.formProgComp.competencia),
        orden: Number(this.formProgComp.orden),
        horas: Number(this.formProgComp.horas),
      },
      'Competencia asociada al programa.',
      () => (this.formProgComp = { programa: '', competencia: '', orden: 1, horas: 40 })
    );
  }

  asociarCompetenciaResultado(): void {
    this.enviar<CompetenciaResultado>(
      'competencia-resultados',
      {
        competencia: Number(this.formCompRes.competencia),
        resultado: Number(this.formCompRes.resultado),
      },
      'Resultado asociado a la competencia.',
      () => (this.formCompRes = { competencia: '', resultado: '' })
    );
  }
}
