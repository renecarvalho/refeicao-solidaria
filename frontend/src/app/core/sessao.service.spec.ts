import { TestBed } from '@angular/core/testing';
import { Usuario } from './modelos';
import { SessaoService } from './sessao.service';

const ANA: Usuario = { id: 1, first_name: 'Ana', email: 'ana@exemplo.org', perfil: 'voluntario' };

function criar(): SessaoService {
  TestBed.resetTestingModule();
  return TestBed.inject(SessaoService);
}

describe('SessaoService', () => {
  beforeEach(() => localStorage.clear());

  it('começa sem login', () => {
    const s = criar();
    expect(s.logado()).toBe(false);
    expect(s.usuario()).toBeNull();
    expect(s.token()).toBeNull();
  });

  it('iniciar guarda token e usuário e sobrevive a um recarregamento', () => {
    criar().iniciar('abc', ANA);
    const depois = criar();
    expect(depois.logado()).toBe(true);
    expect(depois.token()).toBe('abc');
    expect(depois.usuario()?.first_name).toBe('Ana');
    expect(depois.ehCoordenacao()).toBe(false);
  });

  it('encerrar apaga tudo', () => {
    const s = criar();
    s.iniciar('abc', ANA);
    s.encerrar();
    expect(s.logado()).toBe(false);
    expect(localStorage.getItem('rs.sessao')).toBeNull();
  });

  it('ignora sessão guardada que já passou de 12 horas', () => {
    localStorage.setItem('rs.sessao', JSON.stringify({ token: 'velho', usuario: ANA, expiraEm: Date.now() - 1000 }));
    const s = criar();
    expect(s.logado()).toBe(false);
    expect(localStorage.getItem('rs.sessao')).toBeNull();
  });

  it('ignora dado corrompido', () => {
    localStorage.setItem('rs.sessao', '{nao e json');
    expect(criar().logado()).toBe(false);
  });

  it('reconhece a coordenação', () => {
    const s = criar();
    s.iniciar('t', { ...ANA, perfil: 'coordenacao' });
    expect(s.ehCoordenacao()).toBe(true);
  });
});
