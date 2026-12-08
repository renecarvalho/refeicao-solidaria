import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { FilaPendentesService } from './fila-pendentes.service';
import { SessaoService } from './sessao.service';

const URL = `${environment.apiUrl}/entregas/`;

describe('FilaPendentesService', () => {
  let fila: FilaPendentesService;
  let backend: HttpTestingController;

  function entrar(id: number) {
    TestBed.inject(SessaoService).iniciar('t', { id, first_name: 'Ana', email: 'a@exemplo.org', perfil: 'voluntario' });
  }

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    backend = TestBed.inject(HttpTestingController);
    fila = TestBed.inject(FilaPendentesService);
    entrar(1);
  });

  it('adiciona, grava no aparelho e não repete a mesma família', () => {
    fila.adicionar(7, 'Antônia Lima', 5);
    fila.adicionar(7, 'Antônia Lima', 5);
    expect(fila.itens().length).toBe(1);
    expect(JSON.parse(localStorage.getItem('rs.pendentes') ?? '[]').length).toBe(1);
    expect(fila.idsDasFamilias().has(7)).toBe(true);
  });

  it('sem login, não guarda nada', () => {
    TestBed.inject(SessaoService).encerrar();
    expect(fila.adicionar(7, 'X', 1)).toBeNull();
  });

  it('só mostra e envia as pendências de quem está logado', () => {
    fila.adicionar(7, 'Antônia Lima', 5);
    TestBed.inject(SessaoService).encerrar();
    entrar(2);
    expect(fila.itens()).toEqual([]);
  });

  it('envia como offline, com a hora do aparelho, e remove da fila', async () => {
    const item = fila.adicionar(7, 'Antônia Lima', 5)!;
    const envio = fila.sincronizar();
    const req = backend.expectOne(URL);
    expect(req.request.body).toEqual({
      familia: 7, origem_registro: 'offline', registrado_no_aparelho_em: item.aparelhoEm,
    });
    req.flush({ id: 1 });
    await envio;
    expect(fila.itens()).toEqual([]);
    expect(fila.resolvidas()).toBe(1);
    expect(fila.avisos()).toEqual([]);
  });

  it('409 na sincronização vira aviso ao voluntário e sai da fila', async () => {
    fila.adicionar(7, 'Antônia Lima', 5);
    const envio = fila.sincronizar();
    backend.expectOne(URL).flush(
      { codigo: 'duplicidade', mensagem: 'Esta família já recebeu hoje às 12h10, registrado por Carlos.' },
      { status: 409, statusText: 'Conflict' },
    );
    await envio;
    expect(fila.itens()).toEqual([]);
    expect(fila.avisos().length).toBe(1);
    expect(fila.avisos()[0].texto).toContain('Antônia Lima');
    expect(fila.avisos()[0].texto).toContain('registrado por Carlos');
  });

  it('recusa do servidor (400) também vira aviso', async () => {
    fila.adicionar(7, 'Antônia Lima', 5);
    const envio = fila.sincronizar();
    backend.expectOne(URL).flush({ familia: ['inativa'] }, { status: 400, statusText: 'Bad Request' });
    await envio;
    expect(fila.avisos()[0].texto).toContain('não foi aceita');
  });

  it('sem rede ou servidor fora do ar, mantém na fila e para', async () => {
    fila.adicionar(7, 'Antônia Lima', 5);
    fila.adicionar(8, 'Carla Mendes', 2);
    let envio = fila.sincronizar();
    backend.expectOne(URL).flush({}, { status: 503, statusText: 'Service Unavailable' });
    await envio;
    expect(fila.itens().length).toBe(2);
    backend.expectNone(URL);

    envio = fila.sincronizar();
    backend.expectOne(URL).error(new ProgressEvent('error'));
    await envio;
    expect(fila.itens().length).toBe(2);
  });

  it('não roda duas sincronizações ao mesmo tempo', async () => {
    fila.adicionar(7, 'Antônia Lima', 5);
    const a = fila.sincronizar();
    const b = fila.sincronizar();
    backend.expectOne(URL).flush({ id: 1 });
    await Promise.all([a, b]);
    backend.verify();
  });

  it('dispensarAviso remove só o aviso escolhido', async () => {
    fila.adicionar(7, 'A', 1);
    fila.adicionar(8, 'B', 1);
    const envio = fila.sincronizar();
    backend.expectOne(URL).flush({}, { status: 400, statusText: 'x' });
    await Promise.resolve();
    await new Promise((r) => setTimeout(r));
    backend.expectOne(URL).flush({}, { status: 400, statusText: 'x' });
    await envio;
    const [primeiro, segundo] = fila.avisos();
    fila.dispensarAviso(primeiro.id);
    expect(fila.avisos()).toEqual([segundo]);
  });
});
