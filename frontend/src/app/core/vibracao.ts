/** Vibração curta no sucesso e dupla no alerta (RNF04). Silenciosa onde o aparelho não vibra. */
export function vibrar(padrao: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(padrao);
  }
}

export const VIBRACAO_SUCESSO = 120;
export const VIBRACAO_ALERTA = [120, 80, 120];
