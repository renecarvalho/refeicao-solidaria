import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconeComponent } from './icone';
import { SeloConexaoComponent } from './selo-conexao';

/**
 * Cabeçalho azul-marinho das telas. Sem `voltarPara`, mostra a marca (login e menu);
 * com ele, mostra o botão de voltar, o título da tela e o selo de conexão.
 */
@Component({
  selector: 'app-cabecalho',
  imports: [RouterLink, IconeComponent, SeloConexaoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    header {
      background: var(--navy); color: var(--branco); padding: 18px 16px 16px;
      display: flex; align-items: center; gap: 12px;
    }
    .logo {
      width: 44px; height: 44px; border-radius: 12px; background: var(--laranja); color: var(--navy);
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .voltar {
      width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center;
      color: var(--branco); flex-shrink: 0; text-decoration: none;
    }
    .voltar:focus-visible { outline: 3px solid #8EC5FF; outline-offset: 2px; }
    .titulo { flex: 1; min-width: 0; }
    h1 { font-size: 18px; line-height: 1.2; }
    p { font-size: 14px; opacity: .9; }
  `,
  template: `
    <header>
      @if (voltarPara(); as destino) {
        <a class="voltar" [routerLink]="destino" [attr.aria-label]="rotuloVoltar()">
          <app-icone nome="voltar" [tamanho]="26" [espessura]="2.4" />
        </a>
      } @else {
        <div class="logo"><app-icone nome="coracao" [tamanho]="28" /></div>
      }
      <div class="titulo">
        <h1 tabindex="-1">{{ titulo() }}</h1>
        <p>{{ subtitulo() }}</p>
      </div>
      @if (voltarPara() && mostrarConexao()) {
        <app-selo-conexao />
      }
    </header>
  `,
})
export class CabecalhoComponent {
  readonly titulo = input.required<string>();
  readonly subtitulo = input('');
  readonly voltarPara = input<string | null>(null);
  readonly rotuloVoltar = input('Voltar');
  readonly mostrarConexao = input(true);
}
