import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { FilaPendentesService } from '../../core/fila-pendentes.service';
import { dataCurta, horaCurta } from '../../core/formatadores';
import { ResultadoService } from '../../core/resultado.service';
import { CabecalhoComponent } from '../../shared/cabecalho';
import { IconeComponent } from '../../shared/icone';

@Component({
  selector: 'app-resultado',
  imports: [RouterLink, CabecalhoComponent, IconeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resultado.html',
  styleUrl: './resultado.css',
})
export class ResultadoPage implements OnInit {
  private readonly router = inject(Router);
  private readonly fila = inject(FilaPendentesService);

  protected readonly resultado = inject(ResultadoService).atual;
  protected readonly pendentes = this.fila.itens;
  protected readonly subtitulo = `${dataCurta()} · Sede da ONG`;
  protected readonly telefone = environment.telefoneCoordenacao;
  protected readonly orientacao = signal(false);

  protected readonly horaDe = (iso: string) => horaCurta(iso);

  ngOnInit(): void {
    // Sem resultado (ex.: a página foi recarregada), não há o que mostrar: volta para a lista.
    if (!this.resultado()) void this.router.navigate(['/distribuicao'], { replaceUrl: true });
  }

  protected chamarCoordenacao(): void {
    // Sem telefone configurado, orienta a procurar a coordenação no local.
    this.orientacao.set(true);
  }
}
