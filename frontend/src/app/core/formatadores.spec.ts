import { dataCompleta, dataCurta, horaCurta, nomeDoPerfil, normalizar } from './formatadores';

describe('formatadores', () => {
  it('horaCurta mostra o horário de Brasília no formato 12h32', () => {
    expect(horaCurta('2027-03-13T15:32:10Z')).toBe('12h32');
    expect(horaCurta('2027-03-13T03:05:00Z')).toBe('00h05');
  });

  it('dataCurta e dataCompleta usam dia/mês e o dia da semana em português', () => {
    const sabado = new Date('2027-03-13T15:00:00Z');
    expect(dataCurta(sabado)).toBe('13/03');
    expect(dataCompleta(sabado)).toBe('Sábado, 13/03/2027');
  });

  it('normalizar tira acento, maiúsculas e espaços das pontas', () => {
    expect(normalizar('  José PEREIRA ')).toBe('jose pereira');
    expect(normalizar('Conceição')).toBe('conceicao');
  });

  it('nomeDoPerfil', () => {
    expect(nomeDoPerfil('coordenacao')).toBe('Coordenação');
    expect(nomeDoPerfil('voluntario')).toBe('Voluntário(a)');
  });
});
