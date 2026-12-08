import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { ConexaoService } from '../../core/conexao.service';
import { FilaPendentesService } from '../../core/fila-pendentes.service';
import { dataCurta, horaCurta, normalizar } from '../../core/formatadores';
import { Distribuicao, ErroDuplicidade, FamiliaDoDia } from '../../core/modelos';
import { ResultadoService } from '../../core/resultado.service';
import { VIBRACAO_ALERTA, VIBRACAO_SUCESSO, vibrar } from '../../core/vibracao';
import { CabecalhoComponent } from '../../shared/cabecalho';
import { IconeComponent } from '../../shared/icone';

type Aba = 'faltam' | 'receberam';

@Component({
  selector: 'app-distribuicao',
  imports: [FormsModule, CabecalhoComponent, IconeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './distribuicao.html',
  styleUrl: './distribuicao.css',
})
export class DistribuicaoPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly conexao = inject(ConexaoService);
  private readonly fila = inject(FilaPendentesService);
  private readonly resultado = inject(ResultadoService);
  private readonly router = inject(Router);

  protected readonly subtitulo = `${dataCurta()} · Sede da ONG`;
  protected readonly dados = signal<Distribuicao | null>(null);
  protected readonly carregando = signal(true);
  protected readonly erroCarga = signal(false);
  protected readonly erroRegistro = signal<string | null>(null);
  protected readonly registrando = signal<number | null>(null);
  protected readonly busca = signal('');
  protected readonly aba = signal<Aba>('faltam');

  protected readonly avisos = this.fila.avisos;
  protected readonly pendentes = this.fila.itens;
  protected readonly idsPendentes = this.fila.idsDasFamilias;

  protected readonly contadores = computed(() => this.dados()?.contadores ?? null);

  /** Lista da aba atual, filtrada pelo nome (sem acento e sem diferenciar maiúsculas). */
  protected readonly lista = computed<FamiliaDoDia[]>(() => {
    const d = this.dados();
    if (!d) return [];
    const base = this.aba() === 'faltam' ? d.faltam_receber : d.ja_receberam;
    const termo = normalizar(this.busca());
    return termo ? base.filter((f) => normalizar(f.nome_responsavel).includes(termo)) : base;
  });

  constructor() {
    // Quando uma entrega feita sem internet é enviada (ou recusada), recarrega a lista.
    let anterior = this.fila.resolvidas();
    effect(() => {
      const atual = this.fila.resolvidas();
      if (atual !== anterior) {
        anterior = atual;
        this.carregar(false);
      }
    });
  }

  ngOnInit(): void {
    this.carregar(true);
    void this.fila.sincronizar();
  }

  protected carregar(mostrarCarregando: boolean): void {
    if (mostrarCarregando) this.carregando.set(true);
    this.erroCarga.set(false);
    this.api.distribuicao().subscribe({
      next: (d) => {
        this.dados.set(d);
        this.carregando.set(false);
      },
      error: () => {
        this.carregando.set(false);
        // Se já havia lista na tela (ex.: a internet caiu), mantém a que está aberta.
        if (!this.dados()) this.erroCarga.set(true);
      },
    });
  }

  protected dispensar(id: number): void {
    this.fila.dispensarAviso(id);
  }

  protected trocarAba(aba: Aba): void {
    this.aba.set(aba);
  }

  protected registrar(familia: FamiliaDoDia): void {
    if (this.registrando() !== null) return; // um toque por vez: evita enviar duas vezes
    this.erroRegistro.set(null);

    if (!this.conexao.online()) {
      this.guardarSemInternet(familia);
      return;
    }

    this.registrando.set(familia.id);
    this.api.registrarEntrega({ familia: familia.id }).subscribe({
      next: (entrega) => {
        this.registrando.set(null);
        const c = this.contadores();
        vibrar(VIBRACAO_SUCESSO);
        this.resultado.mostrar({
          tipo: 'sucesso',
          familia: familia.nome_responsavel,
          hora: horaCurta(entrega.hora_registro),
          por: entrega.registrado_por_nome,
          moradores: familia.num_moradores,
          faltam: Math.max((c?.faltam_receber ?? 1) - 1, 0),
          receberam: (c?.ja_receberam ?? 0) + 1,
        });
        void this.router.navigate(['/entregas/resultado']);
      },
      error: (e: unknown) => {
        this.registrando.set(null);
        const erro = e instanceof HttpErrorResponse ? e : null;
        if (erro?.status === 409 && (erro.error as ErroDuplicidade)?.codigo === 'duplicidade') {
          const dup = erro.error as ErroDuplicidade;
          vibrar(VIBRACAO_ALERTA);
          this.resultado.mostrar({
            tipo: 'duplicidade',
            familia: familia.nome_responsavel,
            hora: horaCurta(dup.entrega.hora_registro),
            por: dup.entrega.registrado_por_nome,
          });
          void this.router.navigate(['/entregas/resultado']);
        } else if (erro && (erro.status === 0 || erro.status >= 500)) {
          // Sem rede, ou servidor fora do ar/dormindo (502, 503, 504...). Guarda no aparelho: se o
          // pedido tiver chegado ao servidor, o reenvio volta como duplicidade e vira aviso.
          this.guardarSemInternet(familia);
        } else if (erro?.status === 401) {
          // O interceptor já encerrou a sessão e levou para a tela de entrada.
        } else {
          this.erroRegistro.set(this.mensagemDeErro(erro, familia));
        }
      },
    });
  }

  private guardarSemInternet(familia: FamiliaDoDia): void {
    const item = this.fila.adicionar(familia.id, familia.nome_responsavel, familia.num_moradores);
    if (!item) {
      this.erroRegistro.set('Não foi possível guardar a entrega neste aparelho. Entre de novo e tente outra vez.');
      return;
    }
    vibrar(VIBRACAO_SUCESSO);
    this.resultado.mostrar({ tipo: 'pendente', familia: familia.nome_responsavel });
    void this.router.navigate(['/entregas/resultado']);
  }

  private mensagemDeErro(erro: HttpErrorResponse | null, familia: FamiliaDoDia): string {
    const detalhe = erro?.error?.familia?.[0];
    if (typeof detalhe === 'string') return detalhe;
    return `Não foi possível registrar a entrega de ${familia.nome_responsavel}. Tente de novo.`;
  }
}
