import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { friendlyDbError } from '@/lib/dbErrors';
import { fetchAllRows } from '@/lib/fetchAll';

// ─── tipos ───────────────────────────────────────────────────────────────────
export interface Condutor {
  id: string; name: string; cpf: string | null; matricula: string | null;
  cnh_numero: string | null; cnh_categoria: string | null; cnh_validade: string | null;
  telefone: string | null; operator_id: string | null; is_active: boolean;
}
export interface Termo {
  id: string; machinery_id: string; condutor_id: string; data_inicio: string | null;
  data_fim: string | null; observacao: string | null; file_path: string | null;
  origem: string | null; destino: string | null;
  machinery?: { name: string; patrimony_number: string } | null;
  condutores?: { name: string } | null;
}
export interface Viagem {
  id: string; machinery_id: string; condutor_id: string | null; termo_id: string | null;
  origem: string | null; destino: string | null;
  nad: string | null; finalidade: string | null; data_saida: string | null; data_retorno: string | null;
  status: string; observacao: string | null;
  // Etapa 3a: horário previsto, saída/chegada reais, km e aprovação.
  saida_prevista?: string | null; retorno_previsto?: string | null;
  saida_em?: string | null; chegada_em?: string | null;
  km_saida?: number | null; km_chegada?: number | null;
  solicitado_por?: string | null; aprovado_por?: string | null; aprovado_em?: string | null;
  motivo_recusa?: string | null;
  machinery?: { name: string; patrimony_number: string; placa?: string | null } | null;
  condutores?: { name: string } | null;
}
export interface Multa {
  id: string; machinery_id: string; condutor_id: string | null; viagem_id: string | null; termo_id: string | null;
  data: string | null; horario: string | null; local: string | null; placa: string | null;
  auto_infracao: string | null; orgao_autuador: string | null; infracao: string | null;
  valor: number | null; pontos: number | null; condutor_identificado: boolean;
  data_limite_recurso: string | null; status: string; observacao: string | null; file_path: string | null;
  machinery?: { name: string; patrimony_number: string } | null;
  condutores?: { name: string } | null;
  viagens?: { origem: string | null; destino: string | null; nad: string | null } | null;
}

export const MULTA_STATUS: { value: string; label: string }[] = [
  { value: 'pendente', label: 'Pendente' },
  { value: 'condutor_identificado', label: 'Condutor identificado' },
  { value: 'em_recurso', label: 'Em recurso' },
  { value: 'vencida', label: 'Vencida' },
  { value: 'paga', label: 'Paga' },
  { value: 'cancelada', label: 'Cancelada' },
];
export const VIAGEM_STATUS: { value: string; label: string }[] = [
  { value: 'solicitada', label: 'Pedido' },
  { value: 'programada', label: 'Aprovada' },
  { value: 'em_andamento', label: 'Em viagem' },
  { value: 'concluida', label: 'Concluída' },
  { value: 'recusada', label: 'Recusada' },
  { value: 'cancelada', label: 'Cancelada' },
];
export const multaStatusLabel = (v: string) => MULTA_STATUS.find((s) => s.value === v)?.label || v;
export const viagemStatusLabel = (v: string) => VIAGEM_STATUS.find((s) => s.value === v)?.label || v;

/** Rótulo de termo para seletores: "Condutor — Veículo · Origem → Destino". */
export function termoLabel(t: Termo) {
  const trajeto = t.origem || t.destino ? ` · ${t.origem || '?'} → ${t.destino || '?'}` : '';
  return `${t.condutores?.name || 'condutor'} — ${t.machinery?.name || 'veículo'}${trajeto}`;
}

// ─── CONDUTORES ──────────────────────────────────────────────────────────────
export function useCondutores() {
  return useQuery({
    queryKey: ['condutores'],
    queryFn: async () => {
      const { data, error } = await supabase.from('condutores')
        .select('id, name, cpf, matricula, cnh_numero, cnh_categoria, cnh_validade, telefone, operator_id, is_active')
        .order('name');
      if (error) throw error;
      return (data ?? []) as Condutor[];
    },
  });
}
export function useSaveCondutor() {
  const { toast } = useToast(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async (item: Partial<Condutor> & { id?: string }) => {
      const payload: any = { ...item };
      if (item.id) {
        const { id, ...rest } = payload;
        const { error } = await supabase.from('condutores').update({ ...rest, updated_at: new Date().toISOString() }).eq('id', id);
        if (error) throw error;
      } else {
        const { data: auth } = await supabase.auth.getUser();
        void auth;
        const { error } = await supabase.from('condutores').insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['condutores'] }); qc.invalidateQueries({ queryKey: ['transito_cnh'] }); toast({ title: 'Condutor salvo!' }); },
    onError: (e: Error) => toast({ title: 'Erro ao salvar condutor', description: friendlyDbError(e), variant: 'destructive' }),
  });
}
export function useDeleteCondutor() {
  const { toast } = useToast(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from('condutores').delete().eq('id', id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['condutores'] }); toast({ title: 'Condutor removido.' }); },
    onError: (e: Error) => toast({ title: 'Erro ao remover condutor', description: friendlyDbError(e), variant: 'destructive' }),
  });
}

// ─── TERMOS ──────────────────────────────────────────────────────────────────
export function useTermos() {
  return useQuery({
    queryKey: ['termos'],
    queryFn: async () => {
      const { data, error } = await supabase.from('termos_responsabilidade')
        .select('id, machinery_id, condutor_id, data_inicio, data_fim, observacao, file_path, origem, destino, machinery(name, patrimony_number), condutores(name)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as any as Termo[];
    },
  });
}
export function useSaveTermo() {
  const { toast } = useToast(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async (item: any) => {
      if (item.id) { const { id, ...rest } = item; const { error } = await supabase.from('termos_responsabilidade').update({ ...rest, updated_at: new Date().toISOString() }).eq('id', id); if (error) throw error; }
      else { const { data: auth } = await supabase.auth.getUser(); const { error } = await supabase.from('termos_responsabilidade').insert({ ...item, created_by: auth?.user?.id ?? null }); if (error) throw error; }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['termos'] }); toast({ title: 'Termo salvo!' }); },
    onError: (e: Error) => toast({ title: 'Erro ao salvar termo', description: friendlyDbError(e), variant: 'destructive' }),
  });
}
export function useDeleteTermo() {
  const { toast } = useToast(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from('termos_responsabilidade').delete().eq('id', id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['termos'] }); toast({ title: 'Termo removido.' }); },
    onError: (e: Error) => toast({ title: 'Erro ao remover termo', description: friendlyDbError(e), variant: 'destructive' }),
  });
}

// ─── VIAGENS ─────────────────────────────────────────────────────────────────
export function useViagens() {
  return useQuery({
    queryKey: ['viagens'],
    queryFn: async () => {
      // Em lotes: o Supabase devolve no máximo 1000 linhas por consulta.
      const data = await fetchAllRows<any>(() => supabase.from('viagens')
        .select('id, machinery_id, condutor_id, termo_id, origem, destino, nad, finalidade, data_saida, data_retorno, status, observacao, saida_prevista, retorno_previsto, saida_em, chegada_em, km_saida, km_chegada, solicitado_por, aprovado_por, aprovado_em, motivo_recusa, machinery(name, patrimony_number, placa), condutores(name)')
        .order('data_saida', { ascending: false, nullsFirst: false })
        .order('id', { ascending: true }));
      return data as Viagem[];
    },
  });
}
export function useSaveViagem() {
  const { toast } = useToast(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async (item: any) => {
      if (item.id) { const { id, ...rest } = item; const { error } = await supabase.from('viagens').update({ ...rest, updated_at: new Date().toISOString() }).eq('id', id); if (error) throw error; }
      else { const { data: auth } = await supabase.auth.getUser(); const { error } = await supabase.from('viagens').insert({ ...item, created_by: auth?.user?.id ?? null }); if (error) throw error; }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['viagens'] }); toast({ title: 'Viagem salva!' }); },
    onError: (e: Error) => toast({ title: 'Erro ao salvar viagem', description: friendlyDbError(e), variant: 'destructive' }),
  });
}
/** Um passo do fluxo (aprovar, recusar, saída, chegada, cancelar, ajustar km) com mensagem própria. */
export function useAcaoViagem() {
  const { toast } = useToast(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Record<string, unknown>; msg: string }) => {
      const { error } = await supabase.from('viagens').update({ ...patch, updated_at: new Date().toISOString() } as any).eq('id', id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => { qc.invalidateQueries({ queryKey: ['viagens'] }); toast({ title: v.msg }); },
    onError: (e: Error) => toast({ title: 'Não foi possível concluir', description: friendlyDbError(e), variant: 'destructive' }),
  });
}

export function useDeleteViagem() {
  const { toast } = useToast(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from('viagens').delete().eq('id', id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['viagens'] }); toast({ title: 'Viagem removida.' }); },
    onError: (e: Error) => toast({ title: 'Erro ao remover viagem', description: friendlyDbError(e), variant: 'destructive' }),
  });
}

// ─── MULTAS ──────────────────────────────────────────────────────────────────
export function useMultas() {
  return useQuery({
    queryKey: ['multas'],
    queryFn: async () => {
      const { data, error } = await supabase.from('multas')
        .select('*, machinery(name, patrimony_number), condutores(name), viagens(origem, destino, nad)')
        .order('data', { ascending: false, nullsFirst: false });
      if (error) throw error;
      return (data ?? []) as any as Multa[];
    },
  });
}
export function useSaveMulta() {
  const { toast } = useToast(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async (item: any) => {
      if (item.id) { const { id, ...rest } = item; const { error } = await supabase.from('multas').update({ ...rest, updated_at: new Date().toISOString() }).eq('id', id); if (error) throw error; }
      else { const { data: auth } = await supabase.auth.getUser(); const { error } = await supabase.from('multas').insert({ ...item, created_by: auth?.user?.id ?? null }); if (error) throw error; }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['multas'] }); toast({ title: 'Multa salva!' }); },
    onError: (e: Error) => toast({ title: 'Erro ao salvar multa', description: friendlyDbError(e), variant: 'destructive' }),
  });
}
export function useDeleteMulta() {
  const { toast } = useToast(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from('multas').delete().eq('id', id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['multas'] }); toast({ title: 'Multa removida.' }); },
    onError: (e: Error) => toast({ title: 'Erro ao remover multa', description: friendlyDbError(e), variant: 'destructive' }),
  });
}

// ── Trajeto da viagem: saída → paradas → destino → retorno (cada um com ponto no mapa) ──
export type TipoPonto = 'saida' | 'parada' | 'destino' | 'retorno';
export interface ViagemPonto {
  id: string; viagem_id: string; tipo: TipoPonto; registrado_em: string;
  latitude: number; longitude: number; fonte: 'gps' | 'mapa'; precisao_m: number | null;
  local: string | null; km: number | null; observacao: string | null;
  foto_path?: string | null; pelo_condutor?: boolean;
}
export function useViagemPontos() {
  return useQuery({
    queryKey: ['viagens', 'pontos'],
    queryFn: async () => {
      const data = await fetchAllRows<any>(() => supabase.from('viagem_pontos')
        .select('id, viagem_id, tipo, registrado_em, latitude, longitude, fonte, precisao_m, local, km, observacao, foto_path, pelo_condutor')
        .order('registrado_em', { ascending: true })
        .order('id', { ascending: true }));
      return data as ViagemPonto[];
    },
  });
}
export interface NovoPonto {
  viagem_id: string; tipo: TipoPonto; quando: string; latitude: number; longitude: number;
  fonte: 'gps' | 'mapa'; local?: string | null; km?: number | null; observacao?: string | null;
}
/** Grava o ponto e, na saída/retorno, muda a situação da viagem — tudo de uma vez no banco. */
export function useRegistrarPonto() {
  const { toast } = useToast(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: NovoPonto & { msg: string }) => {
      const { error } = await supabase.rpc('registrar_ponto_viagem', {
        _viagem_id: p.viagem_id, _tipo: p.tipo, _quando: p.quando, _latitude: p.latitude, _longitude: p.longitude,
        _fonte: p.fonte, _local: p.local ?? null, _km: p.km ?? null, _observacao: p.observacao ?? null,
      });
      if (error) throw error;
    },
    onSuccess: (_d, p) => { qc.invalidateQueries({ queryKey: ['viagens'] }); toast({ title: p.msg }); },
    onError: (e: Error) => toast({ title: 'Não foi possível registrar', description: friendlyDbError(e), variant: 'destructive' }),
  });
}
export function useApagarPonto() {
  const { toast } = useToast(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from('viagem_pontos').delete().eq('id', id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['viagens'] }); toast({ title: 'Ponto removido.' }); },
    onError: (e: Error) => toast({ title: 'Erro ao remover ponto', description: friendlyDbError(e), variant: 'destructive' }),
  });
}
