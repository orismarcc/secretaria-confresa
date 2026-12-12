-- ============================================================================
-- Frota etapa 3b: o condutor registra as etapas da viagem pelo celular.
-- Decisões do responsável (12/12/2026):
--   * quem dirige pode ser operador, membro da equipe interna ou o novo login
--     "Motorista" — o vínculo é o condutor ligado ao login (condutores.operator_id);
--   * o condutor SÓ registra as etapas das viagens APROVADAS em que é o condutor
--     (não faz pedidos, não vê outras viagens);
--   * foto do odômetro obrigatória na saída e no retorno (opcional nas paradas e
--     no destino); o ponto vem do GPS do aparelho; o escritório confere a foto e
--     digita o km;
--   * funciona sem sinal: o celular guarda e envia depois (fila própria, separada
--     da fila do operador).
-- Nada muda para quem usa hoje: nenhuma regra existente é alterada; o acesso do
-- condutor passa só pelas funções abaixo, que conferem quem está chamando.
-- ============================================================================

alter table public.viagem_pontos
  add column if not exists foto_path       text,
  add column if not exists pelo_condutor   boolean not null default false;

-- Fotos do odômetro das viagens (privadas).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('viagem-fotos', 'viagem-fotos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Condutor ligado ao login de quem chama (ativo).
create or replace function public.meu_condutor_id()
returns uuid
language sql stable security definer
set search_path = public
as $$
  select c.id from public.condutores c
   where c.operator_id = auth.uid() and c.is_active
   limit 1
$$;
revoke execute on function public.meu_condutor_id() from public, anon;
grant execute on function public.meu_condutor_id() to authenticated;

-- A viagem (id em texto, como vem da pasta do arquivo) é de quem chama?
create or replace function public.sou_condutor_da_viagem(_viagem text)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select case
    when _viagem !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then false
    else exists (
      select 1 from public.viagens v
       where v.id = _viagem::uuid
         and v.condutor_id is not null
         and v.condutor_id = public.meu_condutor_id())
  end
$$;
revoke execute on function public.sou_condutor_da_viagem(text) from public, anon;
grant execute on function public.sou_condutor_da_viagem(text) to authenticated;

-- Envio de foto pelo condutor: só em viagem aprovada, em andamento ou
-- concluída há pouco (a foto do retorno pode chegar depois, sem sinal).
create or replace function public.pode_enviar_foto_viagem(_viagem text)
returns boolean
language sql stable security definer
set search_path = public
as $$
  -- CASE garante a ordem: só converte o texto em id depois de conferido.
  select case when not public.sou_condutor_da_viagem(_viagem) then false
    else exists (select 1 from public.viagens v
                  where v.id = _viagem::uuid
                    and (v.status in ('programada', 'em_andamento')
                         or (v.status = 'concluida' and v.chegada_em > now() - interval '3 days')))
  end
$$;
revoke execute on function public.pode_enviar_foto_viagem(text) from public, anon;
grant execute on function public.pode_enviar_foto_viagem(text) to authenticated;

-- Fotos: o condutor envia/vê só as da própria viagem; o escritório vê todas.
create policy viagem_fotos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'viagem-fotos'
    and (public.has_role(auth.uid(), 'admin'::app_role)
         or public.pode_enviar_foto_viagem((storage.foldername(name))[1])));
create policy viagem_fotos_select on storage.objects for select to authenticated
  using (bucket_id = 'viagem-fotos'
    and (public.has_role(auth.uid(), 'admin'::app_role)
         or public.sou_condutor_da_viagem((storage.foldername(name))[1])));
create policy viagem_fotos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'viagem-fotos' and public.has_role(auth.uid(), 'admin'::app_role)
         and not public.is_coordenador(auth.uid()));

-- Viagens do condutor logado: aprovadas, em andamento e as concluídas nos
-- últimos 3 dias — com os pontos já registrados (sem km nem custos).
create or replace function public.minhas_viagens()
returns table (
  id uuid, status text, saida_prevista timestamptz, retorno_previsto timestamptz,
  origem text, destino text, finalidade text, saida_em timestamptz, chegada_em timestamptz,
  veiculo text, placa text, pontos jsonb
)
language sql stable security definer
set search_path = public
as $$
  select v.id, v.status, v.saida_prevista, v.retorno_previsto, v.origem, v.destino, v.finalidade,
         v.saida_em, v.chegada_em, m.name, m.placa,
         coalesce((select jsonb_agg(jsonb_build_object(
                     'id', p.id, 'tipo', p.tipo, 'registrado_em', p.registrado_em,
                     'local', p.local, 'tem_foto', p.foto_path is not null)
                   order by p.registrado_em, p.created_at)
                    from public.viagem_pontos p where p.viagem_id = v.id), '[]'::jsonb)
    from public.viagens v
    join public.machinery m on m.id = v.machinery_id
   where v.condutor_id is not null
     and v.condutor_id = public.meu_condutor_id()
     and (v.status in ('programada', 'em_andamento')
          or (v.status = 'concluida' and v.chegada_em > now() - interval '3 days'))
   order by v.saida_prevista nulls last, v.id
$$;
revoke execute on function public.minhas_viagens() from public, anon;
grant execute on function public.minhas_viagens() to authenticated;

-- Registro de uma etapa pelo condutor. Pode chegar atrasado (sem sinal) e
-- repetido (o celular tenta de novo): o id vem do aparelho e a função não grava
-- duas vezes. Se o escritório já registrou a mesma etapa, só junta a foto.
create or replace function public.condutor_registrar_ponto(
  _id uuid, _viagem_id uuid, _tipo text, _quando timestamptz,
  _latitude double precision, _longitude double precision,
  _precisao_m numeric default null, _foto_path text default null,
  _local text default null, _observacao text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  _existente uuid;
  _secretaria uuid;
  _quando_ok timestamptz := least(coalesce(_quando, now()), now());  -- relógio do celular adiantado
begin
  -- repetição do mesmo envio
  select p.id into _existente from public.viagem_pontos p where p.id = _id and p.viagem_id = _viagem_id;
  if found then
    return _existente;
  end if;

  if not public.sou_condutor_da_viagem(_viagem_id::text) then
    raise exception 'Você não é o condutor desta viagem.' using errcode = 'insufficient_privilege';
  end if;
  if _tipo not in ('saida', 'parada', 'destino', 'retorno') then
    raise exception 'Etapa inválida.' using errcode = 'check_violation';
  end if;
  if _tipo in ('saida', 'retorno') and length(btrim(coalesce(_foto_path, ''))) = 0 then
    raise exception 'A foto do odômetro é obrigatória na saída e no retorno.' using errcode = 'check_violation';
  end if;
  if _foto_path is not null and _foto_path not like _viagem_id::text || '/%' then
    raise exception 'Foto não pertence a esta viagem.' using errcode = 'check_violation';
  end if;

  -- etapa única já registrada (ex.: pelo escritório): junta a foto e segue
  if _tipo in ('saida', 'destino', 'retorno') then
    select p.id into _existente from public.viagem_pontos p where p.viagem_id = _viagem_id and p.tipo = _tipo;
    if found then
      update public.viagem_pontos set foto_path = coalesce(foto_path, _foto_path)
       where id = _existente and _foto_path is not null;
      return _existente;
    end if;
  end if;

  select v.secretaria_id into _secretaria from public.viagens v where v.id = _viagem_id;

  insert into public.viagem_pontos (id, viagem_id, tipo, registrado_em, latitude, longitude, fonte, precisao_m,
                                    local, observacao, foto_path, pelo_condutor, created_by, secretaria_id)
  values (_id, _viagem_id, _tipo, _quando_ok, _latitude, _longitude, 'gps', _precisao_m,
          nullif(btrim(coalesce(_local, '')), ''), nullif(btrim(coalesce(_observacao, '')), ''),
          _foto_path, true, auth.uid(), _secretaria);

  if _tipo = 'saida' then
    update public.viagens set status = 'em_andamento', saida_em = _quando_ok, updated_at = now() where id = _viagem_id;
  elsif _tipo = 'retorno' then
    update public.viagens set status = 'concluida', chegada_em = _quando_ok, updated_at = now() where id = _viagem_id;
  end if;
  return _id;
end $$;
revoke execute on function public.condutor_registrar_ponto(uuid, uuid, text, timestamptz, double precision, double precision, numeric, text, text, text) from public, anon;
grant execute on function public.condutor_registrar_ponto(uuid, uuid, text, timestamptz, double precision, double precision, numeric, text, text, text) to authenticated;

notify pgrst, 'reload schema';
