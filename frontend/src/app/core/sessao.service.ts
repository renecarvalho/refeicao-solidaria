import { Injectable, computed, signal } from '@angular/core';
import { Usuario } from './modelos';

const CHAVE = 'rs.sessao';
const DOZE_HORAS = 12 * 60 * 60 * 1000;

interface Sessao {
  token: string;
  usuario: Usuario;
  expiraEm: number;
}

/**
 * Guarda o token e o usuário no aparelho. A validade de 12 h é conferida pelo servidor;
 * aqui só evitamos mostrar telas de quem já expirou.
 */
@Injectable({ providedIn: 'root' })
export class SessaoService {
  private readonly dados = signal<Sessao | null>(this.ler());

  readonly usuario = computed(() => this.dados()?.usuario ?? null);
  readonly token = computed(() => this.dados()?.token ?? null);
  readonly logado = computed(() => this.dados() !== null);
  readonly ehCoordenacao = computed(() => this.dados()?.usuario.perfil === 'coordenacao');

  iniciar(token: string, usuario: Usuario): void {
    const sessao: Sessao = { token, usuario, expiraEm: Date.now() + DOZE_HORAS };
    localStorage.setItem(CHAVE, JSON.stringify(sessao));
    this.dados.set(sessao);
  }

  encerrar(): void {
    localStorage.removeItem(CHAVE);
    this.dados.set(null);
  }

  private ler(): Sessao | null {
    try {
      const bruto = localStorage.getItem(CHAVE);
      if (!bruto) return null;
      const s = JSON.parse(bruto) as Sessao;
      if (!s?.token || !s.usuario || s.expiraEm < Date.now()) {
        localStorage.removeItem(CHAVE);
        return null;
      }
      return s;
    } catch {
      localStorage.removeItem(CHAVE);
      return null;
    }
  }
}
