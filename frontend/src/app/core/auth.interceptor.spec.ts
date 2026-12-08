import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../environments/environment';
import { authInterceptor } from './auth.interceptor';
import { ConexaoService } from './conexao.service';
import { SessaoService } from './sessao.service';

const API = environment.apiUrl;

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let sessao: SessaoService;
  let conexao: ConexaoService;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    sessao = TestBed.inject(SessaoService);
    conexao = TestBed.inject(ConexaoService);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    sessao.iniciar('tok123', { id: 1, first_name: 'Ana', email: 'ana@exemplo.org', perfil: 'voluntario' });
  });

  it('manda o token no cabeçalho Authorization, nunca na URL', () => {
    http.get(`${API}/distribuicao/`).subscribe();
    const req = backend.expectOne(`${API}/distribuicao/`);
    expect(req.request.headers.get('Authorization')).toBe('Token tok123');
    expect(req.request.url).not.toContain('tok123');
    req.flush({});
  });

  it('não manda o token no login', () => {
    http.post(`${API}/auth/login/`, {}).subscribe();
    const req = backend.expectOne(`${API}/auth/login/`);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('não manda o token para outro endereço', () => {
    http.get('https://outro.exemplo.org/x').subscribe();
    const req = backend.expectOne('https://outro.exemplo.org/x');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('401 encerra a sessão e leva ao login', () => {
    http.get(`${API}/distribuicao/`).subscribe({ error: () => undefined });
    backend.expectOne(`${API}/distribuicao/`).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(sessao.logado()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('401 no login (senha errada) não derruba nada nem redireciona', () => {
    http.post(`${API}/auth/login/`, {}).subscribe({ error: () => undefined });
    backend.expectOne(`${API}/auth/login/`).flush({}, { status: 400, statusText: 'Bad Request' });
    expect(sessao.logado()).toBe(true);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('sem resposta (status 0) e gateway fora do ar (502/503/504) marcam Offline', () => {
    for (const status of [0, 502, 503, 504]) {
      conexao.marcarOnline();
      http.get(`${API}/saude/`).subscribe({ error: () => undefined });
      backend.expectOne(`${API}/saude/`).flush({}, { status, statusText: 'x' });
      expect(conexao.online(), `status ${status}`).toBe(false);
    }
  });

  it('uma resposta de sucesso ou de erro do aplicativo marca Online', () => {
    conexao.marcarOffline();
    http.get(`${API}/saude/`).subscribe();
    backend.expectOne(`${API}/saude/`).flush({ status: 'ok' });
    expect(conexao.online()).toBe(true);

    conexao.marcarOffline();
    http.get(`${API}/saude/`).subscribe({ error: () => undefined });
    backend.expectOne(`${API}/saude/`).flush({}, { status: 400, statusText: 'Bad Request' });
    expect(conexao.online()).toBe(true);
  });
});
