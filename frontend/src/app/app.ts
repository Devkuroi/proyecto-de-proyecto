import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly menuOpen = signal(false);

  private readonly baseNavItems = [
    { path: '/programacion', label: 'Programación y cruces' },
    { path: '/carga-docente', label: 'Carga docente' },
    { path: '/catalogo', label: 'Catálogo curricular' },
    { path: '/docentes', label: 'Habilitaciones y disponibilidad' },
    { path: '/novedades', label: 'Novedades' },
  ];

  readonly navItems = computed(() =>
    this.auth.isAdmin()
      ? [...this.baseNavItems, { path: '/usuarios', label: 'Gestión de usuarios' }]
      : this.baseNavItems
  );

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.menuOpen()) {
      this.menuOpen.set(false);
    }
  }

  toggleMenu(): void {
    this.menuOpen.update((v) => !v);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  logout(): void {
    this.auth.logout();
    this.closeMenu();
    this.router.navigate(['/login']);
  }
}
