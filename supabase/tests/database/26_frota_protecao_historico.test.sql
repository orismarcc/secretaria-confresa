-- Frota/Trânsito: histórico protegido, auditoria, viagens encerradas congeladas,
-- condutor único por operador e cadastro técnico (dados fictícios).
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into private.secrets (name, value) values ('cpf_encryption_key', 'chave-de-teste-ci') on conflict (name) do nothing;
insert into auth.users (id, instance_id, aud, role, email) values
  ('26000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'op26@teste.local');

insert into public.machinery (id, name, kind, patrimony_number) values
  ('26000000-0000-0000-0000-000000000001', 'Caminhonete 26', 'veiculo', 'P-26-1'),
  ('26000000-0000-0000-0000-000000000002', 'Ônibus 26', 'veiculo', 'P-26-2'),
  ('26000000-0000-0000-0000-000000000003', 'Sem histórico 26', 'veiculo', 'P-26-3');
insert into public.condutores (id, name) values
  ('26000000-0000-0000-0000-0000000000c1', 'Condutor 26'),
  ('26000000-0000-0000-0000-0000000000c2', 'Condutor Livre 26');
insert into public.machinery_refuels (machinery_id, liters) values ('26000000-0000-0000-0000-000000000001', 40);
insert into public.termos_responsabilidade (id, machinery_id, condutor_id, origem, destino) values
  ('26000000-0000-0000-0000-0000000000e1', '26000000-0000-0000-0000-000000000001', '26000000-0000-0000-0000-0000000000c1', 'Confresa', 'Cuiabá');
insert into public.viagens (id, machinery_id, termo_id, status) values
  ('26000000-0000-0000-0000-0000000000f1', '26000000-0000-0000-0000-000000000001', '26000000-0000-0000-0000-0000000000e1', 'programada'),
  ('26000000-0000-0000-0000-0000000000f2', '26000000-0000-0000-0000-000000000001', '26000000-0000-0000-0000-0000000000e1', 'concluida');

-- ── Histórico protegido ──
select throws_ok($$ delete from public.machinery where id = '26000000-0000-0000-0000-000000000001' $$,
  '23503', null, 'veículo COM histórico não pode ser excluído');
select is((select count(*)::int from public.machinery_refuels where machinery_id = '26000000-0000-0000-0000-000000000001'), 1,
  'abastecimento continua preservado');
select lives_ok($$ delete from public.machinery where id = '26000000-0000-0000-0000-000000000003' $$,
  'veículo SEM histórico continua podendo ser excluído');
select lives_ok($$ update public.machinery set is_active = false where id = '26000000-0000-0000-0000-000000000001' $$,
  'veículo com histórico pode ser inativado');
select throws_ok($$ delete from public.condutores where id = '26000000-0000-0000-0000-0000000000c1' $$,
  '23503', null, 'condutor com termo não pode ser excluído (termo preservado)');
select lives_ok($$ delete from public.condutores where id = '26000000-0000-0000-0000-0000000000c2' $$,
  'condutor sem histórico pode ser excluído');
select throws_ok($$ delete from public.termos_responsabilidade where id = '26000000-0000-0000-0000-0000000000e1' $$,
  '23503', null, 'termo com viagens não pode ser excluído');

-- ── Auditoria ──
select ok(exists (select 1 from public.audit_log where table_name = 'machinery_refuels' and action = 'INSERT'),
  'abastecimento registrado no histórico de alterações');
select ok(exists (select 1 from public.audit_log where table_name = 'machinery'
                    and record_id = '26000000-0000-0000-0000-000000000001' and action = 'UPDATE'),
  'inativação do veículo registrada no histórico de alterações');

-- ── Viagens encerradas congeladas ──
update public.termos_responsabilidade set machinery_id = '26000000-0000-0000-0000-000000000002', destino = 'Barra do Garças'
 where id = '26000000-0000-0000-0000-0000000000e1';
select is((select machinery_id from public.viagens where id = '26000000-0000-0000-0000-0000000000f1'),
  '26000000-0000-0000-0000-000000000002'::uuid, 'viagem EM ABERTO acompanha a alteração do termo');
select is((select machinery_id from public.viagens where id = '26000000-0000-0000-0000-0000000000f2'),
  '26000000-0000-0000-0000-000000000001'::uuid, 'viagem CONCLUÍDA mantém o veículo original');
select is((select destino from public.viagens where id = '26000000-0000-0000-0000-0000000000f2'),
  'Cuiabá', 'viagem CONCLUÍDA mantém o destino original');

-- ── CNH num lugar só ──
insert into public.condutores (name, operator_id) values ('Operador 26', '26000000-0000-0000-0000-0000000000a1');
select throws_ok($$ insert into public.condutores (name, operator_id) values ('Duplicado', '26000000-0000-0000-0000-0000000000a1') $$,
  '23505', null, 'um operador tem no máximo um cadastro de condutor');

-- ── Cadastro técnico ──
update public.machinery set placa = 'ABC-1D23', renavam = '00123456789', marca = 'Marca', modelo = 'Modelo',
       ano_fabricacao = 2020, ano_modelo = 2021, capacidade_tanque = 80, hodometro_atual = 15000
 where id = '26000000-0000-0000-0000-000000000001';
select is((select placa from public.machinery where id = '26000000-0000-0000-0000-000000000001'), 'ABC-1D23',
  'placa e dados técnicos gravados');
select throws_ok($$ update public.machinery set placa = 'abc1d23' where id = '26000000-0000-0000-0000-000000000002' $$,
  '23505', null, 'placa repetida (mesmo escrita diferente) é recusada');
select throws_ok($$ update public.machinery set ano_fabricacao = 1800 where id = '26000000-0000-0000-0000-000000000002' $$,
  '23514', null, 'ano de fabricação absurdo é recusado');

select * from finish();
rollback;
