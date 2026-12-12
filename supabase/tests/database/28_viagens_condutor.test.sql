-- Frota etapa 3b: o condutor registra as etapas pelo celular (dados fictícios).
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into private.secrets (name, value) values ('cpf_encryption_key', 'chave-de-teste-ci') on conflict (name) do nothing;

-- Usuários: motorista (só dirige), outro motorista, admin do escritório
insert into auth.users (id, instance_id, aud, role, email) values
  ('28000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mot28@teste.local'),
  ('28000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mot28b@teste.local'),
  ('28000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'adm28@teste.local');
insert into public.profiles (id, email, name) values
  ('28000000-0000-0000-0000-0000000000a1', 'mot28@teste.local', 'Motorista 28'),
  ('28000000-0000-0000-0000-0000000000a2', 'mot28b@teste.local', 'Motorista B 28'),
  ('28000000-0000-0000-0000-0000000000a3', 'adm28@teste.local', 'Admin 28')
on conflict (id) do nothing;
delete from public.user_roles where user_id in ('28000000-0000-0000-0000-0000000000a1', '28000000-0000-0000-0000-0000000000a2', '28000000-0000-0000-0000-0000000000a3');
insert into public.user_roles (user_id, role) values
  ('28000000-0000-0000-0000-0000000000a1', 'motorista'),
  ('28000000-0000-0000-0000-0000000000a2', 'motorista'),
  ('28000000-0000-0000-0000-0000000000a3', 'admin');

insert into public.machinery (id, name, kind, patrimony_number) values
  ('28000000-0000-0000-0000-000000000001', 'Caminhonete 28', 'veiculo', 'P-28-1');
insert into public.condutores (id, name, operator_id) values
  ('28000000-0000-0000-0000-0000000000c1', 'Condutor 28', '28000000-0000-0000-0000-0000000000a1'),
  ('28000000-0000-0000-0000-0000000000c2', 'Condutor B 28', '28000000-0000-0000-0000-0000000000a2');
insert into public.viagens (id, machinery_id, condutor_id, status, finalidade, saida_prevista, retorno_previsto) values
  ('28000000-0000-0000-0000-0000000000f1', '28000000-0000-0000-0000-000000000001', '28000000-0000-0000-0000-0000000000c1',
   'programada', 'Viagem 28', '2026-03-01 08:00-04', '2026-03-01 20:00-04'),
  ('28000000-0000-0000-0000-0000000000f2', '28000000-0000-0000-0000-000000000001', '28000000-0000-0000-0000-0000000000c1',
   'solicitada', 'Pedido 28', '2026-03-05 08:00-04', '2026-03-05 20:00-04');

-- ── Motorista 28 (condutor da viagem) ──
select set_config('request.jwt.claims', '{"sub":"28000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.viagens), 0, 'motorista NÃO lê a tabela de viagens diretamente');
select is((select count(*)::int from public.producers), 0, 'motorista NÃO vê produtores');
select is((select count(*)::int from public.services), 0, 'motorista NÃO vê atendimentos');
select is((select string_agg(id::text, ',') from public.minhas_viagens()), '28000000-0000-0000-0000-0000000000f1',
  'Minhas viagens: só a aprovada em que ele é o condutor (pedido não aparece)');
select throws_ok($$ select public.condutor_registrar_ponto('28000000-0000-0000-0000-0000000000e1', '28000000-0000-0000-0000-0000000000f1', 'saida', '2026-03-01 08:05-04', -10.64, -51.57) $$,
  '23514', null, 'saída sem foto do odômetro é recusada');
select throws_ok($$ select public.condutor_registrar_ponto('28000000-0000-0000-0000-0000000000e1', '28000000-0000-0000-0000-0000000000f1', 'saida', '2026-03-01 08:05-04', -10.64, -51.57, 8, 'outra-viagem/foto.jpg') $$,
  '23514', null, 'foto de outra pasta é recusada');
select lives_ok($$ insert into storage.objects (bucket_id, name, owner, owner_id) values
  ('viagem-fotos', '28000000-0000-0000-0000-0000000000f1/e1.jpg', '28000000-0000-0000-0000-0000000000a1', '28000000-0000-0000-0000-0000000000a1') $$,
  'condutor envia a foto na pasta da própria viagem');
select throws_ok($$ insert into storage.objects (bucket_id, name, owner, owner_id) values
  ('viagem-fotos', '28000000-0000-0000-0000-0000000000f2/x.jpg', '28000000-0000-0000-0000-0000000000a1', '28000000-0000-0000-0000-0000000000a1') $$,
  '42501', null, 'condutor NÃO envia foto para viagem não aprovada/de outro');
select lives_ok($$ select public.condutor_registrar_ponto('28000000-0000-0000-0000-0000000000e1', '28000000-0000-0000-0000-0000000000f1', 'saida', '2026-03-01 08:05-04', -10.64, -51.57, 8, '28000000-0000-0000-0000-0000000000f1/e1.jpg') $$,
  'saída com foto e GPS');
select lives_ok($$ select public.condutor_registrar_ponto('28000000-0000-0000-0000-0000000000e1', '28000000-0000-0000-0000-0000000000f1', 'saida', '2026-03-01 08:05-04', -10.64, -51.57, 8, '28000000-0000-0000-0000-0000000000f1/e1.jpg') $$,
  'reenvio do mesmo registro (sem sinal) não dá erro');
select lives_ok($$ select public.condutor_registrar_ponto('28000000-0000-0000-0000-0000000000e2', '28000000-0000-0000-0000-0000000000f1', 'destino', '2026-03-01 12:00-04', -15.6, -56.1, 20) $$,
  'chegada ao destino sem foto (opcional)');
select lives_ok($$ select public.condutor_registrar_ponto('28000000-0000-0000-0000-0000000000e3', '28000000-0000-0000-0000-0000000000f1', 'retorno', '2099-01-01 00:00-04', -10.64, -51.57, 6, '28000000-0000-0000-0000-0000000000f1/e3.jpg') $$,
  'retorno com foto (hora do celular adiantada é limitada a agora)');
reset role;

select is((select status || ' ' || (saida_em = '2026-03-01 08:05-04') || ' ' || (chegada_em <= now()) from public.viagens where id = '28000000-0000-0000-0000-0000000000f1'),
  'concluida true true', 'viagem concluída com a hora da saída e do retorno');
select is((select count(*)::int from public.viagem_pontos where viagem_id = '28000000-0000-0000-0000-0000000000f1'), 3,
  'reenvio não duplicou pontos');
select is((select bool_and(pelo_condutor) and bool_and(fonte = 'gps') and bool_and(created_by = '28000000-0000-0000-0000-0000000000a1')
             from public.viagem_pontos where viagem_id = '28000000-0000-0000-0000-0000000000f1'),
  true, 'pontos marcados como do condutor, por GPS, com o autor');
select is((select km_saida from public.viagens where id = '28000000-0000-0000-0000-0000000000f1'), null::numeric,
  'km fica para o escritório digitar depois de ver a foto');

-- ── Outro motorista ──
select set_config('request.jwt.claims', '', true);
insert into public.viagens (id, machinery_id, condutor_id, status, finalidade, saida_prevista, retorno_previsto) values
  ('28000000-0000-0000-0000-0000000000f3', '28000000-0000-0000-0000-000000000001', '28000000-0000-0000-0000-0000000000c1',
   'programada', 'Viagem 28b', '2026-04-01 08:00-04', '2026-04-01 20:00-04');
select set_config('request.jwt.claims', '{"sub":"28000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.minhas_viagens()), 0, 'outro motorista não vê viagens que não são dele');
select throws_ok($$ select public.condutor_registrar_ponto('28000000-0000-0000-0000-0000000000e9', '28000000-0000-0000-0000-0000000000f3', 'parada', now(), -10.6, -51.6) $$,
  '42501', null, 'outro motorista NÃO registra etapa na viagem dos outros');
select is((select count(*)::int from storage.objects where bucket_id = 'viagem-fotos'), 0, 'outro motorista não vê as fotos');
reset role;

-- ── Escritório registra a saída antes; depois chega a foto do celular ──
select set_config('request.jwt.claims', '{"sub":"28000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.registrar_ponto_viagem('28000000-0000-0000-0000-0000000000f3', 'saida', '2026-04-01 08:00-04', -10.64, -51.57, 'mapa') $$,
  'escritório registra a saída');
reset role;
select set_config('request.jwt.claims', '{"sub":"28000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$ select public.condutor_registrar_ponto('28000000-0000-0000-0000-0000000000e5', '28000000-0000-0000-0000-0000000000f3', 'saida', '2026-04-01 08:02-04', -10.64, -51.57, 5, '28000000-0000-0000-0000-0000000000f3/e5.jpg') $$,
  'saída já registrada pelo escritório: o celular só junta a foto');
reset role;
select is((select count(*)::int || ' ' || max(foto_path) from public.viagem_pontos where viagem_id = '28000000-0000-0000-0000-0000000000f3' and tipo = 'saida'),
  '1 28000000-0000-0000-0000-0000000000f3/e5.jpg', 'uma saída só, agora com a foto');

select * from finish();
rollback;
