// Validação do km digitado pelo escritório nas fotos do odômetro (função pura).
import { numeroOuNulo } from './frotaTecnico';

export const kmTxt = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 0 });

/** Validação pura (exportada para teste). */
export function validarKm(inicio: string, fim: string): { erro: string | null; aviso: string | null; distancia: number | null } {
  const tI = inicio.trim(), tF = fim.trim();
  const i = numeroOuNulo(tI), f = numeroOuNulo(tF);
  if ((tI && i == null) || (tF && f == null)) return { erro: 'Use só números (ex.: 125.430).', aviso: null, distancia: null };
  if (i != null && f != null) {
    if (f < i) return { erro: 'O km final não pode ser menor que o km da partida.', aviso: null, distancia: null };
    const d = f - i;
    return { erro: null, aviso: d > 1500 ? `Distância de ${kmTxt(d)} km — confira se digitou certo.` : null, distancia: d };
  }
  return { erro: null, aviso: null, distancia: null };
}

