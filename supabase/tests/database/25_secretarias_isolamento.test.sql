-- Várias secretarias no mesmo banco: etiqueta, índice e isolamento (dados fictícios).
--
-- Parte 1 (estrutura) funciona como BARREIRA: se alguém criar uma tabela nova
-- sem etiqueta, sem índice ou sem as regras de isolamento, a publicação é barrada.
-- Parte 2 (comportamento) simula uma 2ª secretaria e confirma que uma não enxerga
-- nem altera nada da outra.
begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

-- ─── Parte 1: estrutura ─────────────────────────────────────────────────────
create temp view _tabelas as
  select c.oid, c.relname
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'secretarias';

select ok((select count(*) from _tabelas) > 50, 'tabelas do sistema encontradas');

select is(
  (select array_agg(t.relname order by t.relname) from _tabelas t
    where not exists (select 1 from information_schema.columns c
                      where c.table_schema = 'public' and c.table_name = t.relname
                        and c.column_name = 'secretaria_id' and c.is_nullable = 'NO')),
  null, 'TODA tabela tem a etiqueta secretaria_id obrigatória');

select is(
  (select array_agg(t.relname order by t.relname) from _tabelas t
    where (select count(*) from pg_policies p
            where p.schemaname = 'public' and p.tablename = t.relname
              and p.permissive = 'RESTRICTIVE'
              and p.policyname in ('isolamento_secretaria_select', 'isolamento_secretaria_insert',
                                   'isolamento_secretaria_update', 'isolamento_secretaria_delete')) <> 4),
  null, 'TODA tabela tem as 4 regras de isolamento por secretaria');

select is(
  (select array_agg(t.relname order by t.relname) from _tabelas t
    where not exists (select 1 from pg_index i
                      join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
                      where i.indrelid = t.oid and a.attname = 'secretaria_id')),
  null, 'TODA tabela tem índice pela etiqueta');

select is(
  (select array_agg(t.relname order by t.relname) from _tabelas t
    where not (select c.relrowsecurity from pg_class c where c.oid = t.oid)),
  null, 'TODA tabela tem a segurança por linha ligada');

select is((select slug from public.secretarias where padrao), 'confresa-agricultura',
  'secretaria padrão é Confresa · Agricultura');

select is(
  (select count(*)::int from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and permissive = 'RESTRICTIVE'
      and policyname like 'isolamento_secretaria_arquivos_%'),
  4, 'arquivos têm as 4 regras de isolamento');

-- ─── Parte 2: comportamento com duas secretarias ────────────────────────────
insert into private.secrets (name, value) values ('cpf_encryption_key', 'chave-de-teste-ci')
on conflict (name) do nothing;

insert into public.secretarias (id, slug, cidade, nome)
values ('5e000000-0000-0000-0000-0000000000b0', 'teste-saude', 'Teste', 'Saúde');

insert into auth.users (id, instance_id, aud, role, email) values
  ('5e000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'adm.agri25@teste.local'),
  ('5e000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'adm.saude25@teste.local');
insert into public.profiles (id, email, name) values
  ('5e000000-0000-0000-0000-0000000000a1', 'adm.agri25@teste.local', 'Admin Agri'),
  ('5e000000-0000-0000-0000-0000000000b1', 'adm.saude25@teste.local', 'Admin Saude')
on conflict (id) do nothing;
-- admin da Saúde pertence à 2ª secretaria (feito pelo dono do banco)
update public.profiles set secretaria_id = '5e000000-0000-0000-0000-0000000000b0'
 where id = '5e000000-0000-0000-0000-0000000000b1';
delete from public.user_roles where user_id in ('5e000000-0000-0000-0000-0000000000a1', '5e000000-0000-0000-0000-0000000000b1');
insert into public.user_roles (user_id, role, secretaria_id) values
  ('5e000000-0000-0000-0000-0000000000a1', 'admin', '00000000-0000-4000-a000-000000000001'),
  ('5e000000-0000-0000-0000-0000000000b1', 'admin', '5e000000-0000-0000-0000-0000000000b0');

-- dado da Agricultura criado sem usuário logado → etiqueta padrão
insert into public.settlements (id, name) values ('5e000000-0000-0000-0000-00000000005a', 'PA Agri 25');
insert into public.producers (id, name, cpf, settlement_id)
values ('5e000000-0000-0000-0000-00000000000a', 'Produtor Agri 25', '52998224725', '5e000000-0000-0000-0000-00000000005a');
select is((select secretaria_id from public.settlements where id = '5e000000-0000-0000-0000-00000000005a'),
  '00000000-0000-4000-a000-000000000001'::uuid, 'registro sem usuário logado recebe a secretaria padrão');

-- arquivo enviado pelo admin da Agricultura
insert into storage.objects (bucket_id, name, owner, owner_id)
values ('service-photos', 'teste25/foto-agri.jpg', '5e000000-0000-0000-0000-0000000000a1', '5e000000-0000-0000-0000-0000000000a1');

-- ── Admin da Saúde ──
select set_config('request.jwt.claims', '{"sub":"5e000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
set local role authenticated;

select is(public.minha_secretaria(), '5e000000-0000-0000-0000-0000000000b0'::uuid, 'Saúde: minha_secretaria() = Saúde');
select is((select count(*)::int from public.settlements where id = '5e000000-0000-0000-0000-00000000005a'), 0,
  'Saúde NÃO vê assentamento da Agricultura');
select is((select count(*)::int from public.producers where id = '5e000000-0000-0000-0000-00000000000a'), 0,
  'Saúde NÃO vê produtor da Agricultura');
select is((select count(*)::int from public.profiles where id = '5e000000-0000-0000-0000-0000000000a1'), 0,
  'Saúde NÃO vê usuários da Agricultura');
select is((select array_agg(slug) from public.secretarias), array['teste-saude'],
  'Saúde só enxerga a própria secretaria');
select is((select count(*)::int from storage.objects where name = 'teste25/foto-agri.jpg'), 0,
  'Saúde NÃO vê arquivos da Agricultura');

select lives_ok($$ insert into public.settlements (id, name) values ('5e000000-0000-0000-0000-00000000005b', 'Bairro Saude 25') $$,
  'Saúde cria registro próprio');
select is((select secretaria_id from public.settlements where id = '5e000000-0000-0000-0000-00000000005b'),
  '5e000000-0000-0000-0000-0000000000b0'::uuid, 'registro novo recebe automaticamente a etiqueta da Saúde');
select throws_ok($$ insert into public.settlements (name, secretaria_id) values ('Intruso', '00000000-0000-4000-a000-000000000001') $$,
  '42501', null, 'Saúde NÃO cria registro com etiqueta da Agricultura');

update public.settlements set name = 'Alterado pela Saude' where id = '5e000000-0000-0000-0000-00000000005a';
delete from public.settlements where id = '5e000000-0000-0000-0000-00000000005a';
select throws_ok($$ update public.settlements set secretaria_id = '00000000-0000-4000-a000-000000000001' where id = '5e000000-0000-0000-0000-00000000005b' $$,
  '42501', null, 'Saúde NÃO transfere registro próprio para a Agricultura');
select throws_ok($$ update public.profiles set secretaria_id = '00000000-0000-4000-a000-000000000001' where id = '5e000000-0000-0000-0000-0000000000b1' $$,
  '42501', null, 'usuário NÃO muda a própria secretaria');
select throws_ok($$ insert into storage.objects (bucket_id, name, owner, owner_id) values ('service-photos', 'teste25/intruso.jpg', '5e000000-0000-0000-0000-0000000000a1', '5e000000-0000-0000-0000-0000000000a1') $$,
  '42501', null, 'Saúde NÃO envia arquivo em nome de alguém da Agricultura');
reset role;

select is((select name from public.settlements where id = '5e000000-0000-0000-0000-00000000005a'), 'PA Agri 25',
  'Saúde NÃO alterou o registro da Agricultura');
select is((select count(*)::int from public.settlements where id = '5e000000-0000-0000-0000-00000000005a'), 1,
  'Saúde NÃO apagou o registro da Agricultura');

-- ── Admin da Agricultura ──
select set_config('request.jwt.claims', '{"sub":"5e000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.settlements where id = '5e000000-0000-0000-0000-00000000005a'), 1,
  'Agricultura continua vendo o próprio assentamento');
select is((select count(*)::int from public.producers where id = '5e000000-0000-0000-0000-00000000000a'), 1,
  'Agricultura continua vendo o próprio produtor');
select is((select count(*)::int from storage.objects where name = 'teste25/foto-agri.jpg'), 1,
  'Agricultura continua vendo o próprio arquivo');
select is((select count(*)::int from public.settlements where id = '5e000000-0000-0000-0000-00000000005b'), 0,
  'Agricultura NÃO vê registro da Saúde');
select lives_ok($$ update public.settlements set name = 'PA Agri 25 editado' where id = '5e000000-0000-0000-0000-00000000005a' $$,
  'Agricultura edita o próprio registro');
reset role;
select is((select name from public.settlements where id = '5e000000-0000-0000-0000-00000000005a'), 'PA Agri 25 editado',
  'edição da Agricultura foi gravada');

select * from finish();
rollback;
