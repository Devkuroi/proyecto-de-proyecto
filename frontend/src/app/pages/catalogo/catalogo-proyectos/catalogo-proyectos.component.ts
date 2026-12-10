import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, extractErrorMessage } from '../../../core/api.service';
import {
  ActividadAprendizaje,
  ActividadProyecto,
  ActividadProyectoResultado,
  Programa,
  ProyectoFormativo,
  ResultadoAprendizaje,
} from '../../../core/models';
import { FeedbackEvento } from '../catalogo-programas/catalogo-programas.component';

@Component({
  selector: 'app-catalogo-proyectos',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './catalogo-proyectos.component.html',
  styleUrl: './catalogo-proyectos.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogoProyectosComponent {
  private readonly api = inject(ApiService);

  readonly programas = input.required<Programa[]>();
  readonly resultados = input.required<ResultadoAprendizaje[]>();
  readonly proyectos = input.required<ProyectoFormativo[]>();
  readonly actividadesProyecto = input.required<ActividadProyecto[]>();
  readonly actividadesProyectoResultados = input.required<ActividadProyectoResultado[]>();
  readonly actividadesAprendizaje = input.required<ActividadAprendizaje[]>();
  readonly canManage = input.required<boolean>();

  readonly recursoCambiado = output<string>();
  readonly notificar = output<FeedbackEvento>();

  readonly guardando = signal(false);

  formProyecto = { programa: '', codigo: '', nombre: '' };
  formActProy = { proyecto: '', codigo: '', nombre: '' };
  formActProyRes = { actividad_proyecto: '', resultado: '', horas_planeadas: '20.00' };
  formActApr = { resultado: '', nombre: '', horas_estimadas: '4.00' };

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

  crearProyecto(): void {
    this.enviar<ProyectoFormativo>(
      'proyectos-formativos',
      { ...this.formProyecto, programa: Number(this.formProyecto.programa) },
      'Proyecto formativo registrado.',
      () => (this.formProyecto = { programa: '', codigo: '', nombre: '' })
    );
  }

  crearActividadProyecto(): void {
    this.enviar<ActividadProyecto>(
      'actividades-proyecto',
      { ...this.formActProy, proyecto: Number(this.formActProy.proyecto) },
      'Actividad de proyecto registrada.',
      () => (this.formActProy = { proyecto: '', codigo: '', nombre: '' })
    );
  }

  vincularActividadResultado(): void {
    this.enviar<ActividadProyectoResultado>(
      'actividad-proyecto-resultados',
      {
        actividad_proyecto: Number(this.formActProyRes.actividad_proyecto),
        resultado: Number(this.formActProyRes.resultado),
        horas_planeadas: this.formActProyRes.horas_planeadas,
      },
      'Resultado vinculado a la actividad de proyecto.',
      () => (this.formActProyRes = { actividad_proyecto: '', resultado: '', horas_planeadas: '20.00' })
    );
  }

  crearActividadAprendizaje(): void {
    this.enviar<ActividadAprendizaje>(
      'actividades-aprendizaje',
      {
        resultado: Number(this.formActApr.resultado),
        nombre: this.formActApr.nombre,
        horas_estimadas: this.formActApr.horas_estimadas,
      },
      'Actividad de aprendizaje registrada.',
      () => (this.formActApr = { resultado: '', nombre: '', horas_estimadas: '4.00' })
    );
  }
}
