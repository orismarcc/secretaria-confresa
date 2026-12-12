import { describe, it, expect } from 'vitest';
import { agruparPorDia, conflitosDe, juntarDataHora, kmPercorridos, separarDataHora, sobrepoe, statusViagemInfo } from './viagens';

const V = (id: string, machinery_id: string, condutor_id: string | null, status: string, ini: string, fim: string) =>
  ({ id, machinery_id, condutor_id, status, saida_prevista: ini, retorno_previsto: fim });

describe('viagens', () => {
  it('sobreposição usa [início, fim): encostar não conflita', () => {
    expect(sobrepoe('2027-01-10T08:00:00Z', '2027-01-10T12:00:00Z', '2027-01-10T11:00:00Z', '2027-01-10T13:00:00Z')).toBe(true);
    expect(sobrepoe('2027-01-10T08:00:00Z', '2027-01-10T12:00:00Z', '2027-01-10T12:00:00Z', '2027-01-10T13:00:00Z')).toBe(false);
  });

  it('conflitos: só reservas aprovadas/em andamento, do mesmo veículo ou condutor, ignorando a própria', () => {
    const todas = [
      V('a', 'carro', 'joao', 'programada', '2027-01-10T08:00:00Z', '2027-01-10T18:00:00Z'),
      V('b', 'carro', null, 'solicitada', '2027-01-10T09:00:00Z', '2027-01-10T10:00:00Z'),
      V('c', 'van', 'joao', 'em_andamento', '2027-01-10T09:00:00Z', '2027-01-10T10:00:00Z'),
      V('d', 'carro', null, 'cancelada', '2027-01-10T09:00:00Z', '2027-01-10T10:00:00Z'),
    ];
    const r = conflitosDe({ machinery_id: 'carro', condutor_id: 'joao', saida_prevista: '2027-01-10T09:30:00Z', retorno_previsto: '2027-01-10T11:00:00Z' }, todas);
    expect(r.veiculo.map((v) => v.id)).toEqual(['a']);
    expect(r.condutor.map((v) => v.id)).toEqual(['a', 'c']);
    const propria = conflitosDe({ id: 'a', machinery_id: 'carro', condutor_id: null, saida_prevista: '2027-01-10T08:00:00Z', retorno_previsto: '2027-01-10T18:00:00Z' }, todas);
    expect(propria.veiculo).toEqual([]);
  });

  it('data + hora ↔ ISO (ida e volta)', () => {
    const iso = juntarDataHora('2027-01-10', '08:30');
    expect(separarDataHora(iso)).toEqual({ data: '2027-01-10', hora: '08:30' });
    expect(juntarDataHora('2027-01-10', '')).toBe('');
  });

  it('agenda agrupa por dia em ordem', () => {
    const g = agruparPorDia([
      { saida_prevista: juntarDataHora('2027-01-11', '08:00') },
      { saida_prevista: juntarDataHora('2027-01-10', '15:00') },
      { saida_prevista: juntarDataHora('2027-01-10', '07:00') },
    ]);
    expect(g.map(([d, l]) => `${d}:${l.length}`)).toEqual(['2027-01-10:2', '2027-01-11:1']);
  });

  it('km percorridos e rótulos', () => {
    expect(kmPercorridos({ km_saida: 15000, km_chegada: 15230 })).toBe(230);
    expect(kmPercorridos({ km_saida: 15000, km_chegada: null })).toBeNull();
    expect(statusViagemInfo('solicitada').label).toBe('Pedido');
    expect(statusViagemInfo('xyz').label).toBe('xyz');
  });
});

describe('trajeto', () => {
  it('ponto válido e km anterior', async () => {
    const { pontoValido, kmAnterior } = await import('./viagens');
    expect(pontoValido({ lat: -10.6, lng: -51.5 })).toBe(true);
    expect(pontoValido({ lat: 0, lng: 0 })).toBe(false);
    expect(pontoValido(null)).toBe(false);
    const pts = [
      { km: 15000, registrado_em: '2027-01-10T08:00:00Z' },
      { km: null, registrado_em: '2027-01-10T09:00:00Z' },
      { km: 15080, registrado_em: '2027-01-10T10:00:00Z' },
    ];
    expect(kmAnterior(pts, '2027-01-10T09:30:00Z')).toBe(15000);
    expect(kmAnterior(pts, '2027-01-10T11:00:00Z')).toBe(15080);
    expect(kmAnterior([], '2027-01-10T11:00:00Z')).toBeNull();
  });
});
