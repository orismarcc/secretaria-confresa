import { describe, it, expect } from 'vitest';
import { melhorLeitura } from './gpsViagem';
import { caminhoFoto, erroDefinitivo } from './viagemFila';

describe('GPS da viagem', () => {
  it('escolhe a leitura mais precisa e aceita fora de Confresa', () => {
    const r = melhorLeitura([
      { latitude: -15.6, longitude: -56.1, precisaoM: 120 },
      { latitude: -15.61, longitude: -56.11, precisaoM: 35 },
      { latitude: 0, longitude: 0, precisaoM: 5 },
    ], 300);
    expect(r).toEqual({ latitude: -15.61, longitude: -56.11, precisaoM: 35 });
  });
  it('recusa quando todas são ruins ou sem precisão', () => {
    expect(melhorLeitura([{ latitude: -10, longitude: -51, precisaoM: 2000 }], 300)).toBeNull();
    expect(melhorLeitura([{ latitude: -10, longitude: -51, precisaoM: null }], 300)).toBeNull();
    expect(melhorLeitura([], 300)).toBeNull();
  });
});

describe('fila do condutor', () => {
  it('foto vai na pasta da viagem', () => {
    expect(caminhoFoto({ viagemId: 'v1', id: 'e1' })).toBe('v1/e1.jpg');
  });
  it('separa erro de regra (não tenta de novo) de erro de rede', () => {
    expect(erroDefinitivo({ code: '23514', message: 'x' })).toBe(true);
    expect(erroDefinitivo({ message: 'Você não é o condutor desta viagem.' })).toBe(true);
    expect(erroDefinitivo({ message: 'Failed to fetch' })).toBe(false);
    expect(erroDefinitivo(null)).toBe(false);
  });
});
