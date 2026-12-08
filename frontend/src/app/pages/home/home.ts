import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { dataCompleta, nomeDoPerfil } from '../../core/formatadores';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoComponent } from '../../shared/cabecalho';
import { IconeComponent } from '../../shared/icone';
import { SeloConexaoComponent } from '../../shared/selo-conexao';

@Component({
  selector: 'app-home',
  imports: [RouterLink, CabecalhoComponent, IconeComponent, SeloConexaoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class HomePage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly sessao = inject(SessaoService);
  private readonly router = inject(Router);

  protected readonly usuario = this.sessao.usuario;
  protected readonly ehCoordenacao = this.sessao.ehCoordenacao;
  protected readonly faltam = signal<number | null>(null);
  protected readonly saindo = signal(false);

  protected readonly linhaData = computed(() => {
    const u = this.usuario();
    return `${dataCompleta()} · ${u ? nomeDoPerfil(u.perfil) : ''}`;
  });

  protected readonly textoContador = computed(() => {
    const n = this.faltam();
    if (n === null) return null;
    if (n === 0) return 'Nenhuma família para atender';
    return n === 1 ? '1 família para atender' : `${n} famílias para atender`;
  });

  ngOnInit(): void {
    this.api.distribuicao().subscribe({
      next: (d) => this.faltam.set(d.contadores.faltam_receber),
      error: () => this.faltam.set(null),
    });
  }

  protected sair(): void {
    if (this.saindo()) return;
    this.saindo.set(true);
    const terminar = () => {
      this.sessao.encerrar();
      void this.router.navigate(['/login']);
    };
    // Apaga o token no servidor; se não houver internet, sai do mesmo jeito neste aparelho.
    this.api.logout().subscribe({ next: terminar, error: terminar });
  }
}
