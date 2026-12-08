import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Distribuicao, Entrega, NovaEntrega, RespostaLogin } from './modelos';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  /** Acorda a API (a hospedagem gratuita dorme) sem esperar resposta. */
  aquecer(): void {
    this.http.get(`${this.base}/saude/`).subscribe({ error: () => undefined });
  }

  login(email: string, password: string): Observable<RespostaLogin> {
    return this.http.post<RespostaLogin>(`${this.base}/auth/login/`, { email, password });
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${this.base}/auth/logout/`, {});
  }

  distribuicao(): Observable<Distribuicao> {
    return this.http.get<Distribuicao>(`${this.base}/distribuicao/`);
  }

  registrarEntrega(entrega: NovaEntrega): Observable<Entrega> {
    return this.http.post<Entrega>(`${this.base}/entregas/`, entrega);
  }
}
