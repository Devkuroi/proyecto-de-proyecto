import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const esLogin = req.url.includes('/auth/login/');
  const esLogout = req.url.includes('/auth/logout/');
  if (esLogin) {
    return next(req);
  }

  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.getToken();
  const authReq =
    token && !req.headers.has('Authorization')
      ? req.clone({ setHeaders: { Authorization: `Token ${token}` } })
      : req;

  return next(authReq).pipe(
    catchError((err: unknown) => {
      if (!esLogout && err instanceof HttpErrorResponse && err.status === 401) {
        auth.clearSession();
        void router.navigate(['/login']);
      }
      return throwError(() => err);
    })
  );
};
