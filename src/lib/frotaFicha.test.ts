import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { docsPorItem, piorStatus, contarPendencias, resumoCustos, montarLinhaDoTempo } from './frotaFicha';

describe('frotaFicha', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-06-15T10:00:00')); });
  afterEach(() => { vi.useRealTimers(); });

  it('docsPorItem fica com a validade mais recente de cada tipo', () => {
    const r = docsPorItem([
      { machinery_id: 'a', doc_type: 'SEGURO', validade: '2025-01-01' },
      { machinery_id: 'a', doc_type: 'SEGURO', validade: '2027-01-01' },
      { machinery_id: 'a', doc_type: 'LICENCIAMENTO', validade: null },
      { machinery_id: 'b', doc_type: 'REVISAO', validade: '2026-07-01T00:00:00' },
    ]);
    expect(r).toEqual({ a: { SEGURO: '2027-01-01' }, b: { REVISAO: '2026-07-01' } });
  });

  it('piorStatus escolhe vencido > próximo > ok e ignora vazios', () => {
    expect(piorStatus([])).toBeNull();
    expect(piorStatus([null, '2027-01-01'])).toBe('ok');
    expect(piorStatus(['2027-01-01', '2026-06-20'])).toBe('proximo');
    expect(piorStatus(['2026-06-20', '2026-01-01', '2027-01-01'])).toBe('vencido');
  });

  it('contarPendencias soma documentos e término de vínculo', () => {
    const docs = { SEGURO: '2026-01-01', LICENCIAMENTO: '2026-06-30', REVISAO: '2027-01-01' };
    expect(contarPendencias({ id: 'a' }, docs)).toBe(2);
    expect(contarPendencias({ id: 'a', vinculo: 'cedido', vinculo_fim: '2026-06-01' }, undefined)).toBe(1);
    // Próprio não conta término, mesmo com data antiga gravada.
    expect(contarPendencias({ id: 'a', vinculo: 'proprio', vinculo_fim: '2020-01-01' }, {})).toBe(0);
  });

  it('resumoCustos soma combustível com preço, manutenção e multas não canceladas', () => {
    const r = resumoCustos({
      abastecimentos: [
        { liters: '40', price_per_liter: '6.5' },
        { liters: 10, price_per_liter: null },
      ],
      manutencoes: [{ cost: 1200 }, { cost: null }],
      multas: [{ valor: 195.23, status: 'paga' }, { valor: 500, status: 'cancelada' }],
    });
    expect(r).toEqual({ litros: 50, combustivel: 260, abastecimentosSemPreco: 1, manutencao: 1200, multas: 195.23, total: 1655.23 });
  });

  it('montarLinhaDoTempo ordena do mais recente e ignora sem data', () => {
    const r = montarLinhaDoTempo([
      [{ id: '1', tipo: 'abastecimento', data: '2026-01-02', titulo: 'a' }],
      [{ id: '2', tipo: 'multa', data: '2026-03-01', titulo: 'b' }, { id: '3', tipo: 'viagem', data: '', titulo: 'c' }],
    ]);
    expect(r.map((e) => e.id)).toEqual(['2', '1']);
  });
});
