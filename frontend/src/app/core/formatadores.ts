// O servidor e a ONG trabalham no horário de Brasília; mostramos igual em qualquer aparelho.
const FUSO = 'America/Sao_Paulo';

/** '2027-03-13T15:32:10Z' -> '12h32' */
export function horaCurta(iso: string | Date): string {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: FUSO,
  }).formatToParts(typeof iso === 'string' ? new Date(iso) : iso);
  const h = partes.find((p) => p.type === 'hour')?.value ?? '--';
  const m = partes.find((p) => p.type === 'minute')?.value ?? '--';
  return `${h}h${m}`;
}

/** Date -> '13/03' */
export function dataCurta(data: Date = new Date()): string {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: FUSO }).format(data);
}

/** Date -> 'Sábado, 13/03/2027' */
export function dataCompleta(data: Date = new Date()): string {
  const dia = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: FUSO }).format(data);
  const resto = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', timeZone: FUSO,
  }).format(data);
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)}, ${resto}`;
}

/** 'José PEREIRA ' -> 'jose pereira' (busca sem acento nem maiúsculas) */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
}

export function nomeDoPerfil(perfil: string): string {
  return perfil === 'coordenacao' ? 'Coordenação' : 'Voluntário(a)';
}
