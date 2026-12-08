import { Routes } from '@angular/router';
import { exigeLogin, soVisitante } from './core/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Entrar – Refeição Solidária',
    canActivate: [soVisitante],
    loadComponent: () => import('./pages/login/login').then((m) => m.LoginPage),
  },
  {
    path: 'home',
    title: 'Menu – Refeição Solidária',
    canActivate: [exigeLogin],
    loadComponent: () => import('./pages/home/home').then((m) => m.HomePage),
  },
  {
    path: 'distribuicao',
    title: 'Distribuição do dia – Refeição Solidária',
    canActivate: [exigeLogin],
    loadComponent: () => import('./pages/distribuicao/distribuicao').then((m) => m.DistribuicaoPage),
  },
  {
    path: 'entregas/resultado',
    title: 'Resultado da entrega – Refeição Solidária',
    canActivate: [exigeLogin],
    loadComponent: () => import('./pages/resultado/resultado').then((m) => m.ResultadoPage),
  },
  { path: '', pathMatch: 'full', redirectTo: 'home' },
  { path: '**', redirectTo: 'home' },
];
