import { describe, it, expect } from 'vitest';
import {
  horimetroEstimado, INICIO_ESTIMATIVA, leituraAtual, leiturasPorItem, avisoLeitura, situacaoDo, montarOcupacoes, type Leitura,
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

describe('horímetro estimado', () => {
  const base = { valor: 1000, data: '2026-12-15T12:00:00Z', origem: 'abastecimento' as const, unidade: 'h' as const };
  const S = (completed_at: string | null, worked_hours: number | null) => ({ machinery_id: 'm', completed_at, worked_hours });
  it('soma só as horas de atendimentos DEPOIS da última leitura', () => {
    const e = horimetroEstimado(base, [S('2026-12-14T12:00:00Z', 5), S('2026-12-16T12:00:00Z', 3), S('2026-12-17T12:00:00Z', 2.5)]);
    expect(e).toMatchObject({ valor: 1005.5, horas: 5.5 });
  });
  it('nunca conta atendimentos antes de 12/12/2026 (só a partir de hoje)', () => {
    const antiga = { ...base, data: '2026-01-01T00:00:00Z' };
    const e = horimetroEstimado(antiga, [S('2026-12-11T12:00:00Z', 50), S('2026-12-12T15:00:00Z', 4)]);
    expect(e).toMatchObject({ valor: 1004, horas: 4 });
    expect(INICIO_ESTIMATIVA.startsWith('2026-12-12')).toBe(true);
  });
  it('cadastro sem data também só conta a partir de hoje', () => {
    const e = horimetroEstimado({ ...base, data: null, origem: 'cadastro' }, [S('2026-12-01T12:00:00Z', 9), S('2026-12-13T12:00:00Z', 1)]);
    expect(e?.horas).toBe(1);
  });
  it('sem leitura real, veículo (km) ou sem horas novas: não estima', () => {
    expect(horimetroEstimado(null, [S('2026-12-20T00:00:00Z', 3)])).toBeNull();
    expect(horimetroEstimado({ ...base, unidade: 'km' }, [S('2026-12-20T00:00:00Z', 3)])).toBeNull();
    expect(horimetroEstimado(base, [S('2026-12-20T00:00:00Z', null), S(null, 4)])).toBeNull();
  });
});

describe('leituras de viagem', () => {
  it('km de viagem conta para veículo e não para maquinário', () => {
    const l = [{ machinery_id: 'm', valor: 15230, data: '2027-01-10T18:00:00Z', origem: 'viagem' as const, ref: 'v1' }];
    expect(leituraAtual({ kind: 'veiculo', hodometro_atual: 15000 }, l)).toMatchObject({ valor: 15230, origem: 'viagem' });
    expect(leituraAtual({ kind: 'maquinario', horimetro_atual: 100 }, l)).toMatchObject({ valor: 100, origem: 'cadastro' });
  });
});
