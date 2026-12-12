import { describe, it, expect } from 'vitest';
import { validarKm } from './KmOdometroAtendimento';

describe('validarKm', () => {
  it('calcula a distância ("125.430" = 125 mil)', () => {
    expect(validarKm('125.430', '125.512')).toEqual({ erro: null, aviso: null, distancia: 82 });
  });
  it('final menor que a partida é erro', () => {
    expect(validarKm('125.430', '125.000').erro).toMatch(/não pode ser menor/);
  });
  it('texto inválido é erro; campos vazios são aceitos', () => {
    expect(validarKm('abc', '').erro).toMatch(/números/);
    expect(validarKm('', '')).toEqual({ erro: null, aviso: null, distancia: null });
    expect(validarKm('125.430', '').distancia).toBeNull();
  });
  it('avisa distância muito grande', () => {
    expect(validarKm('1.000', '5.000').aviso).toMatch(/confira/);
  });
});
