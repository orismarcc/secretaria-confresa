import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { friendlyDbError } from '@/lib/dbErrors';
import { Sentry } from '@/lib/sentry';
import { fetchAllRows } from '@/lib/fetchAll';

/**
 * CPFs dos produtores (só admin; a coluna é revogada no cliente), em lotes.
 * Como antes, falha/sem permissão = lista vazia (não quebra a tela).
 */
export async function fetchProducerCpfs(): Promise<{ id: string; cpf: string | null }[]> {
  try {
    return await fetchAllRows<{ id: string; cpf: string | null }>(() =>
      (supabase as any).rpc('admin_producer_cpfs').order('id', { ascending: true }));
  } catch {
    return [];
  }
}

// ============= SCHEMA-RESILIENCE HELPER =============
/**
 * Extracts the offending column name from a Supabase / PostgREST error.
 * Handles two patterns:
 *   1. "Could not find the 'column_name' column of 'table' in the schema cache"
 *   2. column "column_name" of relation "table" does not exist
 */
function extractMissingColumn(message: string): string | null {
  const cacheMatch = message.match(/find the '(\w+)' column/);
  if (cacheMatch) return cacheMatch[1];
  const pgMatch = message.match(/column "(\w+)" of relation/);
  if (pgMatch) return pgMatch[1];
  return null;
}

/**
 * Retries a Supabase call, automatically dropping any column that the DB
 * reports as missing (schema cache out of sync with the code).
 * Up to MAX_RETRIES columns can be stripped before giving up.
 *
 * @param callFn   - receives the (possibly reduced) payload and returns { data, error }
 * @param payload  - initial key/value object to pass to the DB call
 * @param onSkip   - optional callback called with each stripped column name
 */
async function withMissingColumnRetry<T>(
  // PromiseLike: os builders do supabase-js são "thenables" (await funciona igual).
  callFn: (payload: Record<string, unknown>) => PromiseLike<{ data: T | null; error: { message: string } | null }>,
  payload: Record<string, unknown>,
  onSkip?: (column: string) => void,
): Promise<T> {
  const MAX_RETRIES = 8;
  let current = { ...payload };

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const { data, error } = await callFn(current);
    if (!error) return data as T;

    const missing = extractMissingColumn(error.message);
    if (missing && missing in current) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { [missing]: _dropped, ...rest } = current;
      current = rest;
      onSkip?.(missing);
      continue; // retry without the missing column
    }

    // Not a missing-column error — re-throw as a proper Error
    throw new Error(error.message);
  }

  throw new Error('Máximo de tentativas atingido ao tentar salvar o registro.');
}

// ============= DEMAND TYPES =============
export function useDemandTypes() {
  return useQuery({
    queryKey: ['demand_types'],
    queryFn: async () => {
      // Try ordering by category first; fall back to name-only if the column
      // doesn't exist yet (schema cache lag before migration runs).
      const { data, error } = await supabase
        .from('demand_types')
        .select('*')
        .order('category', { nullsFirst: false })
        .order('name');

      if (error) {
        if (error.message.includes('category')) {
          // category column not yet present — return results ordered by name only
          const fallback = await supabase
            .from('demand_types')
            .select('*')
            .order('name');
          if (fallback.error) throw fallback.error;
          return fallback.data;
        }
        throw error;
      }
      return data;
    },
  });
}

export function useCreateDemandType() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ name, description, category, operation_type }: { name: string; description?: string; category?: string | null; operation_type?: string | null }) => {
      const payload: Record<string, unknown> = { name, description, category, operation_type };
      const result = await withMissingColumnRetry(
        (p) => supabase.from('demand_types').insert(p as any).select().single(),
        payload,
      );
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['demand_types'] });
      toast({ title: 'Tipo de demanda criado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao criar tipo de demanda', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useUpdateDemandType() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; name?: string; description?: string; is_active?: boolean; category?: string | null; operation_type?: string | null }) => {
      const result = await withMissingColumnRetry(
        (p) => supabase.from('demand_types').update(p).eq('id', id).select().single(),
        updates as Record<string, unknown>,
      );
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['demand_types'] });
      toast({ title: 'Tipo de demanda atualizado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao atualizar tipo de demanda', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteDemandType() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('demand_types').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['demand_types'] });
      toast({ title: 'Tipo de demanda removido!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover tipo de demanda', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

// ============= SETTLEMENTS =============
export function useSettlements() {
  return useQuery({
    queryKey: ['settlements'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('settlements')
        .select('*')
        .order('name');
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateSettlement() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ name }: { name: string }) => {
      const { data, error } = await supabase
        .from('settlements')
        .insert({ name })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settlements'] });
      toast({ title: 'Assentamento criado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao criar assentamento', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

// ============= GLEBAS (subdivisões de assentamentos) =============
export function useGlebas() {
  return useQuery({
    queryKey: ['glebas'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('glebas')
        .select('*')
        .order('name');
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateGleba() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ name, settlement_id }: { name: string; settlement_id: string }) => {
      const { data, error } = await supabase
        .from('glebas')
        .insert({ name, settlement_id })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['glebas'] });
      toast({ title: 'Gleba criada!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao criar gleba', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useUpdateGleba() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const { data, error } = await supabase
        .from('glebas')
        .update({ name })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['glebas'] });
      toast({ title: 'Gleba atualizada!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao atualizar gleba', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteGleba() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('glebas').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['glebas'] });
      toast({ title: 'Gleba removida!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover gleba', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useUpdateSettlement() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const { data, error } = await supabase
        .from('settlements')
        .update({ name })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settlements'] });
      toast({ title: 'Assentamento atualizado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao atualizar assentamento', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteSettlement() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('settlements').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settlements'] });
      // M-08: invalidar caches que fazem join com settlements
      queryClient.invalidateQueries({ queryKey: ['locations'] });
      queryClient.invalidateQueries({ queryKey: ['producers'] });
      queryClient.invalidateQueries({ queryKey: ['services'] });
      queryClient.invalidateQueries({ queryKey: ['deliveries'] });
      toast({ title: 'Assentamento removido!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover assentamento', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

// ============= LOCATIONS =============
export function useLocations() {
  return useQuery({
    queryKey: ['locations'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('locations')
        .select('*, settlements(name)')
        .order('name');
      if (error) throw error;
      return data;
    },
  });
}

export function useLocationsBySettlement(settlementId: string | null) {
  return useQuery({
    queryKey: ['locations', 'settlement', settlementId],
    queryFn: async () => {
      if (!settlementId) return [];
      const { data, error } = await supabase
        .from('locations')
        .select('*')
        .eq('settlement_id', settlementId)
        .order('name');
      if (error) throw error;
      return data;
    },
    enabled: !!settlementId,
  });
}

export function useCreateLocation() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ name, settlement_id }: { name: string; settlement_id: string }) => {
      const { data, error } = await supabase
        .from('locations')
        .insert({ name, settlement_id })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['locations'] });
      toast({ title: 'Localidade criada!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao criar localidade', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useUpdateLocation() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, name, settlement_id }: { id: string; name: string; settlement_id: string }) => {
      const { data, error } = await supabase
        .from('locations')
        .update({ name, settlement_id })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['locations'] });
      toast({ title: 'Localidade atualizada!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao atualizar localidade', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteLocation() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('locations').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['locations'] });
      // M-08: invalidar caches que fazem join com locations
      queryClient.invalidateQueries({ queryKey: ['producers'] });
      queryClient.invalidateQueries({ queryKey: ['services'] });
      toast({ title: 'Localidade removida!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover localidade', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

// ============= PRODUCERS =============
export function useProducers() {
  return useQuery({
    queryKey: ['producers'],
    queryFn: async () => {
      // A coluna cpf de producers é revogada no cliente (só admin lê, via função
      // admin_producer_cpfs). Selecionamos colunas explícitas (sem cpf) e, para
      // admins, reanexamos o cpf — o restante do app continua lendo p.cpf normal.
      // Em lotes: acima de 1000 linhas o Supabase corta sem avisar.
      const rows = await fetchAllRows<any>(() => supabase
        .from('producers')
        .select('id, name, phone, settlement_id, location_id, property_name, property_size, dap_cap, created_at, location_name, latitude, longitude, caf, updated_at, gleba_id, settlements(name), locations(name), glebas(name), producer_demands(demand_type_id)')
        .order('name')
        .order('id', { ascending: true }));
      const cpfRows = await fetchProducerCpfs();
      if (cpfRows.length) {
        const cpfById = new Map<string, string | null>(cpfRows.map((r: any) => [r.id, r.cpf ?? null]));
        rows.forEach((p) => { p.cpf = cpfById.get(p.id) ?? null; });
      }
      return rows;
    },
  });
}

// Get producer demands
export function useProducerDemands(producerId: string | undefined) {
  return useQuery({
    queryKey: ['producer_demands', producerId],
    queryFn: async () => {
      if (!producerId) return [];
      const { data, error } = await supabase
        .from('producer_demands')
        .select('demand_type_id')
        .eq('producer_id', producerId);
      if (error) throw error;
      return data.map(d => d.demand_type_id);
    },
    enabled: !!producerId,
  });
}

export function useCreateProducer() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (producer: {
      name: string;
      cpf: string;
      phone?: string;
      settlement_id?: string;
      gleba_id?: string | null;
      location_id?: string;
      location_name?: string;
      property_name?: string;
      property_size?: number;
      dap_cap?: string;
      latitude?: number | null;
      longitude?: number | null;
      caf?: string | null;
      demandTypeIds?: string[];
    }) => {
      const { demandTypeIds, ...producerData } = producer;

      const { data, error } = await supabase
        .from('producers')
        .insert(producerData)
        .select('id')
        .single();
      if (error) {
        // CPF/CNPJ duplicado (UNIQUE producers_cpf_key) → mensagem clara
        if ((error as any).code === '23505' || /producers_cpf_key|duplicate key/i.test(error.message)) {
          throw new Error('Já existe um produtor cadastrado com este CPF/CNPJ. Use a busca para localizá-lo.');
        }
        throw error;
      }

      // Insert producer demands if provided
      if (demandTypeIds && demandTypeIds.length > 0) {
        const demands = demandTypeIds.map(demandTypeId => ({
          producer_id: data.id,
          demand_type_id: demandTypeId,
        }));
        const { error: demandError } = await supabase
          .from('producer_demands')
          .insert(demands);
        if (demandError) {
          // A-01: compensate — roll back the producer row so we don't leave
          // an orphan producer with no demands.
          await supabase.from('producers').delete().eq('id', data.id);
          throw new Error(`Erro ao salvar tipos de demanda: ${demandError.message}`);
        }
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['producers'] });
      queryClient.invalidateQueries({ queryKey: ['producer_demands'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard_stats'] });
      toast({ title: 'Produtor cadastrado!' });
    },
    onError: (error: Error) => {
      Sentry.captureException(error, { tags: { op: 'create_producer' } });
      toast({ title: 'Erro ao cadastrar produtor', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useUpdateProducer() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, demandTypeIds, ...updates }: { id: string; demandTypeIds?: string[]; [key: string]: unknown }) => {
      const { data, error } = await supabase
        .from('producers')
        .update(updates)
        .eq('id', id)
        .select('id')
        .single();
      if (error) {
        if ((error as any).code === '23505' || /producers_cpf_key|duplicate key/i.test(error.message)) {
          throw new Error('Já existe outro produtor com este CPF/CNPJ.');
        }
        throw error;
      }

      // Update producer demands if provided
      if (demandTypeIds !== undefined) {
        // Snapshot current demands for compensating restore
        const { data: existingDemands } = await supabase
          .from('producer_demands')
          .select('demand_type_id')
          .eq('producer_id', id);

        // Delete existing demands
        const { error: delDemandErr } = await supabase
          .from('producer_demands')
          .delete()
          .eq('producer_id', id);
        if (delDemandErr) throw delDemandErr;

        // Insert new demands
        if (demandTypeIds.length > 0) {
          const demands = demandTypeIds.map(demandTypeId => ({
            producer_id: id,
            demand_type_id: demandTypeId,
          }));
          const { error: demandError } = await supabase
            .from('producer_demands')
            .insert(demands);
          if (demandError) {
            // Compensate: restore previous demands
            if (existingDemands && existingDemands.length > 0) {
              await supabase.from('producer_demands').insert(
                existingDemands.map((d) => ({ producer_id: id, demand_type_id: d.demand_type_id })),
              );
            }
            throw demandError;
          }
        }
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['producers'] });
      queryClient.invalidateQueries({ queryKey: ['producer_demands'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard_stats'] });
      toast({ title: 'Produtor atualizado!' });
    },
    onError: (error: Error) => {
      Sentry.captureException(error, { tags: { op: 'update_producer' } });
      toast({ title: 'Erro ao atualizar produtor', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteProducer() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      // A-02: checar erro do delete de demands antes de deletar o produtor
      // — evita produtor deletado com demands órfãs
      const { error: demandErr } = await supabase.from('producer_demands').delete().eq('producer_id', id);
      if (demandErr) throw new Error(`Erro ao remover vínculos do produtor: ${demandErr.message}`);
      const { error } = await supabase.from('producers').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['producers'] });
      queryClient.invalidateQueries({ queryKey: ['producer_demands'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard_stats'] });
      toast({ title: 'Produtor removido!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover produtor', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteProducers() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { error: demandErr } = await supabase.from('producer_demands').delete().in('producer_id', ids);
      if (demandErr) throw new Error(`Erro ao remover vínculos dos produtores: ${demandErr.message}`);
      const { error } = await supabase.from('producers').delete().in('id', ids);
      if (error) throw error;
    },
    onSuccess: (_data, ids) => {
      queryClient.invalidateQueries({ queryKey: ['producers'] });
      queryClient.invalidateQueries({ queryKey: ['producer_demands'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard_stats'] });
      toast({ title: `${ids.length} produtor(es) removido(s)!` });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover produtores', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

// ============= SERVICES =============
export function useServices() {
  return useQuery({
    queryKey: ['services'],
    queryFn: async () => {
      // Em lotes: acima de 1000 linhas o Supabase corta sem avisar.
      const data = await fetchAllRows<any>(() => supabase
        .from('services')
        .select(`*, producers(name, phone, location_name, latitude, longitude, gleba_id, glebas(name)), demand_types(name), settlements(name), locations(name), machinery(name, patrimony_number), profiles!created_by(name), operador:profiles!operator_id(name), responsible_technicians(name), ${PROPERTY_EMBED}`)
        .order('created_at', { ascending: false })
        .order('id', { ascending: true }));
      return applyPropertyOverlay(data);
    },
  });
}

// ============= PROPRIEDADES DO PRODUTOR =============
// A propriedade PRINCIPAL continua no cadastro do produtor; as ADICIONAIS ficam
// em producer_properties. Atendimento com property_id é de uma propriedade
// adicional: nas consultas de atendimentos, os dados de local dessa propriedade
// (localidade, coordenadas, gleba) substituem os do produtor em `producers`, de
// modo que mapa, filtros de gleba e restrições do operador usem o lugar certo.
const PROPERTY_EMBED = 'property:producer_properties(name, settlement_id, location_name, latitude, longitude, gleba_id, glebas(name))';

function applyPropertyOverlay<T>(rows: T[] | null): T[] {
  return (rows ?? []).map((r: any) => {
    const prop = r?.property;
    if (!prop || !r.producers) return r;
    return {
      ...r,
      producers: {
        ...r.producers,
        location_name: prop.location_name ?? null,
        latitude: prop.latitude ?? null,
        longitude: prop.longitude ?? null,
        gleba_id: prop.gleba_id ?? null,
        ...('glebas' in r.producers ? { glebas: prop.glebas ?? null } : {}),
      },
    };
  });
}

export interface ProducerProperty {
  id: string;
  producer_id: string;
  name: string | null;
  settlement_id: string;
  gleba_id: string | null;
  location_name: string | null;
  latitude: number | null;
  longitude: number | null;
}

const PROPERTY_COLUMNS = 'id, producer_id, name, settlement_id, gleba_id, location_name, latitude, longitude';

/** Propriedades adicionais de todos os produtores (para o formulário de atendimento). */
export function useAllProducerProperties() {
  return useQuery({
    queryKey: ['producer_properties'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('producer_properties' as any)
        .select(PROPERTY_COLUMNS)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as ProducerProperty[];
    },
  });
}

export function useSaveProducerProperty() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (item: Omit<ProducerProperty, 'id'> & { id?: string }) => {
      const { id, ...rest } = item;
      const { error } = id
        ? await supabase.from('producer_properties' as any).update(rest).eq('id', id)
        : await supabase.from('producer_properties' as any).insert(rest);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['producer_properties'] });
      queryClient.invalidateQueries({ queryKey: ['services'] });
      toast({ title: 'Propriedade salva!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao salvar propriedade', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteProducerProperty() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('producer_properties' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['producer_properties'] });
      toast({ title: 'Propriedade removida.' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover propriedade', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

const PENDING_CACHE_KEY = 'op:pending-services';

export function usePendingServices() {
  return useQuery({
    queryKey: ['services', 'pending'],
    queryFn: async () => {
      const { data: rawData, error } = await supabase
        .from('services')
        .select(`*, producers(name, phone, location_name, latitude, longitude, gleba_id), demand_types(name, category), settlements(name), locations(name), profiles!operator_id(name), ${PROPERTY_EMBED}`)
        // exclui finalizados E cancelados — só atendimentos em aberto entram na fila
        .not('status', 'in', '("completed","cancelled")')
        .order('position', { ascending: true, nullsFirst: false }) // B-05: explicit NULLS LAST
        .order('scheduled_date', { ascending: true });
      if (error) throw error;
      const data = applyPropertyOverlay(rawData);
      // Guarda a última lista sincronizada para o operador ver/usar OFFLINE.
      try { localStorage.setItem(PENDING_CACHE_KEY, JSON.stringify({ at: Date.now(), data })); } catch { /* storage cheio/bloqueado */ }
      return data;
    },
    // Semente offline: sem internet, a query fica pausada e mostra esta lista —
    // permitindo iniciar/finalizar em campo. Volta a atualizar ao reconectar.
    initialData: () => {
      try { const c = JSON.parse(localStorage.getItem(PENDING_CACHE_KEY) || 'null'); return c?.data ?? undefined; } catch { return undefined; }
    },
    initialDataUpdatedAt: () => {
      try { const c = JSON.parse(localStorage.getItem(PENDING_CACHE_KEY) || 'null'); return c?.at ?? undefined; } catch { return undefined; }
    },
    gcTime: 1000 * 60 * 60 * 24 * 7, // mantém em memória por até 7 dias
    staleTime: 1000 * 30,
  });
}

// Bulk update service positions via single RPC call
export function useUpdateServicePositions() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (updates: { id: string; position: number }[]) => {
      const { error } = await supabase.rpc('batch_update_service_positions', {
        updates: updates,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      queryClient.invalidateQueries({ queryKey: ['services', 'pending'] });
    },
    onError: (error: Error) => {
      console.error('[useUpdateServicePositions] Falha ao salvar posições:', error.message);
      toast({ title: 'Erro ao salvar ordem dos atendimentos', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useCreateService() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (service: {
      producer_id: string;
      demand_type_id: string;
      settlement_id?: string;
      location_id?: string | null;
      property_id?: string | null;
      scheduled_date: string;
      appointment_date?: string | null;
      completed_at?: string | null;
      purpose?: string;
      notes?: string;
      status?: string;
      priority?: string;
      worked_area?: number | null;
      operator_id?: string | null;
      machinery_id?: string | null;
      dam_issued?: boolean;
      dam_paid?: boolean;
      dam_issued_at?: string | null;
      limestone_quantity?: number | null;
      input_quantity?: number | null;
      fuel_liters?: number | null;
      worked_hours?: number | null;
      dam_paid_at?: string | null;
      dam_receipt_url?: string | null;
      limestone_paid?: boolean;
      limestone_order_url?: string | null;
      loading_order_url?: string | null;
      distance_km?: number | null;
      fuel_consumption_per_km?: number | null;
      responsible_technician_id?: string | null;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      const payload: Record<string, unknown> = { ...service, created_by: user?.id ?? null };
      const skipped: string[] = [];

      const result = await withMissingColumnRetry(
        (p) => supabase.from('services').insert(p as any).select().single(),
        payload,
        (col) => skipped.push(col),
      );

      if (skipped.length > 0) {
        toast({
          title: 'Atenção: campos não salvos',
          description: `Os campos "${skipped.join(', ')}" ainda não existem no banco. Execute a migração pendente no Supabase.`,
          variant: 'destructive',
        });
      }

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard_stats'] });
      toast({ title: 'Atendimento agendado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao agendar atendimento', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useUpdateService() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; [key: string]: unknown }) => {
      const skipped: string[] = [];

      const result = await withMissingColumnRetry(
        (p) => supabase.from('services').update(p).eq('id', id).select().single(),
        updates as Record<string, unknown>,
        (col) => skipped.push(col),
      );

      if (skipped.length > 0) {
        toast({
          title: 'Atenção: campos não salvos',
          description: `Os campos "${skipped.join(', ')}" ainda não existem no banco. Execute a migração pendente no Supabase.`,
          variant: 'destructive',
        });
      }

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard_stats'] });
      toast({ title: 'Atendimento atualizado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao atualizar atendimento', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteService() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('services').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard_stats'] });
      toast({ title: 'Atendimento removido!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover atendimento', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

// ============= COMUNICADO DAM — CONTADOR =============
/** Lê o próximo número que será atribuído (valor atual + 1), só para exibição. */
export function useNextComunicadoNumber() {
  return useQuery({
    queryKey: ['comunicado_dam_counter'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('app_counters')
        .select('value')
        .eq('key', 'comunicado_dam')
        .maybeSingle();
      if (error) throw error;
      return (data?.value ?? 0) + 1;
    },
  });
}

/** Incrementa atomicamente e retorna o número efetivamente atribuído. */
export function useIncrementComunicadoNumber() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('next_comunicado_dam');
      if (error) throw error;
      return data as number;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comunicado_dam_counter'] });
    },
  });
}

// ============= OPERATOR DEMAND-TYPE ACCESS =============
// Restringe quais tipos de serviço um operador enxerga no login.
// Lista vazia = acesso a todos os tipos (retrocompatível).
export function useOperatorDemandTypes(operatorId: string | undefined) {
  return useQuery({
    queryKey: ['operator_demand_types', operatorId],
    queryFn: async () => {
      if (!operatorId) return [] as string[];
      const { data, error } = await supabase
        .from('operator_demand_types')
        .select('demand_type_id')
        .eq('operator_id', operatorId);
      if (error) throw error;
      return (data ?? []).map((r: any) => r.demand_type_id as string);
    },
    enabled: !!operatorId,
  });
}

/** Reatribui o operador de vários atendimentos (por id) para outro operador. */
export function useReassignServicesOperator() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ serviceIds, toOperatorId, maquinas = {} }: {
      serviceIds: string[]; toOperatorId: string;
      /** atendimento → máquina que passa a constar (ausente = mantém a atual). */
      maquinas?: Record<string, string>;
    }) => {
      if (serviceIds.length === 0) return { count: 0, maquinasAlteradas: 0 };
      // Agrupa por máquina de destino ('' = só troca o operador, como antes).
      const grupos = new Map<string, string[]>();
      serviceIds.forEach((id) => {
        const m = maquinas[id] || '';
        grupos.set(m, [...(grupos.get(m) || []), id]);
      });
      // Atualiza em lotes para não estourar o tamanho da URL do PostgREST quando
      // há muitos atendimentos. Se um lote falhar, aborta e propaga o erro.
      const CHUNK = 150;
      for (const [maq, ids] of grupos) {
        for (let i = 0; i < ids.length; i += CHUNK) {
          const slice = ids.slice(i, i + CHUNK);
          const { error } = await supabase
            .from('services')
            .update(maq ? { operator_id: toOperatorId, machinery_id: maq } : { operator_id: toOperatorId })
            .in('id', slice);
          if (error) throw error;
        }
      }
      return { count: serviceIds.length, maquinasAlteradas: serviceIds.filter((id) => maquinas[id]).length };
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      queryClient.invalidateQueries({ queryKey: ['services', 'pending'] });
      toast({
        title: `${res.count} atendimento(s) reatribuído(s).`,
        description: res.maquinasAlteradas ? `Maquinário atualizado em ${res.maquinasAlteradas}.` : undefined,
      });
      queryClient.invalidateQueries({ queryKey: ['custo_maquinas'] });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao reatribuir atendimentos', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

/**
 * Atendimentos SEM operador (operator_id nulo) numa situação: 'active'
 * (cadastrados, não finalizados/cancelados) ou 'completed' (finalizados).
 * Filtra no servidor e pagina — não depende do limite de linhas da lista geral.
 */
export function useUnassignedServices(scope: 'active' | 'completed', enabled: boolean) {
  return useQuery({
    queryKey: ['services', 'unassigned', scope],
    enabled,
    queryFn: async () => {
      const PAGE = 1000;
      const out: any[] = [];
      for (let from = 0; ; from += PAGE) {
        let q = supabase
          .from('services')
          .select(`id, status, scheduled_date, completed_at, settlement_id, demand_type_id, producer_id, producers(name, gleba_id), demand_types(name), settlements(name), ${PROPERTY_EMBED}`)
          .is('operator_id', null);
        q = scope === 'completed'
          ? q.eq('status', 'completed')
          : q.not('status', 'in', '("completed","cancelled")');
        const { data, error } = await q
          .order('scheduled_date', { ascending: false })
          .order('id', { ascending: true })
          .range(from, from + PAGE - 1);
        if (error) throw error;
        out.push(...(data ?? []));
        if (!data || data.length < PAGE) break;
      }
      return applyPropertyOverlay(out);
    },
  });
}

/** Mapa operador → tipos de serviço liberados (para o auto-preenchimento). */
export function useOperatorDemandTypesMap() {
  return useQuery({
    queryKey: ['operator_demand_types', 'all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('operator_demand_types')
        .select('operator_id, demand_type_id');
      if (error) throw error;
      const map: Record<string, string[]> = {};
      (data ?? []).forEach((r: any) => {
        (map[r.operator_id] = map[r.operator_id] || []).push(r.demand_type_id);
      });
      return map;
    },
  });
}

export function useSetOperatorDemandTypes() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ operatorId, demandTypeIds }: { operatorId: string; demandTypeIds: string[] }) => {
      // Snapshot para rollback compensatório
      const { data: existing } = await supabase
        .from('operator_demand_types')
        .select('demand_type_id')
        .eq('operator_id', operatorId);

      const { error: delErr } = await supabase
        .from('operator_demand_types')
        .delete()
        .eq('operator_id', operatorId);
      if (delErr) throw delErr;

      if (demandTypeIds.length > 0) {
        const rows = demandTypeIds.map((id) => ({ operator_id: operatorId, demand_type_id: id }));
        const { error: insErr } = await supabase.from('operator_demand_types').insert(rows);
        if (insErr) {
          // Restaura o estado anterior
          if (existing && existing.length > 0) {
            await supabase.from('operator_demand_types').insert(
              existing.map((e: any) => ({ operator_id: operatorId, demand_type_id: e.demand_type_id })),
            );
          }
          throw insErr;
        }
      }
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['operator_demand_types', variables.operatorId] });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao salvar acessos do operador', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

// ============= OPERATOR SETTLEMENT ACCESS =============
// Restringe quais assentamentos um operador enxerga/opera.
// Lista vazia = acesso a todos os assentamentos (retrocompatível).
/** Mapa operador → assentamentos liberados (para auto-preencher no atendimento). */
export function useOperatorSettlementsMap() {
  return useQuery({
    queryKey: ['operator_settlements', 'all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('operator_settlements')
        .select('operator_id, settlement_id');
      if (error) throw error;
      const map: Record<string, string[]> = {};
      (data ?? []).forEach((r: any) => {
        (map[r.operator_id] = map[r.operator_id] || []).push(r.settlement_id);
      });
      return map;
    },
  });
}

export function useOperatorSettlements(operatorId: string | undefined) {
  return useQuery({
    queryKey: ['operator_settlements', operatorId],
    queryFn: async () => {
      if (!operatorId) return [] as string[];
      const { data, error } = await supabase
        .from('operator_settlements')
        .select('settlement_id')
        .eq('operator_id', operatorId);
      if (error) throw error;
      return (data ?? []).map((r: any) => r.settlement_id as string);
    },
    enabled: !!operatorId,
  });
}

export function useSetOperatorSettlements() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ operatorId, settlementIds }: { operatorId: string; settlementIds: string[] }) => {
      // Snapshot para rollback compensatório
      const { data: existing } = await supabase
        .from('operator_settlements')
        .select('settlement_id')
        .eq('operator_id', operatorId);

      const { error: delErr } = await supabase
        .from('operator_settlements')
        .delete()
        .eq('operator_id', operatorId);
      if (delErr) throw delErr;

      if (settlementIds.length > 0) {
        const rows = settlementIds.map((id) => ({ operator_id: operatorId, settlement_id: id }));
        const { error: insErr } = await supabase.from('operator_settlements').insert(rows);
        if (insErr) {
          // Restaura o estado anterior
          if (existing && existing.length > 0) {
            await supabase.from('operator_settlements').insert(
              existing.map((e: any) => ({ operator_id: operatorId, settlement_id: e.settlement_id })),
            );
          }
          throw insErr;
        }
      }
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['operator_settlements', variables.operatorId] });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao salvar assentamentos do operador', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export interface OperatorYearStats { total: number; hours: number; assentamentos: number; }
/** Métricas do próprio operador AGRUPADAS POR ANO (finalizados, horas,
 *  assentamentos). Retorna só os anos que têm atendimentos finalizados. */
export function useOperatorOwnStats(operatorId: string | undefined) {
  return useQuery({
    queryKey: ['operator_own_stats', operatorId],
    queryFn: async () => {
      if (!operatorId) return { byYear: {} as Record<number, OperatorYearStats>, years: [] as number[], all: { total: 0, hours: 0, assentamentos: 0 } as OperatorYearStats };
      const data = await fetchAllRows<any>(() => supabase
        .from('services')
        .select('id, worked_hours, settlement_id, completed_at')
        .eq('operator_id', operatorId)
        .eq('status', 'completed')
        .order('id', { ascending: true }));
      const acc: Record<number, { total: number; hours: number; sett: Set<string> }> = {};
      // Total geral (todos os períodos) — assentamentos distintos de tudo.
      const allSett = new Set<string>();
      let allTotal = 0; let allHours = 0;
      (data ?? []).forEach((r: any) => {
        if (r.settlement_id) allSett.add(r.settlement_id);
        allTotal++;
        allHours += Number(r.worked_hours) || 0;
        if (!r.completed_at) return; // sem data não entra na quebra por ano
        const y = new Date(String(r.completed_at).replace(' ', 'T')).getFullYear();
        if (!Number.isFinite(y)) return;
        if (!acc[y]) acc[y] = { total: 0, hours: 0, sett: new Set() };
        acc[y].total++;
        acc[y].hours += Number(r.worked_hours) || 0;
        if (r.settlement_id) acc[y].sett.add(r.settlement_id);
      });
      const years = Object.keys(acc).map(Number).sort((a, b) => b - a);
      const byYear: Record<number, OperatorYearStats> = {};
      years.forEach((y) => { byYear[y] = { total: acc[y].total, hours: acc[y].hours, assentamentos: acc[y].sett.size }; });
      const all: OperatorYearStats = { total: allTotal, hours: allHours, assentamentos: allSett.size };
      return { byYear, years, all };
    },
    enabled: !!operatorId,
  });
}

// Atendimentos finalizados pelo próprio operador — resumo enxuto. Colunas
// explícitas de propósito: nada de CPF/documentos do produtor nesta tela.
export interface OperatorCompletedService {
  id: string;
  completed_at: string | null;
  scheduled_date: string | null;
  worked_hours: number | null;
  latitude: number | null;
  longitude: number | null;
  demand_types: { name: string } | null;
  settlements: { name: string } | null;
  locations: { name: string } | null;
  producers: { name: string; location_name: string | null } | null;
}

export function useOperatorCompletedServices(operatorId: string | undefined) {
  return useQuery({
    queryKey: ['operator_completed_services', operatorId],
    queryFn: async () => {
      if (!operatorId) return [] as OperatorCompletedService[];
      const { data, error } = await supabase
        .from('services')
        .select(`id, completed_at, scheduled_date, worked_hours, latitude, longitude, demand_types(name), settlements(name), locations(name), producers(name, location_name), ${PROPERTY_EMBED}`)
        .eq('operator_id', operatorId)
        .eq('status', 'completed')
        .order('completed_at', { ascending: false, nullsFirst: false })
        .limit(500);
      if (error) throw error;
      return applyPropertyOverlay(data) as unknown as OperatorCompletedService[];
    },
    enabled: !!operatorId,
    staleTime: 1000 * 60,
  });
}

// ============= OPERATOR GLEBA ACCESS (refina o assentamento) =============
// Glebas liberadas ao operador. Sem glebas de um assentamento = assentamento
// inteiro; com glebas = restrito a elas.
export function useOperatorGlebas(operatorId: string | undefined) {
  return useQuery({
    queryKey: ['operator_glebas', operatorId],
    queryFn: async () => {
      if (!operatorId) return [] as string[];
      const { data, error } = await supabase
        .from('operator_glebas')
        .select('gleba_id')
        .eq('operator_id', operatorId);
      if (error) throw error;
      return (data ?? []).map((r: any) => r.gleba_id as string);
    },
    enabled: !!operatorId,
  });
}

/** Mapa operador → glebas liberadas (para refinar o auto-preenchimento). */
export function useOperatorGlebasMap() {
  return useQuery({
    queryKey: ['operator_glebas', 'all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('operator_glebas')
        .select('operator_id, gleba_id');
      if (error) throw error;
      const map: Record<string, string[]> = {};
      (data ?? []).forEach((r: any) => {
        (map[r.operator_id] = map[r.operator_id] || []).push(r.gleba_id);
      });
      return map;
    },
  });
}

export function useSetOperatorGlebas() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ operatorId, glebaIds }: { operatorId: string; glebaIds: string[] }) => {
      const { data: existing } = await supabase
        .from('operator_glebas')
        .select('gleba_id')
        .eq('operator_id', operatorId);

      const { error: delErr } = await supabase
        .from('operator_glebas')
        .delete()
        .eq('operator_id', operatorId);
      if (delErr) throw delErr;

      if (glebaIds.length > 0) {
        const rows = glebaIds.map((id) => ({ operator_id: operatorId, gleba_id: id }));
        const { error: insErr } = await supabase.from('operator_glebas').insert(rows);
        if (insErr) {
          if (existing && existing.length > 0) {
            await supabase.from('operator_glebas').insert(
              existing.map((e: any) => ({ operator_id: operatorId, gleba_id: e.gleba_id })),
            );
          }
          throw insErr;
        }
      }
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['operator_glebas', variables.operatorId] });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao salvar glebas do operador', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

// Maquinário(s) que o operador utiliza. Vários por operador.
/** Mapa operador → maquinários vinculados (para auto-preencher no atendimento). */
export function useOperatorMachineryMap() {
  return useQuery({
    queryKey: ['operator_machinery', 'all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('operator_machinery')
        .select('operator_id, machinery_id');
      if (error) throw error;
      const map: Record<string, string[]> = {};
      (data ?? []).forEach((r: any) => {
        (map[r.operator_id] = map[r.operator_id] || []).push(r.machinery_id);
      });
      return map;
    },
  });
}

export function useOperatorMachinery(operatorId: string | undefined) {
  return useQuery({
    queryKey: ['operator_machinery', operatorId],
    queryFn: async () => {
      if (!operatorId) return [] as string[];
      const { data, error } = await supabase
        .from('operator_machinery')
        .select('machinery_id')
        .eq('operator_id', operatorId);
      if (error) throw error;
      return (data ?? []).map((r: any) => r.machinery_id as string);
    },
    enabled: !!operatorId,
  });
}

export function useSetOperatorMachinery() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ operatorId, machineryIds }: { operatorId: string; machineryIds: string[] }) => {
      const { data: existing } = await supabase
        .from('operator_machinery')
        .select('machinery_id')
        .eq('operator_id', operatorId);

      const { error: delErr } = await supabase
        .from('operator_machinery')
        .delete()
        .eq('operator_id', operatorId);
      if (delErr) throw delErr;

      if (machineryIds.length > 0) {
        const rows = machineryIds.map((id) => ({ operator_id: operatorId, machinery_id: id }));
        const { error: insErr } = await supabase.from('operator_machinery').insert(rows);
        if (insErr) {
          if (existing && existing.length > 0) {
            await supabase.from('operator_machinery').insert(
              existing.map((e: any) => ({ operator_id: operatorId, machinery_id: e.machinery_id })),
            );
          }
          throw insErr;
        }
      }
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['operator_machinery', variables.operatorId] });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao salvar maquinário do operador', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useServicesByProducer(producerId: string | undefined) {
  return useQuery({
    queryKey: ['services', 'producer', producerId],
    queryFn: async () => {
      if (!producerId) return [];
      const { data, error } = await supabase
        .from('services')
        .select('*, demand_types(name, category), settlements(name), profiles!operator_id(name), property:producer_properties(name, location_name)')
        .eq('producer_id', producerId)
        .order('scheduled_date', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!producerId,
  });
}

export function useDeliveriesByProducer(producerId: string | undefined) {
  return useQuery({
    queryKey: ['deliveries', 'producer', producerId],
    queryFn: async () => {
      if (!producerId) return [];
      const { data, error } = await supabase
        .from('deliveries')
        .select(`
          *,
          demand_types(name, category),
          settlements(name),
          delivery_items:delivery_items(
            quantity,
            delivery_lots(name, unit)
          )
        `)
        .eq('producer_id', producerId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
    enabled: !!producerId,
  });
}

// ============= MACHINERY =============
export function useMachinery() {
  return useQuery({
    queryKey: ['machinery'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('machinery')
        .select('*')
        .order('name');
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateMachinery() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (item: {
      name: string; patrimony_number: string | null; patrimony_id?: string | null; chassis?: string | null; fuel_type?: string | null; kind?: string | null;
      vinculo?: string; vinculo_origem?: string | null; vinculo_inicio?: string | null; vinculo_fim?: string | null;
      placa?: string | null; renavam?: string | null; marca?: string | null; modelo?: string | null;
      ano_fabricacao?: number | null; ano_modelo?: number | null; numero_serie?: string | null;
      capacidade_tanque?: number | null; hodometro_atual?: number | null; horimetro_atual?: number | null;
    }) => {
      const { data, error } = await supabase
        .from('machinery')
        .insert(item)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['machinery'] });
      toast({ title: 'Maquinário cadastrado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao cadastrar maquinário', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useUpdateMachinery() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; [key: string]: unknown }) => {
      const { data, error } = await supabase
        .from('machinery')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['machinery'] });
      toast({ title: 'Maquinário atualizado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao atualizar maquinário', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteMachinery() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('machinery').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['machinery'] });
      queryClient.invalidateQueries({ queryKey: ['services'] }); // M-08: services join machinery
      toast({ title: 'Maquinário removido!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover maquinário', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

// ============= MACHINERY REFUELS (abastecimento por máquina) =============
export interface MachineryRefuel {
  id: string;
  machinery_id: string;
  liters: number;
  fuel_type: string | null;
  refueled_at: string;
  note: string | null;
  receipt_path: string | null;
  price_per_liter?: number | null;
  hour_meter?: number | null;
  created_at: string;
}

/** Abastecimentos de uma máquina (mais recente primeiro). */
export function useMachineryRefuels(machineryId: string | undefined) {
  return useQuery({
    queryKey: ['machinery_refuels', machineryId],
    queryFn: async () => {
      if (!machineryId) return [] as MachineryRefuel[];
      const { data, error } = await supabase
        .from('machinery_refuels')
        .select('id, machinery_id, liters, fuel_type, refueled_at, note, receipt_path, created_at, price_per_liter, hour_meter')
        .eq('machinery_id', machineryId)
        .order('refueled_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as MachineryRefuel[];
    },
    enabled: !!machineryId,
  });
}

/** Total de litros abastecidos por máquina (mapa machinery_id → litros). */
export function useMachineryRefuelTotals() {
  return useQuery({
    queryKey: ['machinery_refuels', 'totals'],
    queryFn: async () => {
      const data = await fetchAllRows<any>(() => supabase
        .from('machinery_refuels')
        .select('id, machinery_id, liters')
        .order('id', { ascending: true }));
      const map: Record<string, number> = {};
      (data ?? []).forEach((r: any) => {
        map[r.machinery_id] = (map[r.machinery_id] || 0) + Number(r.liters || 0);
      });
      return map;
    },
  });
}

export function useCreateMachineryRefuel() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (item: { machinery_id: string; liters: number; fuel_type?: string | null; refueled_at?: string; note?: string | null; receipt_path?: string | null; price_per_liter?: number | null; hour_meter?: number | null }) => {
      const { data: auth } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from('machinery_refuels')
        .insert({ ...item, created_by: auth?.user?.id ?? null })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['machinery_refuels', variables.machinery_id] });
      queryClient.invalidateQueries({ queryKey: ['machinery_refuels', 'totals'] });
      queryClient.invalidateQueries({ queryKey: ['custo_maquinas'] });
      toast({ title: 'Abastecimento registrado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao registrar abastecimento', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteMachineryRefuel() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id }: { id: string; machinery_id: string }) => {
      const { error } = await supabase.from('machinery_refuels').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['machinery_refuels', variables.machinery_id] });
      queryClient.invalidateQueries({ queryKey: ['machinery_refuels', 'totals'] });
      queryClient.invalidateQueries({ queryKey: ['custo_maquinas'] });
      toast({ title: 'Abastecimento removido.' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover abastecimento', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

// ============= FROTA: DOCUMENTOS E CNH =============
export interface FleetDocument {
  id: string;
  machinery_id: string;
  doc_type: string;
  description: string | null;
  responsavel: string | null;
  validade: string | null;
  file_path: string | null;
  created_at: string;
}

/** Documentos de um item da frota (mais recentes/urgentes primeiro). */
export function useFleetDocuments(machineryId: string | undefined) {
  return useQuery({
    queryKey: ['fleet_documents', machineryId],
    queryFn: async () => {
      if (!machineryId) return [] as FleetDocument[];
      const { data, error } = await supabase
        .from('fleet_documents')
        .select('id, machinery_id, doc_type, description, responsavel, validade, file_path, created_at')
        .eq('machinery_id', machineryId)
        .order('validade', { ascending: true, nullsFirst: false });
      if (error) throw error;
      return (data ?? []) as FleetDocument[];
    },
    enabled: !!machineryId,
  });
}

/** Todos os documentos com validade — base para os alertas de vencimento. */
export function useFleetDocumentsWithValidade() {
  return useQuery({
    queryKey: ['fleet_documents', 'validade'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fleet_documents')
        .select('id, machinery_id, doc_type, description, responsavel, validade, machinery(name, patrimony_number, kind)')
        .not('validade', 'is', null)
        .order('validade', { ascending: true });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
}

export function useCreateFleetDocument() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (item: { machinery_id: string; doc_type: string; description?: string | null; responsavel?: string | null; validade?: string | null; file_path?: string | null }) => {
      const { data: auth } = await supabase.auth.getUser();
      const { error } = await supabase.from('fleet_documents').insert({ ...item, created_by: auth?.user?.id ?? null });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      queryClient.invalidateQueries({ queryKey: ['fleet_documents', v.machinery_id] });
      queryClient.invalidateQueries({ queryKey: ['fleet_documents', 'validade'] });
      toast({ title: 'Documento salvo!' });
    },
    onError: (error: Error) => toast({ title: 'Erro ao salvar documento', description: friendlyDbError(error), variant: 'destructive' }),
  });
}

export function useDeleteFleetDocument() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id }: { id: string; machinery_id: string }) => {
      const { error } = await supabase.from('fleet_documents').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      queryClient.invalidateQueries({ queryKey: ['fleet_documents', v.machinery_id] });
      queryClient.invalidateQueries({ queryKey: ['fleet_documents', 'validade'] });
      toast({ title: 'Documento removido.' });
    },
    onError: (error: Error) => toast({ title: 'Erro ao remover documento', description: friendlyDbError(error), variant: 'destructive' }),
  });
}

// ── CNH dos operadores ──────────────────────────────────────────────────────
// Fonte única desde 11/12/2026: cadastro de CONDUTORES (Trânsito). A CNH do
// operador é o condutor vinculado a ele (no máximo um por operador).
export function useDriverLicense(operatorId: string | undefined) {
  return useQuery({
    queryKey: ['driver_license', operatorId],
    queryFn: async () => {
      if (!operatorId) return null;
      const { data, error } = await supabase
        .from('condutores')
        .select('operator_id, cnh_numero, cnh_categoria, cnh_validade')
        .eq('operator_id', operatorId)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return { operator_id: operatorId, numero: data.cnh_numero, categoria: data.cnh_categoria, validade: data.cnh_validade } as {
        operator_id: string; numero: string | null; categoria: string | null; validade: string | null;
      };
    },
    enabled: !!operatorId,
  });
}

export function useSetDriverLicense() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ operatorId, nome, numero, categoria, validade }: { operatorId: string; nome?: string; numero?: string | null; categoria?: string | null; validade?: string | null }) => {
      const cnh = { cnh_numero: numero || null, cnh_categoria: categoria || null, cnh_validade: validade || null };
      const { data: existente, error: errBusca } = await supabase
        .from('condutores').select('id').eq('operator_id', operatorId).maybeSingle();
      if (errBusca) throw errBusca;
      if (existente) {
        // Já é condutor: atualiza só a CNH (o cadastro e o histórico ficam).
        const { error } = await supabase.from('condutores')
          .update({ ...cnh, updated_at: new Date().toISOString() }).eq('id', existente.id);
        if (error) throw error;
        return;
      }
      // Sem CNH informada e sem condutor: nada a fazer.
      if (!numero && !categoria && !validade) return;
      const { error } = await supabase.from('condutores')
        .insert({ name: (nome || '').trim() || 'Operador', operator_id: operatorId, ...cnh });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      queryClient.invalidateQueries({ queryKey: ['driver_license', v.operatorId] });
      queryClient.invalidateQueries({ queryKey: ['condutores'] });
    },
    onError: (error: Error) => toast({ title: 'Erro ao salvar CNH', description: friendlyDbError(error), variant: 'destructive' }),
  });
}

// ============= DASHBOARD STATS =============
/**
 * Contagem de produtores para o Dashboard.
 * As estatísticas de atendimentos são derivadas do cache de `useServices`
 * no próprio DashboardPage — evita um segundo fetch de `services`.
 * Mantém a queryKey ['dashboard_stats'] para preservar as invalidações
 * já espalhadas pelas mutations de produtor.
 */
export function useDashboardStats() {
  return useQuery({
    queryKey: ['dashboard_stats'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('producers')
        .select('id', { count: 'exact', head: true });
      if (error) throw error;
      return { totalProducers: count || 0 };
    },
  });
}

// ============= DELIVERIES =============
export function useDeliveries() {
  return useQuery({
    queryKey: ['deliveries'],
    queryFn: async () => {
      // Em lotes: acima de 1000 linhas o Supabase corta sem avisar.
      const data = await fetchAllRows<any>(() => supabase
        .from('deliveries')
        .select(`
          *,
          producers:producer_id(
            name, phone, settlement_id, location_id, location_name,
            settlements(name),
            locations(name)
          ),
          demand_types(name, category),
          settlements(name),
          delivery_items(quantity, lot_id, delivery_lots(name, unit, usa_termo_padrao, termo_objeto)),
          creator:profiles!deliveries_created_by_fkey(name)
        `)
        .order('created_at', { ascending: false })
        .order('id', { ascending: true }));
      // cpf de producers é revogado no cliente; para admins, reanexa via função.
      const rows = data;
      const cpfRows = await fetchProducerCpfs();
      if (cpfRows.length) {
        const cpfById = new Map<string, string | null>(cpfRows.map((r: any) => [r.id, r.cpf ?? null]));
        rows.forEach((d) => { if (d.producers) d.producers.cpf = cpfById.get(d.producer_id) ?? null; });
      }
      return rows;
    },
  });
}

export function useCreateDelivery() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (delivery: {
      producer_id: string;
      demand_type_id: string;
      settlement_id?: string | null;
      quantity?: number | null;
      notes?: string | null;
      delivery_date_start?: string | null;
      delivery_date_end?: string | null;
      status?: string;
      completed_at?: string | null;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      const payload: Record<string, unknown> = { ...delivery, created_by: user?.id ?? null };
      const result = await withMissingColumnRetry(
        (p) => supabase.from('deliveries').insert(p as any).select().single(),
        payload,
      );
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deliveries'] });
      toast({ title: 'Entrega cadastrada!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao cadastrar entrega', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useUpdateDelivery() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; [key: string]: unknown }) => {
      const result = await withMissingColumnRetry(
        (p) => supabase.from('deliveries').update(p).eq('id', id).select().single(),
        updates as Record<string, unknown>,
      );
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deliveries'] });
      toast({ title: 'Entrega atualizada!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao atualizar entrega', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteDelivery() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('deliveries').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deliveries'] });
      // delivery_items are cascade-deleted; invalidate their cache + lot summaries
      queryClient.invalidateQueries({ queryKey: ['delivery_items'] });
      queryClient.invalidateQueries({ queryKey: ['delivery_lots'] });
      toast({ title: 'Entrega removida!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover entrega', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

// ============= USER ROLE =============
export function useUserRole(userId: string | undefined) {
  return useQuery({
    queryKey: ['user_role', userId],
    queryFn: async () => {
      if (!userId) return null;
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      return data?.role || null;
    },
    enabled: !!userId,
  });
}

// ============= PATRIMONY =============
export function usePatrimony() {
  return useQuery({
    queryKey: ['patrimony'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('patrimony')
        .select('*')
        .order('name');
      if (error) throw error;
      return data;
    },
  });
}

export function useCreatePatrimony() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (item: {
      name: string;
      patrimony_number: string;
      patrimony_number_state?: string | null;
      description?: string | null;
      value?: number | null;
      current_value?: number | null;
      category?: string | null;
      acquisition_date?: string | null;
      location?: string | null;
      responsible_name?: string | null;
      responsible_phone?: string | null;
      condition?: string | null;
      written_off?: boolean;
      image_url?: string | null;
      image_url_2?: string | null;
      image_url_3?: string | null;
      latitude?: number | null;
      longitude?: number | null;
      chassis?: string | null;
      notes?: string | null;
    }) => {
      const { data, error } = await supabase.from('patrimony').insert(item).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['patrimony'] });
      toast({ title: 'Bem cadastrado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao cadastrar bem', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useUpdatePatrimony() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; [key: string]: unknown }) => {
      const { data, error } = await supabase.from('patrimony').update(updates).eq('id', id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['patrimony'] });
      toast({ title: 'Bem atualizado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao atualizar bem do patrimônio', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeletePatrimony() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (id: string) => {
      // A-08: fetch all 3 image URLs before deleting to clean up Storage
      const { data: item } = await supabase
        .from('patrimony')
        .select('image_url, image_url_2, image_url_3')
        .eq('id', id)
        .maybeSingle();

      if (item) {
        const urls = [item.image_url, item.image_url_2, item.image_url_3].filter(Boolean) as string[];
        for (const url of urls) {
          try {
            const match = url.match(/patrimony-images\/(.+)$/);
            if (match) await supabase.storage.from('patrimony-images').remove([match[1]]);
          } catch (storageErr) {
            console.warn('[useDeletePatrimony] Falha ao remover imagem do storage:', storageErr);
          }
        }
      }

      const { error } = await supabase.from('patrimony').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['patrimony'] });
      toast({ title: 'Bem removido!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover bem do patrimônio', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function usePatrimonyTransfers(patrimonyId: string | null) {
  return useQuery({
    queryKey: ['patrimony_transfers', patrimonyId],
    queryFn: async () => {
      if (!patrimonyId) return [];
      const { data, error } = await supabase
        .from('patrimony_transfers')
        .select('*')
        .eq('patrimony_id', patrimonyId)
        .order('transferred_at', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!patrimonyId,
  });
}

export function useCreatePatrimonyTransfer() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({
      transfer,
      patrimonyId,
    }: {
      transfer: {
        patrimony_id: string;
        transferred_at: string;
        location?: string | null;
        responsible_name?: string | null;
        responsible_phone?: string | null;
        condition?: string | null;
        notes?: string | null;
        created_by?: string | null;
      };
      patrimonyId: string;
    }) => {
      // 1. Insert the transfer record
      const { data: transferData, error: transferError } = await supabase
        .from('patrimony_transfers')
        .insert(transfer)
        .select()
        .single();
      if (transferError) throw transferError;

      // 2. Update patrimony with the new operational state
      const { error: updateError } = await supabase
        .from('patrimony')
        .update({
          location: transfer.location ?? null,
          responsible_name: transfer.responsible_name ?? null,
          responsible_phone: transfer.responsible_phone ?? null,
          condition: transfer.condition ?? null,
        })
        .eq('id', patrimonyId);

      if (updateError) {
        // Compensate: remove the transfer we just inserted
        await supabase.from('patrimony_transfers').delete().eq('id', transferData.id);
        throw updateError;
      }

      return transferData;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['patrimony'] });
      queryClient.invalidateQueries({ queryKey: ['patrimony_transfers', variables.patrimonyId] });
      toast({ title: 'Movimentação registrada!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao registrar movimentação', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

// ============= RESPONSIBLE TECHNICIANS =============
export function useResponsibleTechnicians() {
  return useQuery({
    queryKey: ['responsible_technicians'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('responsible_technicians')
        .select('*')
        .order('name');
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateResponsibleTechnician() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (item: { name: string; cpf?: string | null; cargo?: string | null; photo_url?: string | null }) => {
      const { data, error } = await supabase
        .from('responsible_technicians')
        .insert(item)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['responsible_technicians'] });
      toast({ title: 'Responsável Técnico cadastrado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao cadastrar responsável técnico', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useUpdateResponsibleTechnician() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; name?: string; cpf?: string | null; cargo?: string | null; photo_url?: string | null; is_active?: boolean }) => {
      const { data, error } = await supabase
        .from('responsible_technicians')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['responsible_technicians'] });
      toast({ title: 'Responsável Técnico atualizado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao atualizar responsável técnico', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteResponsibleTechnician() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('responsible_technicians').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['responsible_technicians'] });
      // M-08: services e delivery_lots têm FK para responsible_technicians
      queryClient.invalidateQueries({ queryKey: ['services'] });
      queryClient.invalidateQueries({ queryKey: ['delivery_lots'] });
      toast({ title: 'Responsável Técnico removido!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

// ============= DELIVERY LOTS =============

export function useDeliveryLots(demandTypeId?: string) {
  return useQuery({
    queryKey: ['delivery_lots', demandTypeId ?? 'all'],
    queryFn: async () => {
      let query = (supabase as any)
        .from('delivery_lot_summary')
        .select('*')
        .order('lot_date', { ascending: false });
      if (demandTypeId) {
        query = query.eq('demand_type_id', demandTypeId);
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
}

export function useCreateDeliveryLot() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (lot: {
      demand_type_id: string;
      name: string;
      initial_quantity: number;
      unit: string;
      supplier?: string | null;
      lot_date?: string | null;
      notes?: string | null;
      responsible_technician_id?: string | null;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      const payload: Record<string, unknown> = { ...lot, created_by: user?.id ?? null };
      const result = await withMissingColumnRetry(
        (p) => (supabase as any).from('delivery_lots').insert(p).select().single(),
        payload,
      );
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['delivery_lots'] });
      toast({ title: 'Lote cadastrado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao cadastrar lote', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useUpdateDeliveryLot() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; [key: string]: unknown }) => {
      const result = await withMissingColumnRetry(
        (p) => (supabase as any).from('delivery_lots').update(p).eq('id', id).select().single(),
        updates as Record<string, unknown>,
      );
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['delivery_lots'] });
      toast({ title: 'Lote atualizado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao atualizar lote', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteDeliveryLot() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('delivery_lots' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['delivery_lots'] });
      // M-08: delivery_items e deliveries ficam stale após remoção de um lote
      queryClient.invalidateQueries({ queryKey: ['delivery_items'] });
      queryClient.invalidateQueries({ queryKey: ['deliveries'] });
      toast({ title: 'Lote removido!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover lote', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeliveryItems(deliveryId?: string) {
  return useQuery({
    queryKey: ['delivery_items', deliveryId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('delivery_items' as any)
        .select('*, delivery_lots(name, unit, initial_quantity)')
        .eq('delivery_id', deliveryId!);
      if (error) throw error;
      return (data ?? []) as any[];
    },
    enabled: !!deliveryId,
  });
}

export function useSaveDeliveryItems() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({
      deliveryId,
      items,
    }: {
      deliveryId: string;
      items: { lot_id: string; quantity: number }[];
    }) => {
      // Delete all existing items for this delivery first
      const { error: delErr } = await supabase
        .from('delivery_items' as any)
        .delete()
        .eq('delivery_id', deliveryId);
      if (delErr) throw delErr;

      // Insert new items if any
      if (items.length > 0) {
        const rows = items.map((item) => ({
          delivery_id: deliveryId,
          lot_id: item.lot_id,
          quantity: item.quantity,
        }));
        const { error: insErr } = await supabase
          .from('delivery_items' as any)
          .insert(rows);
        if (insErr) throw new Error(insErr.message);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['delivery_items'] });
      queryClient.invalidateQueries({ queryKey: ['delivery_lots'] });
      queryClient.invalidateQueries({ queryKey: ['deliveries'] }); // M-08: delivery sub-items changed
    },
    onError: (error: Error) => {
      toast({
        title: 'Erro ao salvar lotes da entrega',
        description: friendlyDbError(error),
        variant: 'destructive',
      });
    },
  });
}

// ============= SEFAZ =============
export function useSefazProducers() {
  return useQuery({
    queryKey: ['sefaz_producers'],
    queryFn: async () => {
      return fetchAllRows<any>(() => supabase
        .from('sefaz_producers')
        .select('*, sefaz_services(id)')
        .order('name')
        .order('id', { ascending: true }));
    },
  });
}

export function useCreateSefazProducer() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (producer: {
      name: string;
      cpf?: string | null;
      phone?: string | null;
      settlement?: string | null;
      location?: string | null;
      settlement_id?: string | null;
    }) => {
      const { data, error } = await supabase.from('sefaz_producers').insert(producer).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sefaz_producers'] });
      toast({ title: 'Produtor SEFAZ cadastrado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao cadastrar', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useUpdateSefazProducer() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; [key: string]: unknown }) => {
      const { data, error } = await supabase.from('sefaz_producers').update(updates).eq('id', id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sefaz_producers'] });
      toast({ title: 'Produtor SEFAZ atualizado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao atualizar produtor SEFAZ', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteSefazProducer() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('sefaz_producers').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sefaz_producers'] });
      queryClient.invalidateQueries({ queryKey: ['sefaz_services'] }); // M-08: cascade-delete no DB
      toast({ title: 'Produtor removido!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover produtor SEFAZ', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useSefazServices(producerId?: string) {
  return useQuery({
    queryKey: ['sefaz_services', producerId],
    queryFn: async () => {
      return fetchAllRows<any>(() => {
        let query = supabase
          .from('sefaz_services')
          .select('*, sefaz_producers(name, cpf, phone, settlement, location)');
        if (producerId) query = query.eq('sefaz_producer_id', producerId);
        return query
          .order('service_date', { ascending: false })
          .order('id', { ascending: true });
      });
    },
  });
}

export function useCreateSefazService() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (service: {
      sefaz_producer_id: string;
      service_type: string;
      signed_list?: boolean;
      service_date: string;
      notes?: string | null;
    }) => {
      const { data, error } = await supabase.from('sefaz_services').insert(service).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sefaz_services'] });
      queryClient.invalidateQueries({ queryKey: ['sefaz_producers'] });
      toast({ title: 'Atendimento SEFAZ registrado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao registrar atendimento', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useUpdateSefazService() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; [key: string]: unknown }) => {
      const { data, error } = await supabase.from('sefaz_services').update(updates).eq('id', id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sefaz_services'] });
      toast({ title: 'Atendimento atualizado!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao atualizar atendimento SEFAZ', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteSefazService() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('sefaz_services').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sefaz_services'] });
      queryClient.invalidateQueries({ queryKey: ['sefaz_producers'] });
      toast({ title: 'Atendimento removido!' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover atendimento SEFAZ', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

// ============= PRODUTORES: PARECIDOS / UNIFICAR =============
export interface ProdutorParecido { id: string; name: string; settlement_name: string | null; motivo: string }

/** Cadastros parecidos (mesmo CPF, mesmo telefone ou nome parecido) — só admin. */
export function useProdutoresParecidos(p: { nome: string; cpf?: string; telefone?: string; settlementId?: string; ignorarId?: string }, enabled: boolean) {
  return useQuery({
    queryKey: ['produtores_parecidos', p],
    enabled: enabled && p.nome.trim().length >= 5,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('produtores_parecidos', {
        _nome: p.nome, _cpf: p.cpf || null, _telefone: p.telefone || null,
        _settlement_id: p.settlementId || null, _ignorar_id: p.ignorarId || null,
      });
      if (error) return [] as ProdutorParecido[]; // aviso é auxiliar: nunca atrapalha o cadastro
      return (data ?? []) as ProdutorParecido[];
    },
  });
}

function invalidarProdutores(queryClient: ReturnType<typeof useQueryClient>) {
  ['producers', 'services', 'deliveries', 'producer_properties', 'produtores_parecidos', 'vitrine'].forEach((k) =>
    queryClient.invalidateQueries({ queryKey: [k] }));
}

export function useUnificarProdutores() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ manter, remover }: { manter: string; remover: string }) => {
      const { data, error } = await (supabase as any).rpc('unificar_produtores', { _manter: manter, _remover: remover });
      if (error) throw error;
      return data as { backup_id: string; atendimentos: number; entregas: number; propriedades: number; fornecedor: boolean; campos_preenchidos: string[] };
    },
    onSuccess: () => invalidarProdutores(queryClient),
    onError: (error: Error) => {
      toast({ title: 'Não foi possível unificar', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDesfazerUnificacao() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (backupId: string) => {
      const { error } = await (supabase as any).rpc('desfazer_unificacao', { _backup_id: backupId });
      if (error) throw error;
    },
    onSuccess: () => {
      invalidarProdutores(queryClient);
      toast({ title: 'Unificação desfeita', description: 'Os dois cadastros voltaram a ser como antes.' });
    },
    onError: (error: Error) => {
      toast({ title: 'Não foi possível desfazer', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

// ============= CUSTO POR HORA-MÁQUINA =============
export interface CustoMaquina {
  machinery_id: string; nome: string; categoria: string | null;
  atendimentos: number; horas: number; hectares: number; litros_atendimentos: number;
  litros: number; litros_sem_preco: number; custo_combustivel: number;
  manutencoes: number; manutencoes_sem_custo: number; custo_manutencao: number;
  custo_total: number; custo_hora: number | null; litros_hora: number | null;
}

/** Custos por máquina no período (cálculo feito no banco). */
export function useCustoMaquinas(inicio: string, fim: string) {
  return useQuery({
    queryKey: ['custo_maquinas', inicio, fim],
    enabled: !!inicio && !!fim,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('custo_maquinas', { _inicio: inicio, _fim: fim });
      if (error) throw error;
      return ((data ?? []) as any[]).map((r) => ({
        ...r,
        ...Object.fromEntries(['horas', 'hectares', 'litros_atendimentos', 'litros', 'litros_sem_preco', 'custo_combustivel', 'custo_manutencao', 'custo_total']
          .map((k) => [k, Number(r[k]) || 0])),
        custo_hora: r.custo_hora == null ? null : Number(r.custo_hora),
        litros_hora: r.litros_hora == null ? null : Number(r.litros_hora),
      })) as CustoMaquina[];
    },
  });
}

// ============= MAPA DA DEMANDA / TRANSPARÊNCIA =============
export interface DemandaAssentamento {
  settlement_id: string; nome: string; latitude: number | null; longitude: number | null;
  posicao: 'marcada' | 'estimada' | 'sem';
  abertos: number; horas_pedidas: number; espera_media_dias: number; espera_max_dias: number;
  concluidos: number; horas_trabalhadas: number;
}

export function useDemandaPorAssentamento(inicio: string, fim: string, tipoId: string | null, enabled = true) {
  return useQuery({
    queryKey: ['demanda_assentamento', inicio, fim, tipoId],
    enabled,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('demanda_por_assentamento', { _inicio: inicio, _fim: fim, _demand_type_id: tipoId });
      if (error) throw error;
      const n = (v: unknown) => (v == null ? null : Number(v));
      return ((data ?? []) as any[]).map((r) => ({
        ...r, latitude: n(r.latitude), longitude: n(r.longitude),
        horas_pedidas: Number(r.horas_pedidas) || 0, espera_media_dias: Number(r.espera_media_dias) || 0,
        horas_trabalhadas: Number(r.horas_trabalhadas) || 0,
      })) as DemandaAssentamento[];
    },
  });
}

export function useDemandaPontos(tipoId: string | null, enabled = true) {
  return useQuery({
    queryKey: ['demanda_pontos', tipoId],
    enabled,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('demanda_pontos', { _demand_type_id: tipoId });
      if (error) throw error;
      return ((data ?? []) as any[]).map((r) => ({ lat: Number(r.latitude), lng: Number(r.longitude), abertos: Number(r.abertos) || 0 }));
    },
  });
}

/** Marca o ponto central de um assentamento (uma vez; equipe). */
export function useSalvarPosicaoAssentamento() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id, latitude, longitude }: { id: string; latitude: number | null; longitude: number | null }) => {
      const { error } = await supabase.from('settlements').update({ latitude, longitude } as any).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['demanda_assentamento'] });
      queryClient.invalidateQueries({ queryKey: ['settlements'] });
      toast({ title: 'Posição do assentamento salva' });
    },
    onError: (error: Error) => {
      toast({ title: 'Não foi possível salvar a posição', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export interface TransparenciaResumo {
  ano: number; gerado_em: string; em_aberto_hoje: number;
  totais: { atendimentos: number; produtores_atendidos: number; horas_maquina: number; hectares: number; assentamentos_atendidos: number };
  por_mes: { mes: number; atendimentos: number; horas: number }[];
  por_tipo: { tipo: string; atendimentos: number }[];
  por_assentamento: { assentamento: string; atendimentos: number; produtores: number; horas: number }[];
}

/** Resumo público (só números agregados) — funciona sem login. */
export function useTransparencia(ano: number) {
  return useQuery({
    queryKey: ['transparencia', ano],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('transparencia_resumo', { _ano: ano });
      if (error) throw error;
      return data as TransparenciaResumo;
    },
  });
}

// ============= SEFAZ: COMPROVANTES MENSAIS (folhas assinadas) =============
export interface SefazComprovante {
  id: string; mes: string; file_path: string; file_name: string;
  mime_type: string; size_bytes: number | null; created_at: string;
}
const BUCKET_SEFAZ = 'sefaz-comprovantes';
const TIPOS_COMPROVANTE = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
export const LIMITE_COMPROVANTE_MB = 10;

export function useSefazComprovantes() {
  return useQuery({
    queryKey: ['sefaz_comprovantes'],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('sefaz_comprovantes')
        .select('id, mes, file_path, file_name, mime_type, size_bytes, created_at')
        .order('mes', { ascending: false }).order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as SefazComprovante[];
    },
  });
}

/** Envia um ou mais arquivos (imagem/PDF) para o mês (yyyy-MM). */
export function useUploadSefazComprovantes() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ mes, arquivos }: { mes: string; arquivos: File[] }) => {
      let enviados = 0;
      for (const f of arquivos) {
        if (!TIPOS_COMPROVANTE.includes(f.type)) throw new Error(`"${f.name}": envie imagem (JPG/PNG/WEBP) ou PDF.`);
        if (f.size > LIMITE_COMPROVANTE_MB * 1024 * 1024) throw new Error(`"${f.name}" tem mais de ${LIMITE_COMPROVANTE_MB} MB.`);
        const ext = f.type === 'application/pdf' ? 'pdf' : f.type.split('/')[1].replace('jpeg', 'jpg');
        const path = `${mes}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage.from(BUCKET_SEFAZ).upload(path, f, { contentType: f.type, upsert: false });
        if (upErr) throw upErr;
        const { error: dbErr } = await (supabase as any).from('sefaz_comprovantes').insert({
          mes: `${mes}-01`, file_path: path, file_name: f.name.slice(0, 200), mime_type: f.type, size_bytes: f.size,
        });
        if (dbErr) {
          await supabase.storage.from(BUCKET_SEFAZ).remove([path]); // não deixa arquivo órfão
          throw dbErr;
        }
        enviados++;
      }
      return enviados;
    },
    onSuccess: (n) => {
      queryClient.invalidateQueries({ queryKey: ['sefaz_comprovantes'] });
      toast({ title: `${n} comprovante(s) anexado(s)` });
    },
    onError: (error: Error) => {
      queryClient.invalidateQueries({ queryKey: ['sefaz_comprovantes'] });
      toast({ title: 'Erro ao anexar comprovante', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteSefazComprovante() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (c: SefazComprovante) => {
      const { error } = await (supabase as any).from('sefaz_comprovantes').delete().eq('id', c.id);
      if (error) throw error;
      await supabase.storage.from(BUCKET_SEFAZ).remove([c.file_path]);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sefaz_comprovantes'] });
      toast({ title: 'Comprovante removido' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover comprovante', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

/**
 * Abre o comprovante numa nova aba com link temporário (10 min). A aba é aberta
 * JÁ no clique (antes da espera) para o navegador não bloquear.
 */
export async function abrirSefazComprovante(c: SefazComprovante) {
  const aba = window.open('about:blank', '_blank');
  try {
    const { data, error } = await supabase.storage.from(BUCKET_SEFAZ).createSignedUrl(c.file_path, 600);
    if (error || !data?.signedUrl) throw error ?? new Error('Não foi possível abrir o arquivo.');
    if (aba) { aba.opener = null; aba.location.href = data.signedUrl; } else window.location.href = data.signedUrl;
  } catch (e) {
    aba?.close();
    throw e;
  }
}

// ============= ENTREGAS: TERMO / COMPROVANTE DE ENTREGA (por produtor) =============
export interface TermoEntrega {
  id: string; delivery_id: string; file_path: string; file_name: string;
  mime_type: string; size_bytes: number | null; created_at: string;
}
const BUCKET_TERMOS = 'delivery-documents';

/** Todos os termos anexados (para marcar nos cards quem ainda não tem). */
export function useTermosEntrega() {
  return useQuery({
    queryKey: ['delivery_documents'],
    queryFn: () => fetchAllRows<TermoEntrega>(() => (supabase as any).from('delivery_documents')
      .select('id, delivery_id, file_path, file_name, mime_type, size_bytes, created_at')
      .order('created_at', { ascending: true }).order('id', { ascending: true })),
  });
}

/** Anexa um ou mais arquivos (imagem/PDF) à entrega. */
export function useUploadTermosEntrega() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ deliveryId, arquivos }: { deliveryId: string; arquivos: File[] }) => {
      let enviados = 0;
      for (const f of arquivos) {
        if (!TIPOS_COMPROVANTE.includes(f.type)) throw new Error(`"${f.name}": envie imagem (JPG/PNG/WEBP) ou PDF.`);
        if (f.size > LIMITE_COMPROVANTE_MB * 1024 * 1024) throw new Error(`"${f.name}" tem mais de ${LIMITE_COMPROVANTE_MB} MB.`);
        const ext = f.type === 'application/pdf' ? 'pdf' : f.type.split('/')[1].replace('jpeg', 'jpg');
        const path = `${deliveryId}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage.from(BUCKET_TERMOS).upload(path, f, { contentType: f.type, upsert: false });
        if (upErr) throw upErr;
        const { error: dbErr } = await (supabase as any).from('delivery_documents').insert({
          delivery_id: deliveryId, file_path: path, file_name: f.name.slice(0, 200), mime_type: f.type, size_bytes: f.size,
        });
        if (dbErr) {
          await supabase.storage.from(BUCKET_TERMOS).remove([path]); // não deixa arquivo órfão
          throw dbErr;
        }
        enviados++;
      }
      return enviados;
    },
    onSuccess: (n) => {
      queryClient.invalidateQueries({ queryKey: ['delivery_documents'] });
      toast({ title: `${n} arquivo(s) anexado(s) ao termo de entrega` });
    },
    onError: (error: Error) => {
      queryClient.invalidateQueries({ queryKey: ['delivery_documents'] });
      toast({ title: 'Erro ao anexar termo', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

export function useDeleteTermoEntrega() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (t: TermoEntrega) => {
      const { error } = await (supabase as any).from('delivery_documents').delete().eq('id', t.id);
      if (error) throw error;
      await supabase.storage.from(BUCKET_TERMOS).remove([t.file_path]);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['delivery_documents'] });
      toast({ title: 'Arquivo removido' });
    },
    onError: (error: Error) => {
      toast({ title: 'Erro ao remover arquivo', description: friendlyDbError(error), variant: 'destructive' });
    },
  });
}

/** Abre o arquivo do termo numa nova aba (link temporário de 10 min). */
export async function abrirTermoEntrega(t: TermoEntrega) {
  const aba = window.open('about:blank', '_blank');
  try {
    const { data, error } = await supabase.storage.from(BUCKET_TERMOS).createSignedUrl(t.file_path, 600);
    if (error || !data?.signedUrl) throw error ?? new Error('Não foi possível abrir o arquivo.');
    if (aba) { aba.opener = null; aba.location.href = data.signedUrl; } else window.location.href = data.signedUrl;
  } catch (e) {
    aba?.close();
    throw e;
  }
}
