-- Data e hora do cancelamento preenchida automaticamente.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into private.secrets (name, value) values ('cpf_encryption_key', 'chave-de-teste-ci')
on conflict (name) do nothing;
insert into public.demand_types (id, name, category) values ('00000000-0000-0000-0000-00000000c002', 'Serviço Teste Cancelamento', 'patrulha_mecanizada');
insert into public.producers (id, name, cpf) values ('00000000-0000-0000-0000-00000000c001', 'Produtor Teste Cancelamento', '39053344705');
insert into public.services (id, producer_id, demand_type_id, scheduled_date, status)
values ('00000000-0000-0000-0000-00000000c003', '00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-00000000c002', current_date, 'pending');

select is((select cancelled_at from public.services where id = '00000000-0000-0000-0000-00000000c003'), null, 'ativo não tem data de cancelamento');

update public.services set status = 'cancelled' where id = '00000000-0000-0000-0000-00000000c003';
select isnt((select cancelled_at from public.services where id = '00000000-0000-0000-0000-00000000c003'), null, 'cancelar grava a data e hora');

-- editar outro campo do cancelado não muda a data
update public.services set cancelled_at = '2026-01-01 10:00:00-04' where id = '00000000-0000-0000-0000-00000000c003';
update public.services set status = 'cancelled', cancellation_reason = 'motivo' where id = '00000000-0000-0000-0000-00000000c003';
select is((select cancelled_at from public.services where id = '00000000-0000-0000-0000-00000000c003'), '2026-01-01 10:00:00-04'::timestamptz, 'continua com a data original');

update public.services set status = 'pending' where id = '00000000-0000-0000-0000-00000000c003';
select is((select cancelled_at from public.services where id = '00000000-0000-0000-0000-00000000c003'), null, 'reativar limpa a data');

select * from finish();
rollback;
