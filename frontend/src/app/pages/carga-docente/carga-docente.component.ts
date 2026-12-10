import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService, extractErrorMessage } from '../../core/api.service';
import { CargaMensual } from '../../core/models';

@Component({
  selector: 'app-carga-docente',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './carga-docente.component.html',
  styleUrl: './carga-docente.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CargaDocenteComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private cargaSub?: Subscription;

  readonly hoy = new Date();
  anio = this.hoy.getFullYear();
  mes = this.hoy.getMonth() + 1;

  readonly meses = [
    { valor: 1, nombre: 'Enero' },
    { valor: 2, nombre: 'Febrero' },
    { valor: 3, nombre: 'Marzo' },
    { valor: 4, nombre: 'Abril' },
    { valor: 5, nombre: 'Mayo' },
    { valor: 6, nombre: 'Junio' },
    { valor: 7, nombre: 'Julio' },
    { valor: 8, nombre: 'Agosto' },
    { valor: 9, nombre: 'Septiembre' },
    { valor: 10, nombre: 'Octubre' },
    { valor: 11, nombre: 'Noviembre' },
    { valor: 12, nombre: 'Diciembre' },
  ];

  readonly filas = signal<CargaMensual[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly resumen = computed(() => {
    const lista = this.filas();
    return {
      pendientes: lista.filter((f) => f.estado === 'Pendiente').length,
      cumplidos: lista.filter((f) => f.estado === 'Cumplido').length,
      excedidos: lista.filter((f) => f.estado === 'Excedido').length,
    };
  });

  ngOnInit(): void {
    this.cargar();
  }

  ngOnDestroy(): void {
    this.cargaSub?.unsubscribe();
  }

  cargar(): void {
    this.cargaSub?.unsubscribe();
    this.loading.set(true);
    this.error.set('');
    this.cargaSub = this.api.cargaMensual(Number(this.anio), Number(this.mes)).subscribe({
      next: (data) => {
        this.filas.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  porcentaje(f: CargaMensual): number {
    if (!f.horas_meta_mensual) return 0;
    return Math.min(100, Math.round((Number(f.horas_programadas) / Number(f.horas_meta_mensual)) * 100));
  }

  claseEstado(estado: string): string {
    if (estado === 'Cumplido') return 'status-ok';
    if (estado === 'Excedido') return 'status-err';
    return 'status-warn';
  }
}
