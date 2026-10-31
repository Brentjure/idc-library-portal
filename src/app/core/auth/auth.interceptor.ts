import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_BASE } from '../api/api-client.service';
import { AuthService } from './auth.service';

/** Name of the header that says why the server ended a session (REPLACED, IDLE, ADMIN, …). */
const ENDED_HEADER = 'X-Session-Ended';

/**
 * Adds the bearer token to API calls, and sends the user back to sign-in when the server rejects it, saying why
 * when the server tells us (signed in elsewhere, idle, signed out by an administrator).
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const isApiCall = req.url.startsWith(API_BASE);
  const isLogin = req.url.endsWith('/auth/login');
  const isLogout = req.url.endsWith('/auth/logout');

  const token = isApiCall && !isLogin ? auth.token() : null;
  const request = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  if (token) auth.noteServerCall();

  return next(request).pipe(
    catchError((err: unknown) => {
      if (isApiCall && !isLogin && !isLogout && err instanceof HttpErrorResponse && err.status === 401) {
        const reason = err.headers.get(ENDED_HEADER);
        auth.clear();
        void router.navigate(['/login'], { queryParams: reason ? { ended: reason.toLowerCase() } : { expired: 1 } });
      }
      return throwError(() => err);
    }),
  );
};
