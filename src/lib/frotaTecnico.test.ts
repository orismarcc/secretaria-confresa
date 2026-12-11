import { describe, expect, it } from 'vitest';
import { TECNICO_VAZIO, numeroOuNulo, tecnicoDoItem, tecnicoParaGravar, validarTecnico } from './frotaTecnico';
import { friendlyDbError } from './dbErrors';

describe('frotaTecnico', () => {
  it('lê números no formato brasileiro', () => {
    expect(numeroOuNulo('1.234,5')).toBe(1234.5);
    expect(numeroOuNulo('80')).toBe(80);
    expect(numeroOuNulo('12.5')).toBe(12.5);
    expect(numeroOuNulo('15.000')).toBe(15000);
    expect(numeroOuNulo('1.234.567')).toBe(1234567);
    expect(numeroOuNulo('')).toBeNull();
    expect(numeroOuNulo('abc')).toBeNull();
    expect(numeroOuNulo('-3')).toBeNull();
  });

  it('formulário vazio grava tudo como nulo (não muda cadastros antigos)', () => {
    expect(Object.values(tecnicoParaGravar(TECNICO_VAZIO)).every((v) => v === null)).toBe(true);
  });

  it('normaliza placa e RENAVAM', () => {
    const g = tecnicoParaGravar({ ...TECNICO_VAZIO, placa: ' abc1d23 ', renavam: '001.234.567-89' });
    expect(g.placa).toBe('ABC1D23');
    expect(g.renavam).toBe('00123456789');
  });

  it('ida e volta do cadastro preserva os valores', () => {
    const d = tecnicoDoItem({ placa: 'ABC1D23', ano_fabricacao: 2020, capacidade_tanque: 80.5, hodometro_atual: 15000 });
    expect(d.capacidade_tanque).toBe('80,5');
    const g = tecnicoParaGravar(d);
    expect(g).toMatchObject({ placa: 'ABC1D23', ano_fabricacao: 2020, capacidade_tanque: 80.5, hodometro_atual: 15000 });
  });

  it('valida anos e números', () => {
    expect(validarTecnico(TECNICO_VAZIO)).toBeNull();
    expect(validarTecnico({ ...TECNICO_VAZIO, ano_fabricacao: '1800' })).toMatch(/fabricação/);
    expect(validarTecnico({ ...TECNICO_VAZIO, ano_fabricacao: '2021', ano_modelo: '2020' })).toMatch(/anterior/);
    expect(validarTecnico({ ...TECNICO_VAZIO, hodometro_atual: 'muito' })).toMatch(/Hodômetro/);
    expect(validarTecnico({ ...TECNICO_VAZIO, ano_fabricacao: '2020', ano_modelo: '2021', capacidade_tanque: '80' })).toBeNull();
  });
});

describe('mensagens da frota', () => {
  it('exclusão bloqueada explica que o histórico é preservado', () => {
    const e = { message: 'update or delete on table "machinery" violates foreign key constraint "machinery_refuels_machinery_id_fkey" on table "machinery_refuels"' };
    expect(friendlyDbError(e)).toMatch(/inative/);
    const c = { message: 'update or delete on table "condutores" violates foreign key constraint "x" on table "termos_responsabilidade"' };
    expect(friendlyDbError(c)).toMatch(/condutor tem histórico/);
  });

  it('placa repetida não vira mensagem de CPF', () => {
    const e = { code: '23505', message: 'duplicate key value violates unique constraint "machinery_placa_unica"' };
    expect(friendlyDbError(e)).toBe('Já existe um veículo com esta placa.');
  });
});
