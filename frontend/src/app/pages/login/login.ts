import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoComponent } from '../../shared/cabecalho';
import { IconeComponent } from '../../shared/icone';

export const ERRO_LOGIN = 'E-mail ou senha inválidos.';

@Component({
  selector: 'app-login',
  imports: [FormsModule, CabecalhoComponent, IconeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class LoginPage {
  private readonly api = inject(ApiService);
  private readonly sessao = inject(SessaoService);
  private readonly router = inject(Router);

  protected readonly email = signal('');
  protected readonly senha = signal('');
  protected readonly mostrarSenha = signal(false);
  protected readonly enviando = signal(false);
  protected readonly demorando = signal(false);
  protected readonly erro = signal<{ titulo: string; dica: string } | null>(null);

  protected entrar(): void {
    if (this.enviando()) return;
    // P1 (Rodada 1): espaço no fim do e-mail não pode virar erro. Tira as pontas antes de enviar.
    const email = this.email().trim();
    this.email.set(email);

    if (!email || !this.senha()) {
      this.erro.set({
        titulo: 'Preencha o e-mail e a senha.',
        dica: 'Os dois campos são necessários para entrar.',
      });
      return;
    }

    this.erro.set(null);
    this.enviando.set(true);
    // A hospedagem gratuita dorme: avisa a pessoa em vez de parecer travado.
    const aviso = setTimeout(() => this.demorando.set(true), 4000);

    this.api.login(email, this.senha()).subscribe({
      next: (r) => {
        clearTimeout(aviso);
        this.sessao.iniciar(r.token, r.usuario);
        void this.router.navigate(['/home']);
      },
      error: (e: unknown) => {
        clearTimeout(aviso);
        this.enviando.set(false);
        this.demorando.set(false);
        this.erro.set(this.descrever(e));
      },
    });
  }

  private descrever(e: unknown): { titulo: string; dica: string } {
    const status = e instanceof HttpErrorResponse ? e.status : -1;
    if (status === 0) {
      return { titulo: 'Sem conexão com o servidor.', dica: 'Confira a internet do celular e tente de novo.' };
    }
    if (status === 429) {
      return { titulo: 'Muitas tentativas seguidas.', dica: 'Espere um minuto e tente de novo.' };
    }
    if (status >= 500) {
      return { titulo: 'O servidor não respondeu direito.', dica: 'Tente de novo em instantes. Se continuar, avise a coordenação.' };
    }
    return { titulo: ERRO_LOGIN, dica: 'Confira os dados e tente de novo.' };
  }
}
