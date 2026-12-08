import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';
import { SessaoService } from './sessao.service';

const CHAVE = 'rs.pendentes';
const INTERVALO_REENVIO_MS = 30_000;

export interface Pendente {
  familiaId: number;
  nome: string;
  moradores: number;
  /** Quando a pessoa tocou em "Registrar entrega" (ISO), mesmo sem internet. */
  aparelhoEm: string;
  usuarioId: number;
}

export interface AvisoSincronizacao {
  id: number;
  texto: string;
}

/**
 * Entregas registradas sem internet. Ficam gravadas no aparelho e são reenviadas sozinhas quando
 * a conexão volta. Se o servidor responder 409 (outra pessoa já registrou), vira aviso ao voluntário.
 *
 * Armazenamento simples em localStorage; o Service Worker e o IndexedDB (Dexie) entram na
 * branch feat/modo-offline e substituem só esta camada.
 */
@Injectable({ providedIn: 'root' })
export class FilaPendentesService {
  private readonly api = inject(ApiService);
  private readonly sessao = inject(SessaoService);

  private readonly todos = signal<Pendente[]>(this.ler());
  private sincronizando = false;
  private proximoAviso = 1;

  /** Só as pendências de quem está logado: nunca registra uma entrega no nome de outra pessoa. */
  readonly itens = computed(() => {
    const id = this.sessao.usuario()?.id;
    return this.todos().filter((p) => p.usuarioId === id);
  });
  readonly idsDasFamilias = computed(() => new Set(this.itens().map((p) => p.familiaId)));
  readonly avisos = signal<AvisoSincronizacao[]>([]);
  /** Soma 1 a cada envio resolvido; as telas observam para recarregar a lista. */
  readonly resolvidas = signal(0);

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => void this.sincronizar());
      // O evento "online" não avisa quando só o servidor estava fora do ar: tenta de novo a cada 30 s.
      setInterval(() => {
        if (this.itens().length > 0) void this.sincronizar();
      }, INTERVALO_REENVIO_MS);
    }
  }

  adicionar(familiaId: number, nome: string, moradores: number): Pendente | null {
    const usuarioId = this.sessao.usuario()?.id;
    if (usuarioId === undefined) return null;
    if (this.idsDasFamilias().has(familiaId)) return this.itens().find((p) => p.familiaId === familiaId) ?? null;
    const item: Pendente = { familiaId, nome, moradores, aparelhoEm: new Date().toISOString(), usuarioId };
    this.atualizar([...this.todos(), item]);
    return item;
  }

  dispensarAviso(id: number): void {
    this.avisos.update((a) => a.filter((x) => x.id !== id));
  }

  async sincronizar(): Promise<void> {
    if (this.sincronizando || !this.sessao.logado()) return;
    this.sincronizando = true;
    try {
      for (const item of [...this.itens()]) {
        try {
          await firstValueFrom(
            this.api.registrarEntrega({
              familia: item.familiaId,
              origem_registro: 'offline',
              registrado_no_aparelho_em: item.aparelhoEm,
            }),
          );
          this.remover(item);
        } catch (e) {
          const status = e instanceof HttpErrorResponse ? e.status : 0;
          // Sem rede, servidor fora do ar ou sessão vencida: mantém e tenta mais tarde.
          if (status === 0 || status >= 500 || status === 401) break;
          this.remover(item, this.textoDoAviso(item, e as HttpErrorResponse));
        }
      }
    } finally {
      this.sincronizando = false;
    }
  }

  private textoDoAviso(item: Pendente, e: HttpErrorResponse): string {
    if (e.status === 409 && e.error?.mensagem) {
      return `A entrega de ${item.nome} feita sem internet não foi enviada. ${e.error.mensagem}`;
    }
    return `A entrega de ${item.nome} feita sem internet não foi aceita pelo servidor. Confira a lista e fale com a coordenação.`;
  }

  private remover(item: Pendente, aviso?: string): void {
    this.atualizar(this.todos().filter((p) => !(p.familiaId === item.familiaId && p.usuarioId === item.usuarioId)));
    if (aviso) this.avisos.update((a) => [...a, { id: this.proximoAviso++, texto: aviso }]);
    this.resolvidas.update((n) => n + 1);
  }

  private atualizar(itens: Pendente[]): void {
    this.todos.set(itens);
    try {
      localStorage.setItem(CHAVE, JSON.stringify(itens));
    } catch {
      /* armazenamento cheio ou bloqueado: a fila continua válida só até fechar o app */
    }
  }

  private ler(): Pendente[] {
    try {
      const bruto = JSON.parse(localStorage.getItem(CHAVE) ?? '[]');
      return Array.isArray(bruto) ? (bruto as Pendente[]) : [];
    } catch {
      return [];
    }
  }
}
