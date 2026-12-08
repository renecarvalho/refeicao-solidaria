import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import axe from 'axe-core';
import { environment } from '../environments/environment';
import { FilaPendentesService } from './core/fila-pendentes.service';
import { Resultado, ResultadoService } from './core/resultado.service';
import { SessaoService } from './core/sessao.service';
import { DistribuicaoPage } from './pages/distribuicao/distribuicao';
import { HomePage } from './pages/home/home';
import { LoginPage } from './pages/login/login';
import { ResultadoPage } from './pages/resultado/resultado';

/**
 * RNF04: zero falhas no axe em todas as telas e estados do protótipo.
 * O jsdom não calcula cores, então o contraste (regra "color-contrast") é conferido à parte,
 * pelas combinações do protótipo (10,4:1 texto/creme; 4,9:1 branco/verde).
 */
const REGRAS = { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } };

const DISTRIBUICAO = {
  data: '2027-03-13',
  faltam_receber: [{ id: 1, nome_responsavel: 'Antônia Lima', bairro: 'x', bairro_nome: 'Jardim Progresso', num_moradores: 5 }],
  ja_receberam: [{ id: 3, nome_responsavel: 'Carla Mendes', bairro: 'x', bairro_nome: 'Jardim Aeroporto', num_moradores: 2, hora: '12h10', registrado_por_nome: 'Carlos' }],
  contadores: { total: 2, ja_receberam: 1, faltam_receber: 1 },
};

async function verificar(fixture: ComponentFixture<unknown>, nome: string) {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  document.body.appendChild(fixture.nativeElement);
  try {
    const { violations } = await axe.run(fixture.nativeElement as HTMLElement, REGRAS);
    const resumo = violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html.slice(0, 80)).join(' | ')}`);
    expect(resumo, `${nome}: falhas de acessibilidade`).toEqual([]);
  } finally {
    fixture.nativeElement.remove();
  }
}

describe('acessibilidade (axe)', () => {
  let backend: HttpTestingController;

  async function montar<T>(pagina: Type<T>) {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [pagina],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    backend = TestBed.inject(HttpTestingController);
    TestBed.inject(SessaoService).iniciar('t', { id: 1, first_name: 'Ana', email: 'a@exemplo.org', perfil: 'voluntario' });
    return TestBed.createComponent(pagina);
  }

  it('Login', async () => {
    await verificar(await montar(LoginPage), 'Login');
  });

  it('Menu (voluntária)', async () => {
    const f = await montar(HomePage);
    f.detectChanges();
    backend.expectOne(`${environment.apiUrl}/distribuicao/`).flush(DISTRIBUICAO);
    await verificar(f, 'Menu');
  });

  it('Distribuição do dia (aba Faltam receber, aba Já receberam e com pendente)', async () => {
    const f = await montar(DistribuicaoPage);
    f.detectChanges();
    backend.expectOne(`${environment.apiUrl}/distribuicao/`).flush(DISTRIBUICAO);
    await verificar(f, 'Distribuição: Faltam receber');
    (f.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('#aba-receberam')!.click();
    await verificar(f, 'Distribuição: Já receberam');
    (f.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('#aba-faltam')!.click();
    TestBed.inject(FilaPendentesService).adicionar(1, 'Antônia Lima', 5);
    TestBed.inject(FilaPendentesService).avisos.set([{ id: 1, texto: 'Aviso de teste.' }]);
    await verificar(f, 'Distribuição: com pendente e aviso');
  });

  const ESTADOS: [string, Resultado][] = [
    ['Sucesso', { tipo: 'sucesso', familia: 'Maria da Silva', hora: '12h32', por: 'Ana', moradores: 4, faltam: 57, receberam: 23 }],
    ['Duplicidade', { tipo: 'duplicidade', familia: 'Carla Mendes', hora: '12h10', por: 'Carlos' }],
    ['Pendente', { tipo: 'pendente', familia: 'Antônia Lima' }],
  ];
  for (const [nome, resultado] of ESTADOS) {
    it(`Resultado: ${nome}`, async () => {
      const f = await montar(ResultadoPage);
      TestBed.inject(ResultadoService).mostrar(resultado);
      TestBed.inject(FilaPendentesService).adicionar(7, 'Antônia Lima', 5);
      await verificar(f, `Resultado ${nome}`);
    });
  }
});
