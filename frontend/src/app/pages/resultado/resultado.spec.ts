import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { FilaPendentesService } from '../../core/fila-pendentes.service';
import { Resultado, ResultadoService } from '../../core/resultado.service';
import { SessaoService } from '../../core/sessao.service';
import { ResultadoPage } from './resultado';

describe('ResultadoPage', () => {
  let router: Router;

  async function abrir(resultado: Resultado | null): Promise<{ fixture: ComponentFixture<ResultadoPage>; el: HTMLElement }> {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ResultadoPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    TestBed.inject(SessaoService).iniciar('t', { id: 1, first_name: 'Ana', email: 'a@exemplo.org', perfil: 'voluntario' });
    if (resultado) TestBed.inject(ResultadoService).mostrar(resultado);
    const fixture = TestBed.createComponent(ResultadoPage);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement };
  }

  it('Sucesso: etiqueta, visto, família, horário, quem registrou e botão para a próxima', async () => {
    const { el } = await abrir({ tipo: 'sucesso', familia: 'Maria da Silva', hora: '12h32', por: 'Ana', moradores: 4, faltam: 57, receberam: 23 });
    const cartao = el.querySelector('.resultado.sucesso')!;
    expect(cartao.getAttribute('role')).toBe('status');
    expect(cartao.querySelector('.tag')?.textContent).toContain('Sucesso');
    expect(cartao.querySelector('h2')?.textContent).toBe('Entrega registrada');
    expect(cartao.textContent).toContain('Maria da Silva');
    expect(cartao.textContent).toContain('12h32');
    expect(cartao.textContent).toContain('Ana');
    expect(el.querySelector('.contadores')?.textContent).toContain('57');
    expect(el.querySelector('.contadores')?.textContent).toContain('23');
    const proxima = el.querySelector<HTMLAnchorElement>('a.botao-principal')!;
    expect(proxima.textContent).toContain('Próxima família');
    expect(proxima.getAttribute('href')).toBe('/distribuicao');
  });

  it('Duplicidade: é um alerta, diz quem e quando, e que nada foi registrado', async () => {
    const { el } = await abrir({ tipo: 'duplicidade', familia: 'Carla Mendes', hora: '12h10', por: 'Carlos' });
    const cartao = el.querySelector('.resultado.duplicidade')!;
    expect(cartao.getAttribute('role')).toBe('alert');
    expect(cartao.querySelector('.tag')?.textContent).toContain('Atenção');
    expect(cartao.querySelector('h2')?.textContent).toBe('Esta família já recebeu hoje');
    expect(cartao.textContent).toContain('12h10');
    expect(cartao.textContent).toContain('Carlos');
    expect(cartao.textContent).toContain('Nenhuma nova entrega foi registrada.');
    expect(el.querySelector('a.botao-principal')?.textContent).toContain('Voltar à lista');
  });

  it('Chamar coordenação, sem telefone configurado, orienta a procurar a pessoa no local', async () => {
    const { fixture, el } = await abrir({ tipo: 'duplicidade', familia: 'Carla Mendes', hora: '12h10', por: 'Carlos' });
    const chamar = Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.includes('Chamar coordenação'))!;
    expect(chamar.getAttribute('aria-expanded')).toBe('false');
    chamar.click();
    fixture.detectChanges();
    expect(el.textContent).toContain('Procure a pessoa da coordenação');
    expect(chamar.getAttribute('aria-expanded')).toBe('true');
  });

  it('Pendente: borda tracejada, "Salvo no aparelho" e a lista de pendentes', async () => {
    localStorage.clear();
    const { el } = await abrir({ tipo: 'pendente', familia: 'Antônia Lima' });
    TestBed.inject(FilaPendentesService).adicionar(7, 'Antônia Lima', 5);
    TestBed.inject(FilaPendentesService).adicionar(8, 'José Pereira', 3);
    const fixture = TestBed.createComponent(ResultadoPage);
    fixture.detectChanges();
    const tela: HTMLElement = fixture.nativeElement;
    const cartao = tela.querySelector('.resultado.offline')!;
    expect(cartao.getAttribute('role')).toBe('status');
    expect(cartao.querySelector('.tag')?.textContent).toContain('Pendente');
    expect(cartao.querySelector('h2')?.textContent).toBe('Salvo no aparelho');
    expect(cartao.textContent).toContain('Você pode continuar a distribuição.');
    expect(tela.querySelector('.pendentes h3')?.textContent).toContain('2 entregas aguardando envio');
    expect(tela.querySelectorAll('.pendentes li').length).toBe(2);
    expect(el).toBeTruthy();
  });

  it('sem resultado (página recarregada), volta para a lista', async () => {
    await abrir(null);
    expect(router.navigate).toHaveBeenCalledWith(['/distribuicao'], { replaceUrl: true });
  });

  it('o botão de voltar do cabeçalho tem nome acessível', async () => {
    const { el } = await abrir({ tipo: 'pendente', familia: 'X' });
    expect(el.querySelector('a.voltar')?.getAttribute('aria-label')).toBe('Voltar à lista');
  });
});
