import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { ConexaoService } from '../core/conexao.service';
import { IconeComponent } from './icone';

/** "Online" / "Offline" com ícone e palavra, nunca só cor (RNF04). */
@Component({
  selector: 'app-selo-conexao',
  imports: [IconeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: inline-flex; flex-shrink: 0; }
    .selo {
      display: inline-flex; align-items: center; gap: 6px; background: var(--branco); color: var(--navy);
      border: 2px solid var(--verde); border-radius: 999px; padding: 4px 10px; font-size: 14px; font-weight: 600;
    }
    .selo.grande { gap: 8px; padding: 6px 12px; }
    .ponto { width: 10px; height: 10px; border-radius: 50%; background: var(--verde); }
    .selo.off { border-color: var(--laranja-escuro); border-style: dashed; }
    .selo.off .ponto { background: transparent; border: 2px solid var(--laranja-escuro); box-sizing: border-box; }
  `,
  template: `
    <div class="selo" [class.off]="!conexao.online()" [class.grande]="grande()" role="status">
      <span class="ponto" aria-hidden="true"></span>
      <app-icone [nome]="conexao.online() ? 'wifi' : 'wifi-off'" [tamanho]="grande() ? 18 : 16" [espessura]="2.4" />
      {{ conexao.online() ? 'Online' : 'Offline' }}
    </div>
  `,
})
export class SeloConexaoComponent {
  protected readonly conexao = inject(ConexaoService);
  readonly grande = input(false);
}
