-- ============================================================================
-- Base para várias secretarias (e cidades) no MESMO banco.
--
-- O que faz:
--   1. Cria a tabela `secretarias` com UMA secretaria: Confresa · Agricultura
--      (a secretaria padrão).
--   2. Põe uma etiqueta `secretaria_id` em TODAS as tabelas do schema public.
--      Todos os registros atuais recebem a etiqueta da Agricultura.
--      Registros novos recebem automaticamente a secretaria de quem os cria.
--   3. Cria um índice pela etiqueta em cada tabela (consultas rápidas mesmo
--      com várias secretarias grandes no mesmo banco).
--   4. Cria regras de isolamento no próprio banco (políticas RESTRITIVAS): um
--      usuário logado só lê, cria, altera e apaga registros da sua secretaria.
--      As regras atuais NÃO são alteradas: as restritivas somam-se a elas
--      (o banco exige as duas).
--   5. Fotos e arquivos: um usuário logado só acessa arquivos enviados por
--      alguém da sua secretaria.
--
-- Efeito hoje: NENHUM para quem usa o sistema. Só existe a Agricultura e
-- todos os usuários pertencem a ela.
--
-- Fora do alcance destas regras (isso é proposital e igual ao de hoje):
--   - visitantes sem login (anon): /transparencia, Conecta Confresa;
--   - service role (funções do servidor, bot) e o papel bot_readonly;
--   - funções SECURITY DEFINER — revisar antes de ativar a 2ª secretaria.
--
-- Painel geral (prefeito): `secretarias_visiveis()` é o ponto único que, no
-- futuro, devolverá várias secretarias para quem tiver visão geral. As regras
-- de leitura de todas as tabelas já usam essa função.
-- ============================================================================

-- 1. Secretarias ---------------------------------------------------------------
create table public.secretarias (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  cidade     text not null,
  nome       text not null,
  padrao     boolean not null default false,
  ativa      boolean not null default true,
  created_at timestamptz not null default now()
);
comment on table public.secretarias is
  'Inquilinos do sistema (cidade + secretaria). slug = subdomínio, ex.: confresa-agricultura.';
create unique index secretarias_uma_padrao on public.secretarias (padrao) where padrao;

insert into public.secretarias (id, slug, cidade, nome, padrao)
values ('00000000-0000-4000-a000-000000000001', 'confresa-agricultura', 'Confresa', 'Agricultura', true);

-- A etiqueta do perfil vem antes das funções (elas a consultam).
alter table public.profiles add column secretaria_id uuid not null
  default '00000000-0000-4000-a000-000000000001'
  references public.secretarias (id) on delete restrict;

-- 2. Funções de apoio ----------------------------------------------------------
-- Secretaria do usuário logado. Sem login ou sem perfil: a secretaria padrão.
create or replace function public.minha_secretaria()
returns uuid
language sql stable security definer
set search_path = public
as $$
  select coalesce(
    (select p.secretaria_id from public.profiles p where p.id = auth.uid()),
    (select s.id from public.secretarias s where s.padrao)
  )
$$;

-- Secretarias que o usuário logado pode LER. Hoje: só a dele.
-- Futuro painel geral: incluir aqui as secretarias liberadas ao prefeito.
create or replace function public.secretarias_visiveis()
returns uuid[]
language sql stable security definer
set search_path = public
as $$
  select array[public.minha_secretaria()]
$$;

-- Secretaria de um usuário qualquer (usado nas regras dos arquivos).
create or replace function public.secretaria_do_usuario(_uid uuid)
returns uuid
language sql stable security definer
set search_path = public
as $$
  select p.secretaria_id from public.profiles p where p.id = _uid
$$;

revoke all on function public.minha_secretaria() from public;
revoke all on function public.secretarias_visiveis() from public;
revoke all on function public.secretaria_do_usuario(uuid) from public;
grant execute on function public.minha_secretaria() to anon, authenticated, service_role;
grant execute on function public.secretarias_visiveis() to authenticated, service_role;
grant execute on function public.secretaria_do_usuario(uuid) to authenticated, service_role;

-- 3. Etiqueta + índice + isolamento em todas as tabelas ------------------------
do $$
declare
  t text;
  padrao constant uuid := '00000000-0000-4000-a000-000000000001';
begin
  for t in
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'secretarias'
    order by c.relname
  loop
    -- Valor constante primeiro: preenche os registros atuais sem reescrever a tabela.
    execute format(
      'alter table public.%I add column if not exists secretaria_id uuid not null default %L
         references public.secretarias (id) on delete restrict', t, padrao);
    -- Depois: registros novos recebem a secretaria de quem cria.
    execute format(
      'alter table public.%I alter column secretaria_id set default public.minha_secretaria()', t);
    execute format(
      'create index %I on public.%I (secretaria_id)', 'idx_' || t || '_secretaria', t);

    execute format('alter table public.%I enable row level security', t);

    execute format(
      'create policy isolamento_secretaria_select on public.%I as restrictive
         for select to authenticated
         using (secretaria_id in (select unnest(public.secretarias_visiveis())))', t);
    execute format(
      'create policy isolamento_secretaria_insert on public.%I as restrictive
         for insert to authenticated
         with check (secretaria_id = (select public.minha_secretaria()))', t);
    execute format(
      'create policy isolamento_secretaria_update on public.%I as restrictive
         for update to authenticated
         using (secretaria_id = (select public.minha_secretaria()))
         with check (secretaria_id = (select public.minha_secretaria()))', t);
    execute format(
      'create policy isolamento_secretaria_delete on public.%I as restrictive
         for delete to authenticated
         using (secretaria_id = (select public.minha_secretaria()))', t);
  end loop;
end $$;

-- A própria tabela de secretarias: cada um vê só as que pode ler; ninguém
-- logado cria/altera secretarias pelo app.
alter table public.secretarias enable row level security;
grant select on public.secretarias to authenticated;
create policy secretarias_select on public.secretarias
  for select to authenticated
  using (id in (select unnest(public.secretarias_visiveis())));

-- 4. Arquivos (storage) --------------------------------------------------------
-- Arquivo pertence à secretaria de quem o enviou. Arquivos sem dono (enviados
-- pelo servidor) ou de usuário sem perfil continuam acessíveis como hoje.
-- Leitura: arquivos de quem é das secretarias que o usuário pode ler.
create policy isolamento_secretaria_arquivos_select on storage.objects as restrictive
  for select to authenticated
  using (
    owner is null
    or public.secretaria_do_usuario(owner) is null
    or public.secretaria_do_usuario(owner) in (select unnest(public.secretarias_visiveis()))
  );
-- Envio, alteração e exclusão: só arquivos da própria secretaria.
create policy isolamento_secretaria_arquivos_insert on storage.objects as restrictive
  for insert to authenticated
  with check (
    owner is null
    or public.secretaria_do_usuario(owner) is null
    or public.secretaria_do_usuario(owner) = (select public.minha_secretaria())
  );
create policy isolamento_secretaria_arquivos_update on storage.objects as restrictive
  for update to authenticated
  using (
    owner is null
    or public.secretaria_do_usuario(owner) is null
    or public.secretaria_do_usuario(owner) = (select public.minha_secretaria())
  )
  with check (
    owner is null
    or public.secretaria_do_usuario(owner) is null
    or public.secretaria_do_usuario(owner) = (select public.minha_secretaria())
  );
create policy isolamento_secretaria_arquivos_delete on storage.objects as restrictive
  for delete to authenticated
  using (
    owner is null
    or public.secretaria_do_usuario(owner) is null
    or public.secretaria_do_usuario(owner) = (select public.minha_secretaria())
  );
