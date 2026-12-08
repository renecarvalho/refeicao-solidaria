import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { ConexaoService } from '../../core/conexao.service';
import { FilaPendentesService } from '../../core/fila-pendentes.service';
import { Distribuicao } from '../../core/modelos';
import { ResultadoService } from '../../core/resultado.service';
import { SessaoService } from '../../core/sessao.service';
import { DistribuicaoPage } from './distribuicao';

const API = environment.apiUrl;

const DADOS: Distribuicao = {
  data: '2027-03-13',
  faltam_receber: [
    { id: 1, nome_responsavel: 'Antônia Lima', bairro: 'jardim_progresso', bairro_nome: 'Jardim Progresso', num_moradores: 5 },
    { id: 2, nome_responsavel: 'Maria da Silva', bairro: 'jardim_aeroporto', bairro_nome: 'Jardim Aeroporto', num_moradores: 1 },
  ],
  ja_receberam: [
    {
      id: 3, nome_responsavel: 'Carla Mendes', bairro: 'jardim_aeroporto', bairro_nome: 'Jardim Aeroporto',
      num_moradores: 2, hora: '12h10', registrado_por_nome: 'Carlos', origem_registro: 'online',
    },
  ],
  contadores: { total: 3, ja_receberam: 1, faltam_receber: 2 },
};

describe('DistribuicaoPage', () => {
  let fixture: ComponentFixture<DistribuicaoPage>;
  let el: HTMLElement;
  let backend: HttpTestingController;
  let router: Router;
  let resultado: ResultadoService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [DistribuicaoPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    backend = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    resultado = TestBed.inject(ResultadoService);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    TestBed.inject(SessaoService).iniciar('tok', { id: 1, first_name: 'Ana', email: 'ana@exemplo.org', perfil: 'voluntario' });
    fixture = TestBed.createComponent(DistribuicaoPage);
    el = fixture.nativeElement;
    fixture.detectChanges();
    backend.expectOne(`${API}/distribuicao/`).flush(DADOS);
    fixture.detectChanges();
  });

  afterEach(() => vi.restoreAllMocks());

  const nomes = () => Array.from(el.querySelectorAll('.cartao h2')).map((h) => h.textContent?.trim());
  const botao = (nome: string) => el.querySelector<HTMLButtonElement>(`button[aria-label="Registrar entrega para ${nome}"]`)!;

  async function digitar(valor: string) {
    const campo = el.querySelector<HTMLInputElement>('#busca')!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('usa os rótulos e a instrução do protótipo', () => {
    expect(el.textContent).toContain('Distribuição do dia');
    expect(el.textContent).toContain('Busque o nome e toque em Registrar entrega.');
    expect(el.querySelector('label[for="busca"]')?.textContent).toContain('Buscar família pelo nome');
    expect(el.querySelector('#aba-faltam')?.textContent).toContain('Faltam receber');
    expect(el.querySelector('#aba-receberam')?.textContent).toContain('Já receberam');
  });

  it('mostra contadores e as famílias que faltam, com bairro e moradores', () => {
    const contadores = el.querySelector('.contadores')!;
    expect(contadores.textContent).toContain('2');
    expect(contadores.textContent).toContain('Faltam receber');
    expect(contadores.getAttribute('aria-live')).toBe('polite');
    expect(nomes()).toEqual(['Antônia Lima', 'Maria da Silva']);
    expect(el.textContent).toContain('Jardim Progresso');
    expect(el.textContent).toContain('5 moradores');
    expect(el.textContent).toContain('1 morador');
    expect(el.textContent).not.toContain('1 moradores');
  });

  it('a aba "Já receberam" mostra ícone e texto "Recebeu às 12h10 · por Carlos", sem botão', () => {
    el.querySelector<HTMLButtonElement>('#aba-receberam')!.click();
    fixture.detectChanges();
    expect(nomes()).toEqual(['Carla Mendes']);
    expect(el.querySelector('.selo-recebido')?.textContent).toContain('Recebeu às 12h10 · por Carlos');
    expect(el.querySelector('.selo-recebido app-icone')).not.toBeNull();
    expect(el.querySelector('.registrar')).toBeNull();
    expect(el.querySelector('#aba-receberam')?.getAttribute('aria-selected')).toBe('true');
  });

  it('busca ignorando acento e maiúsculas', async () => {
    await digitar('ANTONIA');
    expect(nomes()).toEqual(['Antônia Lima']);
    await digitar('  silva ');
    expect(nomes()).toEqual(['Maria da Silva']);
  });

  it('busca sem resultado diz isso com palavras', async () => {
    await digitar('zzz');
    expect(el.querySelector('.vazio')?.textContent).toContain('Nenhuma família encontrada com esse nome.');
  });

  it('o botão é grande e tem nome acessível com a família', () => {
    const b = botao('Antônia Lima');
    expect(b.textContent).toContain('Registrar entrega');
    expect(b.getAttribute('aria-label')).toBe('Registrar entrega para Antônia Lima');
  });

  describe('registrar entrega', () => {
    const resposta = { id: 9, familia: 1, familia_nome: 'Antônia Lima', data_entrega: '2027-03-13',
      hora_registro: '2027-03-13T15:32:00Z', registrado_por_nome: 'Ana', origem_registro: 'online' };

    it('sucesso: envia só a família, vibra e abre o resultado com os contadores atualizados', () => {
      const vibrar = vi.fn();
      Object.defineProperty(navigator, 'vibrate', { value: vibrar, configurable: true });
      botao('Antônia Lima').click();
      const req = backend.expectOne(`${API}/entregas/`);
      expect(req.request.body).toEqual({ familia: 1 });
      req.flush(resposta, { status: 201, statusText: 'Created' });
      expect(vibrar).toHaveBeenCalledWith(120);
      expect(resultado.atual()).toEqual({
        tipo: 'sucesso', familia: 'Antônia Lima', hora: '12h32', por: 'Ana', moradores: 5, faltam: 1, receberam: 2,
      });
      expect(router.navigate).toHaveBeenCalledWith(['/entregas/resultado']);
    });

    it('um toque por vez: segundo toque durante o envio não manda outra entrega', () => {
      botao('Antônia Lima').click();
      fixture.detectChanges();
      expect(botao('Antônia Lima').disabled).toBe(true);
      expect(botao('Maria da Silva').disabled).toBe(true);
      botao('Antônia Lima').click();
      expect(backend.match(`${API}/entregas/`).length).toBe(1);
    });

    it('409: abre o alerta de duplicidade com quem e quando, e vibra duas vezes', () => {
      const vibrar = vi.fn();
      Object.defineProperty(navigator, 'vibrate', { value: vibrar, configurable: true });
      botao('Maria da Silva').click();
      backend.expectOne(`${API}/entregas/`).flush(
        { codigo: 'duplicidade', mensagem: 'x', entrega: { id: 4, hora_registro: '2027-03-13T15:10:00Z', registrado_por_nome: 'Carlos' } },
        { status: 409, statusText: 'Conflict' },
      );
      expect(vibrar).toHaveBeenCalledWith([120, 80, 120]);
      expect(resultado.atual()).toEqual({ tipo: 'duplicidade', familia: 'Maria da Silva', hora: '12h10', por: 'Carlos' });
      expect(router.navigate).toHaveBeenCalledWith(['/entregas/resultado']);
    });

    it('sem internet: não chama a API, guarda no aparelho e mostra Pendente', () => {
      TestBed.inject(ConexaoService).marcarOffline();
      botao('Antônia Lima').click();
      backend.expectNone(`${API}/entregas/`);
      expect(TestBed.inject(FilaPendentesService).itens().map((p) => p.nome)).toEqual(['Antônia Lima']);
      expect(resultado.atual()).toEqual({ tipo: 'pendente', familia: 'Antônia Lima' });
      expect(router.navigate).toHaveBeenCalledWith(['/entregas/resultado']);
    });

    it('rede cai no meio do envio (status 0): guarda no aparelho', () => {
      botao('Antônia Lima').click();
      backend.expectOne(`${API}/entregas/`).error(new ProgressEvent('error'));
      expect(TestBed.inject(FilaPendentesService).itens().length).toBe(1);
      expect(resultado.atual()?.tipo).toBe('pendente');
    });

    it('servidor fora do ar ou dormindo (503): também guarda no aparelho', () => {
      botao('Antônia Lima').click();
      backend.expectOne(`${API}/entregas/`).flush({}, { status: 503, statusText: 'Service Unavailable' });
      expect(TestBed.inject(FilaPendentesService).itens().length).toBe(1);
      expect(resultado.atual()?.tipo).toBe('pendente');
    });

    it('família já pendente mostra "Pendente" e não oferece o botão de novo', () => {
      TestBed.inject(ConexaoService).marcarOffline();
      botao('Antônia Lima').click();
      fixture.detectChanges();
      expect(botao('Antônia Lima')).toBeNull();
      expect(el.querySelector('.selo-pendente')?.textContent).toContain('Pendente');
      expect(el.querySelector('.pendentes-faixa')?.textContent).toContain('1 entrega aguardando envio');
    });

    it('recusa do servidor (400, ex.: família inativa) mostra a mensagem e não abre resultado', () => {
      botao('Antônia Lima').click();
      backend.expectOne(`${API}/entregas/`).flush(
        { familia: ['Esta família está inativa. Fale com a coordenação antes de registrar.'] },
        { status: 400, statusText: 'Bad Request' },
      );
      fixture.detectChanges();
      expect(el.querySelector('[role="alert"]')?.textContent).toContain('Esta família está inativa.');
      expect(router.navigate).not.toHaveBeenCalled();
      expect(botao('Antônia Lima').disabled).toBe(false);
    });
  });

  it('avisos de sincronização aparecem como alerta e podem ser dispensados', () => {
    const fila = TestBed.inject(FilaPendentesService);
    fila.avisos.set([{ id: 1, texto: 'A entrega de Antônia Lima feita sem internet não foi enviada.' }]);
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('não foi enviada');
    el.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')).toBeNull();
  });

  it('se a lista não carrega no começo, oferece tentar de novo', async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [DistribuicaoPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const novoBackend = TestBed.inject(HttpTestingController);
    const f = TestBed.createComponent(DistribuicaoPage);
    f.detectChanges();
    novoBackend.expectOne(`${API}/distribuicao/`).error(new ProgressEvent('error'));
    f.detectChanges();
    const texto = (f.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent ?? '';
    expect(texto).toContain('Não foi possível carregar a lista');
    (f.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    novoBackend.expectOne(`${API}/distribuicao/`).flush(DADOS);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelectorAll('.cartao').length).toBe(2);
  });
});
