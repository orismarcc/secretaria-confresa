-- Frota etapa 3a: viagens com pedido → aprovação → saída → chegada (dados fictícios).
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into private.secrets (name, value) values ('cpf_encryption_key', 'chave-de-teste-ci') on conflict (name) do nothing;

-- Usuários: admin do escritório (aprova) e Assistente de Campo (não aprova)
insert into auth.users (id, instance_id, aud, role, email) values
  ('27000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'adm27@teste.local'),
  ('27000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'assist27@teste.local');
insert into public.profiles (id, email, name) values
  ('27000000-0000-0000-0000-0000000000a1', 'adm27@teste.local', 'Admin 27'),
  ('27000000-0000-0000-0000-0000000000a2', 'assist27@teste.local', 'Assistente 27')
on conflict (id) do nothing;
update public.profiles set job_title = 'Assistente de Campo' where id = '27000000-0000-0000-0000-0000000000a2';
delete from public.user_roles where user_id in ('27000000-0000-0000-0000-0000000000a1', '27000000-0000-0000-0000-0000000000a2');
insert into public.user_roles (user_id, role, secretaria_id) values
  ('27000000-0000-0000-0000-0000000000a1', 'admin', '00000000-0000-4000-a000-000000000001'),
  ('27000000-0000-0000-0000-0000000000a2', 'admin', '00000000-0000-4000-a000-000000000001');

insert into public.machinery (id, name, kind, patrimony_number) values
  ('27000000-0000-0000-0000-000000000001', 'Caminhonete 27', 'veiculo', 'P-27-1'),
  ('27000000-0000-0000-0000-000000000002', 'Van 27', 'veiculo', 'P-27-2');
insert into public.condutores (id, name) values
  ('27000000-0000-0000-0000-0000000000c1', 'Condutor 27'),
  ('27000000-0000-0000-0000-0000000000c2', 'Condutor B 27');
-- manutenção em aberto na Van
insert into public.machinery_maintenance (id, machinery_id, description, started_at) values
  ('27000000-0000-0000-0000-0000000000d1', '27000000-0000-0000-0000-000000000002', 'Troca de óleo 27', now());

-- ── Admin do escritório ──
select set_config('request.jwt.claims', '{"sub":"27000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;

select lives_ok($$ insert into public.viagens (id, machinery_id, condutor_id, status, finalidade, saida_prevista, retorno_previsto)
  values ('27000000-0000-0000-0000-0000000000f1', '27000000-0000-0000-0000-000000000001', '27000000-0000-0000-0000-0000000000c1',
          'solicitada', 'Reunião em Cuiabá', '2027-01-10 08:00-04', '2027-01-10 18:00-04') $$,
  'pedido de viagem com horário e finalidade é aceito');
select is((select solicitado_por from public.viagens where id = '27000000-0000-0000-0000-0000000000f1'),
  '27000000-0000-0000-0000-0000000000a1'::uuid, 'pedido guarda quem solicitou');
select is((select data_saida::text || ' ' || data_retorno::text from public.viagens where id = '27000000-0000-0000-0000-0000000000f1'),
  '2027-01-10 2027-01-10', 'datas antigas (só dia) acompanham a previsão');
select throws_ok($$ insert into public.viagens (machinery_id, status, finalidade, saida_prevista, retorno_previsto)
  values ('27000000-0000-0000-0000-000000000001', 'solicitada', '  ', '2027-01-11 08:00-04', '2027-01-11 10:00-04') $$,
  '23514', null, 'finalidade é obrigatória');
select throws_ok($$ insert into public.viagens (machinery_id, status, finalidade, saida_prevista, retorno_previsto)
  values ('27000000-0000-0000-0000-000000000001', 'solicitada', 'X', '2027-01-11 10:00-04', '2027-01-11 08:00-04') $$,
  '23514', null, 'retorno antes da saída é recusado');
select lives_ok($$ insert into public.viagens (machinery_id, status) values ('27000000-0000-0000-0000-000000000001', 'programada') $$,
  'viagem no formato antigo (sem horário) continua válida');
reset role;

-- ── Assistente de Campo não aprova nem recusa ──
select set_config('request.jwt.claims', '{"sub":"27000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ update public.viagens set status = 'programada' where id = '27000000-0000-0000-0000-0000000000f1' $$,
  '23514', null, 'Assistente de Campo NÃO aprova viagem');
select throws_ok($$ update public.viagens set status = 'recusada', motivo_recusa = 'x' where id = '27000000-0000-0000-0000-0000000000f1' $$,
  '23514', null, 'Assistente de Campo NÃO recusa viagem');
reset role;

-- ── Admin aprova e conduz o fluxo ──
select set_config('request.jwt.claims', '{"sub":"27000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ update public.viagens set status = 'programada' where id = '27000000-0000-0000-0000-0000000000f1' $$,
  'escritório aprova a viagem');
select is((select aprovado_por::text || ' ' || (aprovado_em is not null) from public.viagens where id = '27000000-0000-0000-0000-0000000000f1'),
  '27000000-0000-0000-0000-0000000000a1 true', 'aprovação guarda quem aprovou e quando');

-- Conflitos de agenda
select throws_ok($$ insert into public.viagens (machinery_id, status, finalidade, saida_prevista, retorno_previsto)
  values ('27000000-0000-0000-0000-000000000001', 'programada', 'Outra', '2027-01-10 12:00-04', '2027-01-10 20:00-04') $$,
  '23P01', null, 'mesmo veículo NÃO pode ter duas reservas no mesmo horário');
select lives_ok($$ insert into public.viagens (id, machinery_id, status, finalidade, saida_prevista, retorno_previsto)
  values ('27000000-0000-0000-0000-0000000000f2', '27000000-0000-0000-0000-000000000001', 'solicitada', 'Pedido sobreposto', '2027-01-10 12:00-04', '2027-01-10 20:00-04') $$,
  'PEDIDOS (ainda não aprovados) podem se sobrepor');
select throws_ok($$ update public.viagens set status = 'programada' where id = '27000000-0000-0000-0000-0000000000f2' $$,
  '23P01', null, 'aprovar pedido em horário já reservado é bloqueado');
select lives_ok($$ insert into public.viagens (machinery_id, status, finalidade, saida_prevista, retorno_previsto)
  values ('27000000-0000-0000-0000-000000000001', 'programada', 'Logo depois', '2027-01-10 18:00-04', '2027-01-10 22:00-04') $$,
  'reserva colada (começa quando a outra termina) é permitida');
select throws_ok($$ insert into public.viagens (machinery_id, condutor_id, status, finalidade, saida_prevista, retorno_previsto)
  values ('27000000-0000-0000-0000-000000000002', '27000000-0000-0000-0000-0000000000c1', 'programada', 'Mesmo condutor', '2027-01-10 09:00-04', '2027-01-10 11:00-04') $$,
  '23P01', null, 'mesmo condutor NÃO pode estar em duas viagens no mesmo horário');
select throws_ok($$ update public.viagens set status = 'recusada' where id = '27000000-0000-0000-0000-0000000000f2' $$,
  '23514', null, 'recusar exige motivo');

-- Saída bloqueada com manutenção em aberto
insert into public.viagens (id, machinery_id, status, finalidade, saida_prevista, retorno_previsto)
  values ('27000000-0000-0000-0000-0000000000f3', '27000000-0000-0000-0000-000000000002', 'programada', 'Van', '2027-02-01 08:00-04', '2027-02-01 12:00-04');
select throws_ok($$ update public.viagens set status = 'em_andamento' where id = '27000000-0000-0000-0000-0000000000f3' $$,
  '23514', null, 'veículo em manutenção NÃO sai');
update public.machinery_maintenance set ended_at = now() where id = '27000000-0000-0000-0000-0000000000d1';
select lives_ok($$ update public.viagens set status = 'em_andamento', km_saida = 15000 where id = '27000000-0000-0000-0000-0000000000f3' $$,
  'com a manutenção finalizada, o veículo sai');
select ok((select saida_em is not null from public.viagens where id = '27000000-0000-0000-0000-0000000000f3'), 'saída guarda a hora');
select throws_ok($$ update public.viagens set km_chegada = 14000 where id = '27000000-0000-0000-0000-0000000000f3' $$,
  '23514', null, 'km da chegada menor que o da saída é recusado');
select lives_ok($$ update public.viagens set status = 'concluida', km_chegada = 15230 where id = '27000000-0000-0000-0000-0000000000f3' $$,
  'chegada com km registra a conclusão');
select ok((select chegada_em is not null from public.viagens where id = '27000000-0000-0000-0000-0000000000f3'), 'chegada guarda a hora');
reset role;

select * from finish();
rollback;
