import { Injectable, signal } from '@angular/core';

/**
 * Estado da conexão. navigator.onLine sozinho engana (Wi-Fi sem internet), então uma
 * requisição que falha sem resposta também marca "offline", e qualquer resposta marca "online".
 */
@Injectable({ providedIn: 'root' })
export class ConexaoService {
  private readonly _online = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  readonly online = this._online.asReadonly();

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this._online.set(true));
      window.addEventListener('offline', () => this._online.set(false));
    }
  }

  marcarOnline(): void {
    this._online.set(true);
  }

  marcarOffline(): void {
    this._online.set(false);
  }
}
