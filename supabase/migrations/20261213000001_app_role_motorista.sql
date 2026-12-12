-- Frota etapa 3b: novo tipo de usuário "motorista".
-- Só registra as etapas das viagens em que é o condutor (pelo celular).
-- Fica em arquivo separado: um valor novo de enum só pode ser usado depois
-- que a mudança é gravada. Nenhuma regra existente muda: as permissões atuais
-- olham só 'admin' e 'operator', então o motorista não enxerga nada além do
-- que a migração seguinte libera.
alter type public.app_role add value if not exists 'motorista';
