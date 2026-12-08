/**
 * RNF04: contraste de texto >= 4,5:1 e de componentes (bordas, foco, ícones) >= 3:1.
 * A paleta é a do CLAUDE.md (seção 8) e do protótipo em docs/prototipo/, a mesma de src/styles.css.
 * Se alguém trocar uma cor, atualize aqui junto: o teste mostra se a nova combinação ainda passa.
 */
const c: Record<string, string> = {
  verde: '#4A7C59',
  laranja: '#E87A3E',
  creme: '#F7F3EB',
  navy: '#243B53',
  foco: '#1A5FB4',
  branco: '#FFFFFF',
  'verde-claro': '#EEF4EF',
  'laranja-claro': '#FDF0E7',
  'laranja-escuro': '#B5541C',
  'navy-claro': '#E8EDF3',
};

function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4),
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function razao(a: string, b: string): number {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
}

describe('contraste das cores (WCAG 2.2 AA)', () => {
  const TEXTO: [string, string, string][] = [
    ['texto azul-marinho sobre creme (fundo da tela)', 'navy', 'creme'],
    ['texto azul-marinho sobre branco (cartões e campos)', 'navy', 'branco'],
    ['texto azul-marinho sobre verde-claro (família que recebeu)', 'navy', 'verde-claro'],
    ['texto azul-marinho sobre laranja-claro (alerta)', 'navy', 'laranja-claro'],
    ['texto azul-marinho sobre azul-claro (pendente)', 'navy', 'navy-claro'],
    ['texto branco sobre verde (botões principais)', 'branco', 'verde'],
    ['texto branco sobre azul-marinho (cabeçalho e aba ativa)', 'branco', 'navy'],
  ];
  for (const [nome, frente, fundo] of TEXTO) {
    it(`${nome} >= 4,5:1`, () => {
      expect(razao(c[frente], c[fundo])).toBeGreaterThanOrEqual(4.5);
    });
  }

  const COMPONENTES: [string, string, string][] = [
    ['foco azul sobre creme', 'foco', 'creme'],
    ['foco azul sobre branco', 'foco', 'branco'],
    ['borda azul-marinho dos campos sobre branco', 'navy', 'branco'],
    ['borda do erro (laranja-escuro) sobre branco', 'laranja-escuro', 'branco'],
    ['borda verde dos botões e do sucesso sobre creme', 'verde', 'creme'],
  ];
  for (const [nome, frente, fundo] of COMPONENTES) {
    it(`${nome} >= 3:1`, () => {
      expect(razao(c[frente], c[fundo])).toBeGreaterThanOrEqual(3);
    });
  }

  it('EXCEÇÃO CONHECIDA: o ícone laranja do relógio fica abaixo de 3:1, mas é decorativo', () => {
    // O laranja #E87A3E sobre branco dá ~2,9:1. O ícone nunca está sozinho: vem sempre ao lado do
    // texto "Faltam receber" / "Pendente" e é aria-hidden. A WCAG 1.4.11 só exige 3:1 de gráficos
    // necessários para entender o conteúdo, então isto não reprova. Se a coordenação quiser 3:1
    // mesmo assim, a saída dentro da paleta é usar o laranja-escuro (#B5541C, ~5:1) nesse ícone.
    const r = razao(c['laranja'], c['branco']);
    expect(r).toBeGreaterThan(2.5);
    expect(r).toBeLessThan(3);
    expect(razao(c['laranja-escuro'], c['branco'])).toBeGreaterThanOrEqual(3);
  });

  it('o laranja puro NÃO serve para texto pequeno com fundo branco (por isso só ícones e bordas)', () => {
    expect(razao(c['branco'], c['laranja'])).toBeLessThan(4.5);
  });
});
