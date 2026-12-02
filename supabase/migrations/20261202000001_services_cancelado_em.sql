-- ============================================================================
-- Atendimentos: data e hora do CANCELAMENTO (services.cancelled_at)
--  * Preenchida automaticamente quando o status passa para 'cancelled';
--    limpa se o atendimento for reativado.
--  * Cancelados antigos: preenchidos com o registro de auditoria (última vez
--    em que o status passou para 'cancelled'). Sem auditoria → fica vazio.
-- Não altera nenhum outro campo nem fluxo (operador offline intocado).
-- ============================================================================

ALTER TABLE public.services ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;

CREATE OR REPLACE FUNCTION public.trg_services_cancelado_em()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public AS $$
BEGIN
  IF NEW.status = 'cancelled' THEN
    IF TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'cancelled' THEN
      NEW.cancelled_at := COALESCE(NEW.cancelled_at, now());
    ELSE
      NEW.cancelled_at := COALESCE(NEW.cancelled_at, OLD.cancelled_at);
    END IF;
  ELSE
    NEW.cancelled_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS services_cancelado_em_trigger ON public.services;
CREATE TRIGGER services_cancelado_em_trigger
  BEFORE INSERT OR UPDATE OF status, cancelled_at ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.trg_services_cancelado_em();

-- Cancelados antigos: data pela auditoria
UPDATE public.services s
   SET cancelled_at = a.quando
  FROM (
    SELECT DISTINCT ON (record_id) record_id, changed_at AS quando
      FROM public.audit_log
     WHERE table_name = 'services'
       AND new_data->>'status' = 'cancelled'
       AND COALESCE(old_data->>'status', '') <> 'cancelled'
     ORDER BY record_id, changed_at DESC
  ) a
 WHERE s.id = a.record_id
   AND s.status = 'cancelled'
   AND s.cancelled_at IS NULL;

NOTIFY pgrst, 'reload schema';
