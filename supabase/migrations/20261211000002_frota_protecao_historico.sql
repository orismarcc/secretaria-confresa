-- ============================================================================
-- Frota e Trânsito: proteção do histórico, auditoria, CNH num lugar só e
-- cadastro técnico de veículos/máquinas.
--
-- 1. Excluir um veículo/máquina ou um condutor NÃO apaga mais o histórico
--    (abastecimentos, manutenções, documentos, termos, viagens, multas): a
--    exclusão é bloqueada quando houver histórico — o caminho é INATIVAR.
--    Item sem histórico continua podendo ser excluído normalmente.
-- 2. Histórico de alterações (audit_log) ligado nas tabelas da frota/trânsito.
-- 3. Viagens concluídas ou canceladas ficam congeladas: editar o termo de
--    responsabilidade não reescreve mais viagens já encerradas.
-- 4. CNH: fonte única passa a ser `condutores`. A CNH dos operadores (tabela
--    driver_licenses) é copiada para lá. A tabela antiga fica preservada
--    (não é apagada), mas o sistema deixa de usá-la.
-- 5. Cadastro técnico: placa, RENAVAM, marca, modelo, anos, nº de série,
--    tanque, hodômetro e horímetro (todos opcionais).
-- ============================================================================

-- 1. Exclusão bloqueada quando há histórico -----------------------------------
do $$
declare
  r record;
begin
  for r in
    select c.conname, c.conrelid::regclass as tabela, c.confrelid::regclass as ref,
           a.attname as coluna
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f'
      and (
        (c.confrelid = 'public.machinery'::regclass and c.conrelid in (
           'public.machinery_refuels'::regclass, 'public.machinery_maintenance'::regclass,
           'public.fleet_documents'::regclass, 'public.termos_responsabilidade'::regclass,
           'public.viagens'::regclass, 'public.multas'::regclass))
        or (c.confrelid = 'public.condutores'::regclass and c.conrelid in (
           'public.termos_responsabilidade'::regclass, 'public.viagens'::regclass, 'public.multas'::regclass))
        or (c.confrelid = 'public.termos_responsabilidade'::regclass and c.conrelid in (
           'public.viagens'::regclass, 'public.multas'::regclass))
        or (c.confrelid = 'public.viagens'::regclass and c.conrelid = 'public.multas'::regclass)
      )
  loop
    execute format('alter table %s drop constraint %I', r.tabela, r.conname);
    execute format('alter table %s add constraint %I foreign key (%I) references %s (id) on delete restrict',
                   r.tabela, r.conname, r.coluna, r.ref);
  end loop;
end $$;

-- 2. Auditoria -------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['machinery', 'machinery_refuels', 'machinery_maintenance', 'fleet_documents',
                           'condutores', 'termos_responsabilidade', 'viagens', 'multas']
  loop
    execute format('drop trigger if exists trg_audit_%1$s on public.%1$s', t);
    execute format(
      'create trigger trg_audit_%1$s
         after insert or update or delete on public.%1$s
         for each row execute function public.fn_audit_log()', t);
  end loop;
end $$;

-- 3. Viagens encerradas congeladas ------------------------------------------------
create or replace function public.viagem_herda_termo()
returns trigger
language plpgsql
set search_path = public
as $$
declare t public.termos_responsabilidade%rowtype;
begin
  -- Viagem já encerrada: preserva os dados como foram registrados.
  if tg_op = 'UPDATE' and old.status in ('concluida', 'cancelada') then
    return new;
  end if;
  if new.termo_id is not null then
    select * into t from public.termos_responsabilidade where id = new.termo_id;
    if found then
      new.machinery_id := t.machinery_id;
      new.condutor_id  := t.condutor_id;
      new.origem       := coalesce(t.origem,  new.origem);
      new.destino      := coalesce(t.destino, new.destino);
    end if;
  end if;
  return new;
end $$;

create or replace function public.termo_propaga_viagens()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.machinery_id is distinct from old.machinery_id
     or new.condutor_id is distinct from old.condutor_id
     or new.origem is distinct from old.origem
     or new.destino is distinct from old.destino then
    -- Só viagens em aberto acompanham o termo; encerradas ficam como estão.
    update public.viagens set updated_at = now()
     where termo_id = new.id and status not in ('concluida', 'cancelada');
  end if;
  return new;
end $$;

-- 4. CNH num lugar só (condutores) -----------------------------------------------
-- Um condutor por operador.
create unique index if not exists condutores_operator_unico
  on public.condutores (operator_id) where operator_id is not null;

-- Operador que já tem condutor: completa a CNH que estiver vazia.
update public.condutores c
   set cnh_numero    = coalesce(c.cnh_numero, d.numero),
       cnh_categoria = coalesce(c.cnh_categoria, d.categoria),
       cnh_validade  = coalesce(c.cnh_validade, d.validade),
       updated_at    = now()
  from public.driver_licenses d
 where c.operator_id = d.operator_id;

-- Operador sem condutor: cria o condutor com a CNH dele (mesma secretaria).
insert into public.condutores (name, operator_id, cnh_numero, cnh_categoria, cnh_validade, secretaria_id)
select coalesce(nullif(trim(p.name), ''), 'Operador'), d.operator_id, d.numero, d.categoria, d.validade,
       coalesce(p.secretaria_id, d.secretaria_id)
  from public.driver_licenses d
  left join public.profiles p on p.id = d.operator_id
 where not exists (select 1 from public.condutores c where c.operator_id = d.operator_id);

comment on table public.driver_licenses is
  'OBSOLETA desde 11/12/2026: a CNH dos operadores passou para public.condutores. Mantida só como cópia de segurança.';

-- 5. Cadastro técnico de veículos e máquinas -------------------------------------
alter table public.machinery
  add column placa             text,
  add column renavam           text,
  add column marca             text,
  add column modelo            text,
  add column ano_fabricacao    integer check (ano_fabricacao between 1950 and 2100),
  add column ano_modelo        integer check (ano_modelo between 1950 and 2101),
  add column numero_serie      text,
  add column capacidade_tanque numeric check (capacidade_tanque > 0),
  add column hodometro_atual   numeric check (hodometro_atual >= 0),
  add column horimetro_atual   numeric check (horimetro_atual >= 0);

comment on column public.machinery.hodometro_atual is 'Última leitura informada do hodômetro (km).';
comment on column public.machinery.horimetro_atual is 'Última leitura informada do horímetro (h).';

-- Placa e RENAVAM não se repetem dentro da mesma secretaria.
create unique index machinery_placa_unica
  on public.machinery (secretaria_id, upper(replace(replace(placa, '-', ''), ' ', '')))
  where placa is not null and trim(placa) <> '';
create unique index machinery_renavam_unico
  on public.machinery (secretaria_id, renavam)
  where renavam is not null and trim(renavam) <> '';

notify pgrst, 'reload schema';
