import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, tap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { ConexaoService } from './conexao.service';
import { SessaoService } from './sessao.service';

/** Põe o token no cabeçalho (nunca na URL), trata sessão vencida e acompanha a conexão. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const sessao = inject(SessaoService);
  const conexao = inject(ConexaoService);
  const router = inject(Router);

  const daApi = req.url.startsWith(environment.apiUrl);
  const ehLogin = req.url.endsWith('/auth/login/');
  const token = sessao.token();
  const requisicao =
    daApi && token && !ehLogin ? req.clone({ setHeaders: { Authorization: `Token ${token}` } }) : req;

  return next(requisicao).pipe(
    tap({ next: (ev) => { if ('status' in ev) conexao.marcarOnline(); } }),
    catchError((erro: unknown) => {
      if (erro instanceof HttpErrorResponse) {
        // 0 = sem rede; 502/503/504 = servidor fora do ar ou dormindo. Para o voluntário é o mesmo:
        // não dá para registrar agora, então o selo mostra "Offline".
        if (erro.status === 0 || [502, 503, 504].includes(erro.status)) conexao.marcarOffline();
        else conexao.marcarOnline();
        if (erro.status === 401 && daApi && !ehLogin) {
          sessao.encerrar();
          void router.navigate(['/login']);
        }
      }
      return throwError(() => erro);
    }),
  );
};
