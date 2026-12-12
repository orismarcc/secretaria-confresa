-- ============================================================================
-- Frota — etapa 3a: viagens com pedido → aprovação → saída → chegada.
-- Decisões do responsável (12/12/2026):
--   * o escritório aprova (admin que NÃO é Assistente de Campo);
--   * data e HORA previstas; finalidade obrigatória;
--   * o mesmo veículo (ou o mesmo condutor) não pode ter duas reservas no
--     mesmo horário; veículo em manutenção ou inativo não sai;
--   * km de saída/chegada (o final nunca menor que o inicial) — alimentam o
--     hodômetro automático da Frota.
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

notify pgrst, 'reload schema';
