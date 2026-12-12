// Motoristas (login que só dirige — Frota etapa 3b).
// Lista por consulta direta (admin lê user_roles; todos leem profiles), como os
// operadores. Criar/ativar passa pela função manage-users. Ao criar, o motorista
// já vira um CONDUTOR ligado ao login, para aparecer nas viagens.
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { friendlyDbError } from '@/lib/dbErrors';

const FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/manage-users`;

export interface Motorista { id: string; name: string; email: string; is_active: boolean; condutor: string | null }

async function chamar(method: 'POST' | 'PUT', body: unknown) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Sessão expirada. Entre novamente.');
  const r = await fetch(FUNCTION_URL, {
    method, headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Falha na operação');
  return data;
}

export function useMotoristas() {
  return useQuery({
    queryKey: ['motoristas'],
    queryFn: async () => {
      const { data: roles, error } = await supabase.from('user_roles')
        .select('user_id, is_active').eq('role', 'motorista' as any);
      if (error) throw error;
      const ids = (roles ?? []).map((r: any) => r.user_id);
      if (ids.length === 0) return [] as Motorista[];
      const [{ data: profs }, { data: conds }] = await Promise.all([
        supabase.from('profiles').select('id, name, email').in('id', ids),
        supabase.from('condutores').select('name, operator_id').in('operator_id', ids),
      ]);
      const p = new Map((profs ?? []).map((x: any) => [x.id, x]));
      const c = new Map((conds ?? []).map((x: any) => [x.operator_id, x.name]));
      return (roles ?? []).map((r: any) => ({
        id: r.user_id, name: p.get(r.user_id)?.name || 'Sem nome', email: p.get(r.user_id)?.email || '',
        is_active: r.is_active, condutor: c.get(r.user_id) ?? null,
      })).sort((a, b) => a.name.localeCompare(b.name)) as Motorista[];
    },
  });
}

export function useCriarMotorista() {
  const qc = useQueryClient(); const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ name, email, password }: { name: string; email: string; password: string }) => {
      const r = await chamar('POST', { name, email, password, role: 'motorista' });
      const id = r?.user?.id as string | undefined;
      if (id) {
        // Já cria o condutor ligado ao login (CNH etc. se completa em Frota → Condutores).
        const { error } = await supabase.from('condutores').insert({ name, operator_id: id });
        if (error) throw new Error('Login criado, mas não foi possível criar o condutor: ' + friendlyDbError(error));
      }
      return r;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['motoristas'] }); qc.invalidateQueries({ queryKey: ['condutores'] });
      toast({ title: 'Motorista criado!', description: 'Já aparece em Frota → Condutores para as viagens.' });
    },
    onError: (e: Error) => toast({ title: 'Erro ao criar motorista', description: friendlyDbError(e), variant: 'destructive' }),
  });
}

export function useAtivarMotorista() {
  const qc = useQueryClient(); const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ userId, is_active }: { userId: string; is_active: boolean }) => chamar('PUT', { userId, is_active }),
    onSuccess: (_d, v) => { qc.invalidateQueries({ queryKey: ['motoristas'] }); toast({ title: v.is_active ? 'Motorista ativado' : 'Motorista desativado' }); },
    onError: (e: Error) => toast({ title: 'Erro ao atualizar motorista', description: friendlyDbError(e), variant: 'destructive' }),
  });
}
