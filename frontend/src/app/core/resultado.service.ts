import { Injectable, signal } from '@angular/core';

export type Resultado =
  | { tipo: 'sucesso'; familia: string; hora: string; por: string; moradores: number; faltam: number; receberam: number }
  | { tipo: 'duplicidade'; familia: string; hora: string; por: string }
  | { tipo: 'pendente'; familia: string };

/** Passa o resultado do toque em "Registrar entrega" para a tela de resultado. */
@Injectable({ providedIn: 'root' })
export class ResultadoService {
  readonly atual = signal<Resultado | null>(null);

  mostrar(resultado: Resultado): void {
    this.atual.set(resultado);
  }

  limpar(): void {
    this.atual.set(null);
  }
}
