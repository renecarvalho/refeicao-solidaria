import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { SessaoService } from '../../core/sessao.service';
import { LoginPage } from './login';

const URL = `${environment.apiUrl}/auth/login/`;
const USUARIO = { id: 1, first_name: 'Ana', email: 'ana@exemplo.org', perfil: 'voluntario' };

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let el: HTMLElement;
  let backend: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    backend = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(LoginPage);
    el = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  async function digitar(id: string, valor: string) {
    const campo = el.querySelector<HTMLInputElement>(`#${id}`)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function enviar() {
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('o campo de e-mail não capitaliza nem corrige e tem rótulo ligado (P1)', () => {
    const email = el.querySelector<HTMLInputElement>('#email')!;
    expect(email.getAttribute('autocapitalize')).toBe('none');
    expect(email.getAttribute('autocorrect')).toBe('off');
    expect(email.getAttribute('spellcheck')).toBe('false');
    expect(email.type).toBe('email');
    expect(el.querySelector('label[for="email"]')?.textContent).toContain('E-mail');
    expect(el.querySelector('label[for="senha"]')?.textContent).toContain('Senha');
  });

  it('tira o espaço do e-mail antes de enviar (P1 da Rodada 1)', async () => {
    // Injeta o valor direto no estado: <input type="email"> já apara espaços sozinho, e esse
    // teste precisa provar que o código também apara (vale para colar, preenchimento automático etc.).
    const pagina = fixture.componentInstance as unknown as { email: { set(v: string): void } };
    pagina.email.set('  ana@exemplo.org \t');
    await digitar('senha', 'senha-bem-longa-1');
    await enviar();
    const req = backend.expectOne(URL);
    expect(req.request.body).toEqual({ email: 'ana@exemplo.org', password: 'senha-bem-longa-1' });
    req.flush({ token: 'tok', usuario: USUARIO });
  });

  it('o navegador também apara o e-mail digitado com espaço no fim (type="email")', async () => {
    await digitar('email', 'ana@exemplo.org ');
    await digitar('senha', 'senha-bem-longa-1');
    await enviar();
    const req = backend.expectOne(URL);
    expect(req.request.body.email).toBe('ana@exemplo.org');
    req.flush({ token: 'tok', usuario: USUARIO });
  });

  it('não mexe na senha, que pode ter espaço de propósito', async () => {
    await digitar('email', 'ana@exemplo.org');
    await digitar('senha', ' com espaco ');
    await enviar();
    const req = backend.expectOne(URL);
    expect(req.request.body.password).toBe(' com espaco ');
    req.flush({ token: 'tok', usuario: USUARIO });
  });

  it('login válido guarda a sessão e vai para o menu', async () => {
    await digitar('email', 'ana@exemplo.org');
    await digitar('senha', 'senha-bem-longa-1');
    await enviar();
    backend.expectOne(URL).flush({ token: 'tok', usuario: USUARIO });
    expect(TestBed.inject(SessaoService).token()).toBe('tok');
    expect(router.navigate).toHaveBeenCalledWith(['/home']);
  });

  it('campos vazios não chamam a API e dizem o que fazer', async () => {
    await enviar();
    backend.expectNone(URL);
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Preencha o e-mail e a senha.');
  });

  it('e-mail ou senha errados mostram a mensagem genérica, com ícone e texto', async () => {
    await digitar('email', 'ana@exemplo.org');
    await digitar('senha', 'errada-errada-1');
    await enviar();
    backend.expectOne(URL).flush({ detail: 'E-mail ou senha inválidos.' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    const alerta = el.querySelector('[role="alert"]')!;
    expect(alerta.textContent).toContain('E-mail ou senha inválidos.');
    expect(alerta.querySelector('app-icone')).not.toBeNull();
    expect(TestBed.inject(SessaoService).logado()).toBe(false);
  });

  it('429 pede para esperar um minuto', async () => {
    await digitar('email', 'ana@exemplo.org');
    await digitar('senha', 'x');
    await enviar();
    backend.expectOne(URL).flush({}, { status: 429, statusText: 'Too Many Requests' });
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Espere um minuto');
  });

  it('sem internet diz que não há conexão, sem culpar a senha', async () => {
    await digitar('email', 'ana@exemplo.org');
    await digitar('senha', 'x');
    await enviar();
    backend.expectOne(URL).error(new ProgressEvent('error'));
    fixture.detectChanges();
    const texto = el.querySelector('[role="alert"]')?.textContent ?? '';
    expect(texto).toContain('Sem conexão com o servidor.');
    expect(texto).not.toContain('inválidos');
  });

  it('não envia duas vezes enquanto espera a resposta', async () => {
    await digitar('email', 'ana@exemplo.org');
    await digitar('senha', 'x');
    await enviar();
    await enviar();
    expect(backend.match(URL).length).toBe(1);
  });

  it('mostrar/ocultar senha troca o tipo do campo e o rótulo do botão', async () => {
    const senha = el.querySelector<HTMLInputElement>('#senha')!;
    const botao = el.querySelector<HTMLButtonElement>('.mostrar-senha')!;
    expect(senha.type).toBe('password');
    expect(botao.getAttribute('aria-label')).toBe('Mostrar senha');
    botao.click();
    fixture.detectChanges();
    expect(senha.type).toBe('text');
    expect(botao.getAttribute('aria-label')).toBe('Ocultar senha');
    expect(botao.getAttribute('aria-pressed')).toBe('true');
  });
});
