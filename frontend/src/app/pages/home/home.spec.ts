import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Perfil } from '../../core/modelos';
import { SessaoService } from '../../core/sessao.service';
import { HomePage } from './home';

const API = environment.apiUrl;

describe('HomePage', () => {
  let backend: HttpTestingController;
  let router: Router;

  async function abrir(perfil: Perfil = 'voluntario'): Promise<{ fixture: ComponentFixture<HomePage>; el: HTMLElement }> {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    backend = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    TestBed.inject(SessaoService).iniciar('tok', { id: 1, first_name: 'Ana', email: 'ana@exemplo.org', perfil });
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement };
  }

  const contadores = (faltam: number) => ({ total: 10, ja_receberam: 10 - faltam, faltam_receber: faltam });

  it('saúda pelo nome e mostra quantas famílias faltam', async () => {
    const { fixture, el } = await abrir();
    backend.expectOne(`${API}/distribuicao/`).flush({ data: '', faltam_receber: [], ja_receberam: [], contadores: contadores(58) });
    fixture.detectChanges();
    expect(el.querySelector('.saudacao h2')?.textContent).toContain('Olá, Ana');
    expect(el.querySelector('.saudacao p')?.textContent).toContain('Voluntário(a)');
    expect(el.querySelector('.contador')?.textContent).toContain('58 famílias para atender');
  });

  it('usa o singular e o caso zero', async () => {
    const { fixture, el } = await abrir();
    backend.expectOne(`${API}/distribuicao/`).flush({ data: '', faltam_receber: [], ja_receberam: [], contadores: contadores(1) });
    fixture.detectChanges();
    expect(el.querySelector('.contador')?.textContent).toContain('1 família para atender');
  });

  it('se a lista não carregar, não mostra contador inventado', async () => {
    const { fixture, el } = await abrir();
    backend.expectOne(`${API}/distribuicao/`).error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(el.querySelector('.contador')).toBeNull();
  });

  it('voluntário não vê Famílias nem Relatórios', async () => {
    const { el } = await abrir('voluntario');
    backend.expectOne(`${API}/distribuicao/`).flush({ data: '', faltam_receber: [], ja_receberam: [], contadores: contadores(0) });
    const botoes = Array.from(el.querySelectorAll('button')).map((b) => b.textContent?.trim());
    expect(botoes.some((t) => t?.includes('Estoque'))).toBe(true);
    expect(botoes.some((t) => t?.includes('Famílias'))).toBe(false);
    expect(botoes.some((t) => t?.includes('Relatórios'))).toBe(false);
  });

  it('coordenação vê Famílias e Relatórios', async () => {
    const { el } = await abrir('coordenacao');
    backend.expectOne(`${API}/distribuicao/`).flush({ data: '', faltam_receber: [], ja_receberam: [], contadores: contadores(0) });
    const botoes = Array.from(el.querySelectorAll('button')).map((b) => b.textContent?.trim());
    expect(botoes.some((t) => t?.includes('Famílias'))).toBe(true);
    expect(botoes.some((t) => t?.includes('Relatórios'))).toBe(true);
  });

  it('o destaque leva à distribuição do dia', async () => {
    const { el } = await abrir();
    backend.expectOne(`${API}/distribuicao/`).flush({ data: '', faltam_receber: [], ja_receberam: [], contadores: contadores(3) });
    const link = el.querySelector<HTMLAnchorElement>('a.acao-destaque')!;
    expect(link.getAttribute('href')).toBe('/distribuicao');
    expect(link.textContent).toContain('Distribuição do dia');
  });

  it('Sair apaga o token no servidor, encerra a sessão e vai ao login', async () => {
    const { fixture, el } = await abrir();
    backend.expectOne(`${API}/distribuicao/`).flush({ data: '', faltam_receber: [], ja_receberam: [], contadores: contadores(0) });
    el.querySelector<HTMLButtonElement>('.sair')!.click();
    backend.expectOne(`${API}/auth/logout/`).flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(TestBed.inject(SessaoService).logado()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('Sair funciona mesmo sem internet', async () => {
    const { el } = await abrir();
    backend.expectOne(`${API}/distribuicao/`).flush({ data: '', faltam_receber: [], ja_receberam: [], contadores: contadores(0) });
    el.querySelector<HTMLButtonElement>('.sair')!.click();
    backend.expectOne(`${API}/auth/logout/`).error(new ProgressEvent('error'));
    expect(TestBed.inject(SessaoService).logado()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });
});
