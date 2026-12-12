// Etapa 2 da Frota: busca (só leitura) as leituras de hodômetro/horímetro e o
// que está ocupando cada veículo agora. Cada consulta é independente e
// tolerante: se uma falhar (ex.: perfil sem acesso), o restante continua e o
// item só aparece como "Disponível"/sem leitura — a tela nunca quebra.
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows } from '@/lib/fetchAll';
import {
  INICIO_ESTIMATIVA, leiturasPorItem, montarOcupacoes, type Leitura, type Ocupacoes, type ServicoHoras,
} from '@/lib/frotaSituacao';

async function tolerante<T>(fn: () => Promise<T[]>): Promise<T[]> {
  try { return await fn(); } catch { return []; }
}

export function useFrotaSituacao(habilitado = true) {
  // Chaves com o mesmo prefixo das telas de origem: salvar um abastecimento,
  // manutenção, viagem ou atendimento já atualiza estes dados.
  const abast = useQuery({
    queryKey: ['machinery_refuels', 'totals', 'leituras'],
    enabled: habilitado,
    queryFn: () => tolerante(() => fetchAllRows<any>(() => supabase
      .from('machinery_refuels')
      .select('id, machinery_id, hour_meter, refueled_at')
      .not('hour_meter', 'is', null)
      .order('id', { ascending: true }))),
  });
  const manut = useQuery({
    queryKey: ['maintenances', 'situacao'],
    enabled: habilitado,
    queryFn: () => tolerante(() => fetchAllRows<any>(() => supabase
      .from('machinery_maintenance')
      .select('id, machinery_id, hour_meter, started_at, ended_at')
      .or('hour_meter.not.is.null,ended_at.is.null')
      .order('id', { ascending: true }))),
  });
  const viagens = useQuery({
    queryKey: ['viagens', 'situacao'],
    enabled: habilitado,
    queryFn: () => tolerante(async () => {
      const { data, error } = await supabase.from('viagens').select('id, machinery_id, status').eq('status', 'em_andamento');
      if (error) throw error;
      return data ?? [];
    }),
  });
  // Km de saída/chegada das viagens (etapa 3a).
  const kmViagens = useQuery({
    queryKey: ['viagens', 'km'],
    enabled: habilitado,
    queryFn: () => tolerante(() => fetchAllRows<any>(() => supabase
      .from('viagens')
      .select('id, machinery_id, km_saida, km_chegada, saida_em, chegada_em, saida_prevista, data_saida')
      .or('km_saida.not.is.null,km_chegada.not.is.null')
      .order('id', { ascending: true }))),
  });
  const servicos = useQuery({
    queryKey: ['services', 'frota_em_servico'],
    enabled: habilitado,
    queryFn: () => tolerante(async () => {
      const { data, error } = await supabase.from('services').select('id, machinery_id, status')
        .eq('status', 'in_progress').not('machinery_id', 'is', null);
      if (error) throw error;
      return data ?? [];
    }),
  });
  // Horas trabalhadas (horímetro estimado): só atendimentos concluídos a partir de 12/12/2026.
  const horas = useQuery({
    queryKey: ['services', 'frota_horas'],
    enabled: habilitado,
    queryFn: () => tolerante(() => fetchAllRows<any>(() => supabase
      .from('services')
      .select('id, machinery_id, completed_at, worked_hours')
      .eq('status', 'completed')
      .not('machinery_id', 'is', null)
      .not('worked_hours', 'is', null)
      .gte('completed_at', INICIO_ESTIMATIVA)
      .order('id', { ascending: true }))),
  });
  const fotos = useQuery({
    queryKey: ['service_photos', 'odometro'],
    enabled: habilitado,
    queryFn: () => tolerante(() => fetchAllRows<any>(() => supabase
      .from('service_photos')
      .select('id, odometer_km, captured_at, created_at, services!inner(machinery_id)')
      .not('odometer_km', 'is', null)
      .order('id', { ascending: true }))),
  });

  const leituras = useMemo(() => {
    const l: Leitura[] = [];
    (abast.data || []).forEach((r: any) => l.push({ machinery_id: r.machinery_id, valor: Number(r.hour_meter), data: r.refueled_at, origem: 'abastecimento' }));
    (manut.data || []).forEach((r: any) => {
      if (r.hour_meter != null) l.push({ machinery_id: r.machinery_id, valor: Number(r.hour_meter), data: r.started_at, origem: 'manutencao' });
    });
    (kmViagens.data || []).forEach((v: any) => {
      const quando = v.saida_em || v.saida_prevista || v.data_saida;
      if (v.km_saida != null) l.push({ machinery_id: v.machinery_id, valor: Number(v.km_saida), data: quando, origem: 'viagem', ref: v.id });
      if (v.km_chegada != null) l.push({ machinery_id: v.machinery_id, valor: Number(v.km_chegada), data: v.chegada_em || quando, origem: 'viagem', ref: v.id });
    });
    (fotos.data || []).forEach((r: any) => {
      const mid = r.services?.machinery_id;
      if (mid) l.push({ machinery_id: mid, valor: Number(r.odometer_km), data: r.captured_at || r.created_at, origem: 'logistica' });
    });
    return leiturasPorItem(l);
  }, [abast.data, manut.data, fotos.data, kmViagens.data]);

  const ocupacoes: Ocupacoes = useMemo(() => montarOcupacoes({
    manutencoes: manut.data as any[],
    viagens: viagens.data as any[],
    servicos: servicos.data as any[],
  }), [manut.data, viagens.data, servicos.data]);

  const horasPorItem = useMemo(() => {
    const map: Record<string, ServicoHoras[]> = {};
    (horas.data || []).forEach((s: any) => { (map[s.machinery_id] ||= []).push(s); });
    return map;
  }, [horas.data]);

  return { leituras, ocupacoes, horasPorItem };
}
