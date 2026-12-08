import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessaoService } from './sessao.service';

/** Telas internas: só com login. */
export const exigeLogin: CanActivateFn = () => {
  return inject(SessaoService).logado() ? true : inject(Router).createUrlTree(['/login']);
};

/** Tela de entrada: quem já está logado vai direto ao menu. */
export const soVisitante: CanActivateFn = () => {
  return inject(SessaoService).logado() ? inject(Router).createUrlTree(['/home']) : true;
};
