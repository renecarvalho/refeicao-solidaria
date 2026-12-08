import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type NomeIcone =
  | 'coracao' | 'wifi' | 'wifi-off' | 'prato' | 'caixa' | 'voltar' | 'avancar' | 'info' | 'busca'
  | 'relogio' | 'check-circulo' | 'check' | 'alerta' | 'pessoas' | 'local' | 'registrar'
  | 'nuvem-relogio' | 'pessoa' | 'celular' | 'olho' | 'olho-fechado';

/**
 * Ícones do protótipo como SVG fixo (sem innerHTML). Sempre decorativos: o sentido vem do texto ao lado.
 * A cor vem de `currentColor`, então basta definir `color` no elemento.
 */
@Component({
  selector: 'app-icone',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', style: 'display:inline-flex;flex-shrink:0' },
  template: `
    <svg [attr.width]="tamanho()" [attr.height]="tamanho()" viewBox="0 0 24 24" fill="none"
         stroke="currentColor" [attr.stroke-width]="espessura()" stroke-linecap="round" stroke-linejoin="round">
      @switch (nome()) {
        @case ('coracao') { <path d="M12 20s-7-4.4-7-9.5A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.5C19 15.6 12 20 12 20z"/> }
        @case ('wifi') { <path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/> }
        @case ('wifi-off') { <path d="M2 9a15 15 0 0 1 5-3.2M22 9a15 15 0 0 0-8-3.9M5 12.5a10 10 0 0 1 3.5-2.2M19 12.5a10 10 0 0 0-2-1.4M8.5 16a5 5 0 0 1 7 0M3 3l18 18"/> }
        @case ('prato') { <path d="M3 14h18a9 9 0 0 1-18 0z"/><path d="M8 10c0-2 2-2 2-4M12 10c0-2 2-2 2-4"/><path d="M2 20h20"/> }
        @case ('caixa') { <path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/> }
        @case ('voltar') { <path d="M15 18l-6-6 6-6"/> }
        @case ('avancar') { <path d="M5 12h14M13 6l6 6-6 6"/> }
        @case ('info') { <circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7.5v.5"/> }
        @case ('busca') { <circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/> }
        @case ('relogio') { <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/> }
        @case ('check-circulo') { <circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/> }
        @case ('check') { <path d="M5 12.5l4.5 4.5L19 7.5"/> }
        @case ('alerta') { <path d="M12 3 2 21h20L12 3z" fill="#E87A3E"/><path d="M12 10v5M12 18v.4"/> }
        @case ('pessoas') { <circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5a5 5 0 0 1 5.5 5.5"/> }
        @case ('local') { <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/> }
        @case ('registrar') { <path d="M3 14h18a9 9 0 0 1-18 0z"/><path d="M12 3v7M9 7l3 3 3-3"/> }
        @case ('nuvem-relogio') { <path d="M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8"/><circle cx="12" cy="17" r="4" fill="#E8EDF3"/><path d="M12 15v2l1.4 1"/> }
        @case ('pessoa') { <circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/> }
        @case ('celular') { <rect x="7" y="3" width="10" height="18" rx="2"/><path d="M3 9v6M21 9v6"/> }
        @case ('olho') { <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/> }
        @case ('olho-fechado') { <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><path d="M3 3l18 18"/> }
      }
    </svg>
  `,
})
export class IconeComponent {
  readonly nome = input.required<NomeIcone>();
  readonly tamanho = input(24);
  readonly espessura = input(2.2);
}
