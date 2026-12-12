import { describe, it, expect } from 'vitest';
import {
  leituraAtual, leiturasPorItem, avisoLeitura, situacaoDo, montarOcupacoes, type Leitura,
} from './frotaSituacao';

const L = (valor: number, origem: Leitura['origem'], data: string | null = null, id = 'm1'): Leitura =>
  ({ machinery_id: id, valor, origem, data });

describe('leituraAtual', () => {
  it('sem cadastro e sem leituras: nada', () => {
    expect(leituraAtual({ kind: 'veiculo' }, [])).toBeNull();
  });
  it('usa o cadastro quando não há leituras lançadas', () => {
    expect(leituraAtual({ kind: 'veiculo', hodometro_atual: 15000 })).toMatchObject({ valor: 15000, origem: 'cadastro', unidade: 'km' });
    expect(leituraAtual({ kind: 'maquinario', horimetro_atual: 1200.5 })).toMatchObject({ valor: 1200.5, unidade: 'h' });
  });
  it('pega a MAIOR leitura (painel só sobe)', () => {
    const r = leituraAtual({ kind: 'veiculo', hodometro_atual: 15000 }, [
      L(15500, 'abastecimento', '2026-12-01'), L(15200, 'manutencao', '2026-12-05'),
    ]);
    expect(r).toMatchObject({ valor: 15500, origem: 'abastecimento', data: '2026-12-01' });
  });
  it('foto de odômetro (km) não conta para maquinário (horas)', () => {
    const r = leituraAtual({ kind: 'maquinario', horimetro_atual: 100 }, [L(90000, 'logistica', '2026-12-01')]);
    expect(r).toMatchObject({ valor: 100, origem: 'cadastro' });
  });
  it('ignora valores inválidos', () => {
    expect(leituraAtual({ kind: 'veiculo' }, [L(-5, 'abastecimento'), L(NaN, 'manutencao')])).toBeNull();
  });
  it('agrupa por item', () => {
    const g = leiturasPorItem([L(1, 'abastecimento', null, 'a'), L(2, 'abastecimento', null, 'b'), L(3, 'manutencao', null, 'a')]);
    expect(g.a).toHaveLength(2);
    expect(g.b).toHaveLength(1);
  });
});

describe('avisoLeitura', () => {
  const atual = { valor: 15000, data: null, origem: 'cadastro' as const, unidade: 'km' as const };
  it('avisa quando menor que a última', () => {
    expect(avisoLeitura('14.000', atual)).toMatch(/Menor/);
  });
  it('não avisa quando igual/maior, vazio ou sem leitura', () => {
    expect(avisoLeitura('15000', atual)).toBeNull();
    expect(avisoLeitura('16.000,5', atual)).toBeNull();
    expect(avisoLeitura('', atual)).toBeNull();
    expect(avisoLeitura('10', null)).toBeNull();
  });
});

describe('situação automática', () => {
  const oc = montarOcupacoes({
    manutencoes: [{ machinery_id: 'a', ended_at: null }, { machinery_id: 'b', ended_at: '2026-12-01' }],
    viagens: [{ machinery_id: 'a', status: 'em_andamento' }, { machinery_id: 'c', status: 'em_andamento' }, { machinery_id: 'd', status: 'programada' }],
    servicos: [{ machinery_id: 'c', status: 'in_progress' }, { machinery_id: 'e', status: 'in_progress' }, { machinery_id: 'f', status: 'completed' }],
  });
  it('segue a ordem inativo > manutenção > viagem > serviço > disponível', () => {
    expect(situacaoDo({ id: 'a', is_active: false }, oc)).toBe('inativo');
    expect(situacaoDo({ id: 'a', is_active: true }, oc)).toBe('manutencao');
    expect(situacaoDo({ id: 'b', is_active: true }, oc)).toBe('disponivel');
    expect(situacaoDo({ id: 'c', is_active: true }, oc)).toBe('viagem');
    expect(situacaoDo({ id: 'd', is_active: true }, oc)).toBe('disponivel');
    expect(situacaoDo({ id: 'e', is_active: true }, oc)).toBe('servico');
    expect(situacaoDo({ id: 'f', is_active: true }, oc)).toBe('disponivel');
  });
  it('sem dados de ocupação: ativo = disponível', () => {
    expect(situacaoDo({ id: 'x', is_active: true })).toBe('disponivel');
  });
});
