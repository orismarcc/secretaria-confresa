// Viagens da Frota (etapa 3a) — regras puras usadas pelas telas.
// O banco é quem garante (conflito de agenda, manutenção, aprovação); aqui só
// antecipamos os avisos para a pessoa corrigir antes de salvar.

export type StatusViagem = 'solicitada' | 'programada' | 'recusada' | 'em_andamento' | 'concluida' | 'cancelada';

export const STATUS_VIAGEM: { value: StatusViagem; label: string; classe: string }[] = [
  { value: 'solicitada', label: 'Pedido', classe: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300' },
  { value: 'programada', label: 'Aprovada', classe: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300' },
  { value: 'em_andamento', label: 'Em viagem', classe: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
  { value: 'concluida', label: 'Concluída', classe: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
  { value: 'recusada', label: 'Recusada', classe: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300' },
  { value: 'cancelada', label: 'Cancelada', classe: 'bg-muted text-muted-foreground' },
];
export const statusViagemInfo = (s: string) =>
  STATUS_VIAGEM.find((x) => x.value === s) ?? { value: s as StatusViagem, label: s, classe: 'bg-muted text-muted-foreground' };

/** Situações que ocupam a agenda (o banco bloqueia sobreposição só entre elas). */
export const OCUPA_AGENDA: StatusViagem[] = ['programada', 'em_andamento'];

export interface ViagemAgenda {
  id: string;
  machinery_id: string;
  condutor_id: string | null;
  status: string;
  saida_prevista: string | null;
  retorno_previsto: string | null;
}

/** Sobrepõe? Intervalos [início, fim) — encostar (um termina quando o outro começa) não conflita. */
export function sobrepoe(aIni: string, aFim: string, bIni: string, bFim: string): boolean {
  return new Date(aIni).getTime() < new Date(bFim).getTime() && new Date(bIni).getTime() < new Date(aFim).getTime();
}

/** Reservas aprovadas/em andamento que batem com o horário do veículo ou do condutor. */
export function conflitosDe(
  alvo: { id?: string | null; machinery_id: string; condutor_id: string | null; saida_prevista: string; retorno_previsto: string },
  todas: ViagemAgenda[],
): { veiculo: ViagemAgenda[]; condutor: ViagemAgenda[] } {
  const ativas = todas.filter((v) =>
    v.id !== alvo.id && OCUPA_AGENDA.includes(v.status as StatusViagem) && v.saida_prevista && v.retorno_previsto &&
    sobrepoe(alvo.saida_prevista, alvo.retorno_previsto, v.saida_prevista, v.retorno_previsto));
  return {
    veiculo: ativas.filter((v) => v.machinery_id === alvo.machinery_id),
    condutor: alvo.condutor_id ? ativas.filter((v) => v.condutor_id === alvo.condutor_id) : [],
  };
}

/** Junta data (aaaa-mm-dd) e hora (hh:mm) locais num ISO; vazio se faltar algo. */
export function juntarDataHora(data: string, hora: string): string {
  if (!data || !hora) return '';
  const d = new Date(`${data}T${hora}:00`);
  return isNaN(d.getTime()) ? '' : d.toISOString();
}

/** Separa um ISO em data e hora locais (para os campos do formulário). */
export function separarDataHora(iso?: string | null): { data: string; hora: string } {
  if (!iso) return { data: '', hora: '' };
  const d = new Date(iso);
  if (isNaN(d.getTime())) return { data: '', hora: '' };
  const p = (n: number) => String(n).padStart(2, '0');
  return { data: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, hora: `${p(d.getHours())}:${p(d.getMinutes())}` };
}

/** Agrupa por dia local da saída prevista, em ordem cronológica. */
export function agruparPorDia<T extends { saida_prevista?: string | null }>(lista: T[]): [string, T[]][] {
  const map = new Map<string, T[]>();
  [...lista]
    .sort((a, b) => (a.saida_prevista || '').localeCompare(b.saida_prevista || ''))
    .forEach((v) => {
      const k = separarDataHora(v.saida_prevista).data || 'sem-data';
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(v);
    });
  return Array.from(map.entries());
}

/** Distância percorrida (km), se os dois km existirem e fizerem sentido. */
export function kmPercorridos(v: { km_saida?: number | null; km_chegada?: number | null }): number | null {
  if (v.km_saida == null || v.km_chegada == null) return null;
  const d = Number(v.km_chegada) - Number(v.km_saida);
  return d >= 0 ? d : null;
}

// ── Trajeto ──
export type TipoPontoViagem = 'saida' | 'parada' | 'destino' | 'retorno';
export const ROTULO_PONTO: Record<TipoPontoViagem, string> = {
  saida: 'Saída', parada: 'Parada', destino: 'Chegada ao destino', retorno: 'Retorno',
};
export const COR_PONTO: Record<TipoPontoViagem, string> = {
  saida: '#2563eb', parada: '#64748b', destino: '#16a34a', retorno: '#9333ea',
};

/** Ponto válido para o mapa (não vazio, não 0,0, dentro dos limites). */
export function pontoValido(p?: { lat: number; lng: number } | null): boolean {
  return !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && !(p.lat === 0 && p.lng === 0)
    && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
}

/** Maior km já registrado no trajeto antes de um horário (para avisar km menor). */
export function kmAnterior(pontos: { km: number | null; registrado_em: string }[], quando: string): number | null {
  const t = new Date(quando).getTime();
  const kms = pontos.filter((p) => p.km != null && new Date(p.registrado_em).getTime() <= t).map((p) => Number(p.km));
  return kms.length ? Math.max(...kms) : null;
}
