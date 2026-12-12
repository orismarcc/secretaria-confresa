-- ============================================================================
-- Frota — etapa 3a: viagens com pedido → aprovação → saída → chegada.
-- Decisões do responsável (12/12/2026):
--   * o escritório aprova (admin que NÃO é Assistente de Campo);
--   * data e HORA previstas; finalidade obrigatória;
--   * o mesmo veículo (ou o mesmo condutor) não pode ter duas reservas no
--     mesmo horário; veículo em manutenção ou inativo não sai;
--   * km de saída/chegada (o final nunca menor que o inicial) — alimentam o
--     hodômetro automático da Frota;
--   * trajeto: saída → paradas → chegada ao destino → retorno, cada ponto com
--     a localização (GPS do aparelho ou marcada no mapa), hora e km.
-- Seguro: hoje não há nenhuma viagem gravada. Viagens antigas (sem horário
-- previsto) continuam válidas: as novas regras só valem quando há previsão.
-- ============================================================================

create extension if not exists btree_gist with schema extensions;

alter table public.viagens
  add column if not exists saida_prevista   timestamptz,
  add column if not exists retorno_previsto timestamptz,
  add column if not exists saida_em         timestamptz,
  add column if not exists chegada_em       timestamptz,
  add column if not exists km_saida         numeric,
  add column if not exists km_chegada       numeric,
  add column if not exists solicitado_por   uuid,
  add column if not exists aprovado_por     uuid,
  add column if not exists aprovado_em      timestamptz,
  add column if not exists motivo_recusa    text;

-- Situações: solicitada → programada (aprovada) → em_andamento → concluida;
-- ou recusada / cancelada.
alter table public.viagens drop constraint if exists viagens_status_check;
alter table public.viagens add constraint viagens_status_check
  check (status in ('solicitada', 'programada', 'recusada', 'em_andamento', 'concluida', 'cancelada'));

alter table public.viagens
  add constraint viagens_km_positivo      check ((km_saida is null or km_saida >= 0) and (km_chegada is null or km_chegada >= 0)),
  add constraint viagens_km_ok            check (km_chegada is null or km_saida is null or km_chegada >= km_saida),
  add constraint viagens_previsao_completa check ((saida_prevista is null) = (retorno_previsto is null)),
  add constraint viagens_periodo_ok       check (saida_prevista is null or retorno_previsto > saida_prevista),
  add constraint viagens_chegada_ok       check (chegada_em is null or saida_em is null or chegada_em >= saida_em),
  add constraint viagens_finalidade_obrigatoria check (saida_prevista is null or length(btrim(coalesce(finalidade, ''))) > 0),
  add constraint viagens_recusa_com_motivo check (status <> 'recusada' or length(btrim(coalesce(motivo_recusa, ''))) > 0);

-- Sem conflito de agenda: reservas aprovadas ou em andamento não se sobrepõem.
alter table public.viagens add constraint viagens_sem_conflito_veiculo
  exclude using gist (machinery_id with =, tstzrange(saida_prevista, retorno_previsto, '[)') with &&)
  where (status in ('programada', 'em_andamento') and saida_prevista is not null);
alter table public.viagens add constraint viagens_sem_conflito_condutor
  exclude using gist (condutor_id with =, tstzrange(saida_prevista, retorno_previsto, '[)') with &&)
  where (status in ('programada', 'em_andamento') and saida_prevista is not null and condutor_id is not null);

create index if not exists viagens_saida_prevista_idx on public.viagens (saida_prevista);

-- Quem aprova: administrador que não é Assistente de Campo (mesma regra dos ofícios).
create or replace function public.pode_aprovar_viagem(_uid uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
      from public.user_roles ur
      left join public.profiles p on p.id = ur.user_id
     where ur.user_id = _uid
       and ur.role = 'admin'
       and coalesce(p.job_title, '') <> 'Assistente de Campo'
  );
$$;
revoke execute on function public.pode_aprovar_viagem(uuid) from public, anon;
grant execute on function public.pode_aprovar_viagem(uuid) to authenticated;

-- Regras do fluxo (carimbos de quem/quando e bloqueios).
create or replace function public.viagens_fluxo()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  _uid uuid := auth.uid();
  _antes text := case when tg_op = 'UPDATE' then old.status else null end;
begin
  if tg_op = 'INSERT' then
    new.solicitado_por := coalesce(new.solicitado_por, _uid);
  end if;

  -- Datas antigas (só dia) acompanham a previsão, para as telas que ainda as leem.
  if new.saida_prevista is not null then
    new.data_saida   := (new.saida_prevista at time zone 'America/Cuiaba')::date;
    new.data_retorno := (new.retorno_previsto at time zone 'America/Cuiaba')::date;
  end if;

  if new.status is distinct from _antes then
    -- Aprovar (ou cadastrar já aprovada)
    if new.status = 'programada' and coalesce(_antes, 'solicitada') = 'solicitada' then
      if _uid is not null and not public.pode_aprovar_viagem(_uid) then
        raise exception 'Somente o escritório (coordenador, secretário, diretor ou supervisor) aprova viagens.'
          using errcode = 'check_violation';
      end if;
      if exists (select 1 from public.machinery m where m.id = new.machinery_id and not m.is_active) then
        raise exception 'Veículo inativo não pode ser reservado.' using errcode = 'check_violation';
      end if;
      new.aprovado_por := coalesce(new.aprovado_por, _uid);
      new.aprovado_em  := coalesce(new.aprovado_em, now());
    end if;

    -- Recusar também é decisão do escritório
    if new.status = 'recusada' and _uid is not null and not public.pode_aprovar_viagem(_uid) then
      raise exception 'Somente o escritório (coordenador, secretário, diretor ou supervisor) recusa viagens.'
        using errcode = 'check_violation';
    end if;

    -- Saída
    if new.status = 'em_andamento' then
      if exists (select 1 from public.machinery m where m.id = new.machinery_id and not m.is_active) then
        raise exception 'Veículo inativo não pode sair.' using errcode = 'check_violation';
      end if;
      if exists (select 1 from public.machinery_maintenance mm
                  where mm.machinery_id = new.machinery_id and mm.ended_at is null) then
        raise exception 'Veículo em manutenção não pode sair. Finalize a manutenção antes.' using errcode = 'check_violation';
      end if;
      new.saida_em := coalesce(new.saida_em, now());
    end if;

    -- Chegada
    if new.status = 'concluida' and new.saida_em is not null then
      new.chegada_em := coalesce(new.chegada_em, now());
    end if;
  end if;

  return new;
end $$;

drop trigger if exists trg_viagens_fluxo on public.viagens;
-- Nome escolhido para rodar DEPOIS de trg_viagem_herda_termo (ordem alfabética),
-- assim as checagens já veem o veículo definido pelo termo.
create trigger trg_viagens_fluxo
  before insert or update on public.viagens
  for each row execute function public.viagens_fluxo();


-- ── Trajeto: pontos da viagem ───────────────────────────────────────────────
create table if not exists public.viagem_pontos (
  id             uuid primary key default gen_random_uuid(),
  viagem_id      uuid not null references public.viagens (id) on delete cascade,
  tipo           text not null check (tipo in ('saida', 'parada', 'destino', 'retorno')),
  registrado_em  timestamptz not null default now(),
  latitude       double precision not null check (latitude between -90 and 90),
  longitude      double precision not null check (longitude between -180 and 180),
  fonte          text not null default 'mapa' check (fonte in ('gps', 'mapa')),
  precisao_m     numeric check (precisao_m is null or precisao_m >= 0),
  local          text,
  km             numeric check (km is null or km >= 0),
  observacao     text,
  created_by     uuid default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  secretaria_id  uuid not null default public.minha_secretaria() references public.secretarias (id) on delete restrict,
  constraint viagem_pontos_sem_zero check (not (latitude = 0 and longitude = 0))
);
create index if not exists idx_viagem_pontos_viagem on public.viagem_pontos (viagem_id, registrado_em);
create index if not exists idx_viagem_pontos_secretaria on public.viagem_pontos (secretaria_id);
-- Uma saída, um destino e um retorno por viagem (paradas: quantas forem).
create unique index if not exists viagem_pontos_um_por_tipo
  on public.viagem_pontos (viagem_id, tipo) where tipo in ('saida', 'destino', 'retorno');

alter table public.viagem_pontos enable row level security;
drop policy if exists admins_manage_viagem_pontos on public.viagem_pontos;
create policy admins_manage_viagem_pontos on public.viagem_pontos for all to authenticated
  using (public.has_role(auth.uid(), 'admin'::app_role))
  with check (public.has_role(auth.uid(), 'admin'::app_role));
-- Isolamento por secretaria (mesmo padrão de todas as tabelas).
create policy isolamento_secretaria_select on public.viagem_pontos as restrictive
  for select to authenticated using (secretaria_id in (select unnest(public.secretarias_visiveis())));
create policy isolamento_secretaria_insert on public.viagem_pontos as restrictive
  for insert to authenticated with check (secretaria_id = (select public.minha_secretaria()));
create policy isolamento_secretaria_update on public.viagem_pontos as restrictive
  for update to authenticated using (secretaria_id = (select public.minha_secretaria()))
  with check (secretaria_id = (select public.minha_secretaria()));
create policy isolamento_secretaria_delete on public.viagem_pontos as restrictive
  for delete to authenticated using (secretaria_id = (select public.minha_secretaria()));
grant select, insert, update, delete on public.viagem_pontos to authenticated;

drop trigger if exists trg_audit_viagem_pontos on public.viagem_pontos;
create trigger trg_audit_viagem_pontos
  after insert or update or delete on public.viagem_pontos
  for each row execute function public.fn_audit_log();

-- Regras de cada ponto: ordem do fluxo, hora e km coerentes.
create or replace function public.viagem_pontos_regras()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v public.viagens%rowtype;
  _km_antes numeric;
  _km_depois numeric;
begin
  select * into v from public.viagens where id = new.viagem_id;
  if not found then
    raise exception 'Viagem não encontrada.' using errcode = 'foreign_key_violation';
  end if;

  if tg_op = 'INSERT' then
    if new.tipo = 'saida' and v.status <> 'programada' then
      raise exception 'A saída só pode ser registrada em viagem aprovada.' using errcode = 'check_violation';
    end if;
    if new.tipo <> 'saida' and v.status <> 'em_andamento' then
      raise exception 'Registre a saída da viagem antes das paradas, do destino e do retorno.' using errcode = 'check_violation';
    end if;
  elsif v.status in ('concluida', 'cancelada')
        and (new.registrado_em, new.latitude, new.longitude, new.tipo)
            is distinct from (old.registrado_em, old.latitude, old.longitude, old.tipo) then
    raise exception 'Viagem encerrada: o trajeto não pode ser alterado (só km e observação).' using errcode = 'check_violation';
  end if;

  if new.registrado_em > now() + interval '10 minutes' then
    raise exception 'A hora do ponto não pode estar no futuro.' using errcode = 'check_violation';
  end if;
  if new.tipo <> 'saida' and v.saida_em is not null and new.registrado_em < v.saida_em then
    raise exception 'A hora do ponto não pode ser antes da saída.' using errcode = 'check_violation';
  end if;

  -- km nunca diminui ao longo do trajeto
  if new.km is not null then
    select max(p.km) into _km_antes from public.viagem_pontos p
     where p.viagem_id = new.viagem_id and p.id <> new.id and p.km is not null
       and (p.registrado_em < new.registrado_em or p.tipo = 'saida') and new.tipo <> 'saida';
    select min(p.km) into _km_depois from public.viagem_pontos p
     where p.viagem_id = new.viagem_id and p.id <> new.id and p.km is not null
       and (p.registrado_em > new.registrado_em or p.tipo = 'retorno') and new.tipo <> 'retorno';
    if _km_antes is not null and new.km < _km_antes then
      raise exception 'O km (%) não pode ser menor que o do ponto anterior (%).', new.km, _km_antes using errcode = 'check_violation';
    end if;
    if _km_depois is not null and new.km > _km_depois then
      raise exception 'O km (%) não pode ser maior que o do ponto seguinte (%).', new.km, _km_depois using errcode = 'check_violation';
    end if;
  end if;

  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_viagem_pontos_regras on public.viagem_pontos;
create trigger trg_viagem_pontos_regras
  before insert or update on public.viagem_pontos
  for each row execute function public.viagem_pontos_regras();

-- Registrar um ponto e, na saída/retorno, mudar a situação da viagem — tudo de
-- uma vez (se algo falhar, nada é gravado). Roda com as permissões de quem chama.
create or replace function public.registrar_ponto_viagem(
  _viagem_id uuid, _tipo text, _quando timestamptz, _latitude double precision, _longitude double precision,
  _fonte text default 'mapa', _precisao_m numeric default null, _local text default null,
  _km numeric default null, _observacao text default null)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare _id uuid;
begin
  insert into public.viagem_pontos (viagem_id, tipo, registrado_em, latitude, longitude, fonte, precisao_m, local, km, observacao)
  values (_viagem_id, _tipo, coalesce(_quando, now()), _latitude, _longitude, coalesce(_fonte, 'mapa'), _precisao_m,
          nullif(btrim(coalesce(_local, '')), ''), _km, nullif(btrim(coalesce(_observacao, '')), ''))
  returning id into _id;

  if _tipo = 'saida' then
    update public.viagens set status = 'em_andamento', saida_em = coalesce(_quando, now()),
           km_saida = coalesce(_km, km_saida), updated_at = now()
     where id = _viagem_id;
  elsif _tipo = 'retorno' then
    update public.viagens set status = 'concluida', chegada_em = coalesce(_quando, now()),
           km_chegada = coalesce(_km, km_chegada), updated_at = now()
     where id = _viagem_id;
  end if;
  return _id;
end $$;
revoke execute on function public.registrar_ponto_viagem(uuid, text, timestamptz, double precision, double precision, text, numeric, text, numeric, text) from public, anon;
grant execute on function public.registrar_ponto_viagem(uuid, text, timestamptz, double precision, double precision, text, numeric, text, numeric, text) to authenticated;

-- Viagens novas (com horário previsto) só saem/retornam com o ponto no mapa.
-- E o km corrigido na viagem acompanha o ponto de saída/retorno.
create or replace function public.viagens_pontos_obrigatorios()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.saida_prevista is not null and new.status is distinct from old.status then
    if new.status = 'em_andamento' and not exists
         (select 1 from public.viagem_pontos p where p.viagem_id = new.id and p.tipo = 'saida') then
      raise exception 'Informe o ponto da saída no mapa.' using errcode = 'check_violation';
    end if;
    if new.status = 'concluida' and not exists
         (select 1 from public.viagem_pontos p where p.viagem_id = new.id and p.tipo = 'retorno') then
      raise exception 'Informe o ponto do retorno no mapa.' using errcode = 'check_violation';
    end if;
  end if;
  if new.km_saida is distinct from old.km_saida then
    update public.viagem_pontos set km = new.km_saida where viagem_id = new.id and tipo = 'saida' and km is distinct from new.km_saida;
  end if;
  if new.km_chegada is distinct from old.km_chegada then
    update public.viagem_pontos set km = new.km_chegada where viagem_id = new.id and tipo = 'retorno' and km is distinct from new.km_chegada;
  end if;
  return null;
end $$;

drop trigger if exists trg_viagens_pontos_obrigatorios on public.viagens;
create trigger trg_viagens_pontos_obrigatorios
  after update on public.viagens
  for each row execute function public.viagens_pontos_obrigatorios();

-- Apagar ponto: só parada/destino lançados por engano, com a viagem em andamento.
-- (A exclusão da viagem inteira continua levando os pontos junto.)
create or replace function public.viagem_pontos_bloqueia_exclusao()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if pg_trigger_depth() > 1 then
    return old;  -- exclusão em cascata da própria viagem
  end if;
  if old.tipo in ('saida', 'retorno') then
    raise exception 'O ponto de saída/retorno não pode ser apagado.' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.viagens v where v.id = old.viagem_id and v.status in ('concluida', 'cancelada')) then
    raise exception 'Viagem encerrada: o trajeto não pode ser alterado (só km e observação).' using errcode = 'check_violation';
  end if;
  return old;
end $$;

drop trigger if exists trg_viagem_pontos_bloqueia_exclusao on public.viagem_pontos;
create trigger trg_viagem_pontos_bloqueia_exclusao
  before delete on public.viagem_pontos
  for each row execute function public.viagem_pontos_bloqueia_exclusao();

notify pgrst, 'reload schema';
