-- Frota etapa 3a: viagens com pedido → aprovação → saída → chegada (dados fictícios).
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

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
  values ('27000000-0000-0000-0000-0000000000f3', '27000000-0000-0000-0000-000000000002', 'programada', 'Van', '2026-01-01 08:00-04', '2026-01-01 23:00-04');
select throws_ok($$ select public.registrar_ponto_viagem('27000000-0000-0000-0000-0000000000f3', 'saida', '2026-01-01 08:05-04', -10.64, -51.57, 'gps', 8, 'Garagem', 15000) $$,
  '23514', null, 'veículo em manutenção NÃO sai');
select is((select count(*)::int from public.viagem_pontos where viagem_id = '27000000-0000-0000-0000-0000000000f3'), 0,
  'saída recusada não deixa ponto gravado (tudo ou nada)');
update public.machinery_maintenance set ended_at = now() where id = '27000000-0000-0000-0000-0000000000d1';

-- Viagem nova não sai sem o ponto no mapa
select throws_ok($$ update public.viagens set status = 'em_andamento' where id = '27000000-0000-0000-0000-0000000000f3' $$,
  '23514', null, 'saída sem ponto no mapa é recusada');
select throws_ok($$ select public.registrar_ponto_viagem('27000000-0000-0000-0000-0000000000f3', 'parada', '2026-01-01 09:00-04', -10.7, -51.6) $$,
  '23514', null, 'parada antes de registrar a saída é recusada');
select lives_ok($$ select public.registrar_ponto_viagem('27000000-0000-0000-0000-0000000000f3', 'saida', '2026-01-01 08:05-04', -10.64, -51.57, 'gps', 8, 'Garagem', 15000) $$,
  'saída com ponto (GPS) e km');
select is((select status || ' ' || km_saida::float || ' ' || (saida_em = '2026-01-01 08:05-04') from public.viagens where id = '27000000-0000-0000-0000-0000000000f3'),
  'em_andamento 15000 true', 'saída muda a viagem para em andamento com hora e km');
select throws_ok($$ select public.registrar_ponto_viagem('27000000-0000-0000-0000-0000000000f3', 'parada', '2026-01-01 07:00-04', -10.7, -51.6) $$,
  '23514', null, 'ponto com hora antes da saída é recusado');
select throws_ok($$ select public.registrar_ponto_viagem('27000000-0000-0000-0000-0000000000f3', 'parada', '2026-01-01 10:00-04', -10.7, -51.6, 'mapa', null, 'Posto', 14900) $$,
  '23514', null, 'km menor que o do ponto anterior é recusado');
select lives_ok($$ select public.registrar_ponto_viagem('27000000-0000-0000-0000-0000000000f3', 'parada', '2026-01-01 10:00-04', -10.7, -51.6, 'mapa', null, 'Posto', 15080) $$,
  'parada com ponto no mapa');
select lives_ok($$ select public.registrar_ponto_viagem('27000000-0000-0000-0000-0000000000f3', 'destino', '2026-01-01 12:00-04', -15.6, -56.1, 'gps', 15, 'Cuiabá') $$,
  'chegada ao destino');
select throws_ok($$ select public.registrar_ponto_viagem('27000000-0000-0000-0000-0000000000f3', 'destino', '2026-01-01 12:30-04', -15.6, -56.1) $$,
  '23505', null, 'só um ponto de destino por viagem');
select throws_ok($$ insert into public.viagem_pontos (viagem_id, tipo, latitude, longitude) values ('27000000-0000-0000-0000-0000000000f3', 'parada', 0, 0) $$,
  '23514', null, 'ponto 0,0 (sem localização) é recusado');
select throws_ok($$ delete from public.viagem_pontos where viagem_id = '27000000-0000-0000-0000-0000000000f3' and tipo = 'saida' $$,
  '23514', null, 'ponto de saída não pode ser apagado');
select throws_ok($$ select public.registrar_ponto_viagem('27000000-0000-0000-0000-0000000000f3', 'retorno', '2026-01-01 20:00-04', -10.64, -51.57, 'gps', 5, 'Garagem', 14000) $$,
  '23514', null, 'km da chegada menor que o da saída é recusado');
select lives_ok($$ select public.registrar_ponto_viagem('27000000-0000-0000-0000-0000000000f3', 'retorno', '2026-01-01 20:00-04', -10.64, -51.57, 'gps', 5, 'Garagem', 15230) $$,
  'retorno com ponto e km conclui a viagem');
select is((select status || ' ' || km_chegada::float || ' ' || (chegada_em = '2026-01-01 20:00-04') from public.viagens where id = '27000000-0000-0000-0000-0000000000f3'),
  'concluida 15230 true', 'retorno grava hora e km de chegada');
select is((select string_agg(tipo, ',' order by registrado_em) from public.viagem_pontos where viagem_id = '27000000-0000-0000-0000-0000000000f3'),
  'saida,parada,destino,retorno', 'trajeto completo em ordem');
update public.viagens set km_chegada = 15240 where id = '27000000-0000-0000-0000-0000000000f3';
select is((select km::float from public.viagem_pontos where viagem_id = '27000000-0000-0000-0000-0000000000f3' and tipo = 'retorno'),
  15240::float, 'corrigir o km da viagem acompanha o ponto de retorno');
select throws_ok($$ update public.viagem_pontos set latitude = -11 where viagem_id = '27000000-0000-0000-0000-0000000000f3' and tipo = 'parada' $$,
  '23514', null, 'viagem encerrada: trajeto não muda');
reset role;

select * from finish();
rollback;
