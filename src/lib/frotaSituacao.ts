// Etapa 2 da Frota: leitura atual de hodômetro/horímetro e situação automática.
// Funções puras — só leem o que já está cadastrado; nada é gravado.
//
// Leituras: o painel do veículo só sobe. Por isso a leitura atual é a MAIOR
// entre o cadastro e as leituras lançadas (abastecimentos, manutenções e fotos
// de odômetro da logística). Os formulários avisam quando alguém digita um
// valor menor que a última leitura, para um erro de digitação não "voltar" o
// painel nem ficar escondido.
import { numeroOuNulo } from './frotaTecnico';

export type OrigemLeitura = 'cadastro' | 'abastecimento' | 'manutencao' | 'logistica' | 'viagem';

export interface Leitura {
  machinery_id: string;
  valor: number;
  data: string | null;
  origem: OrigemLeitura;
  /** id do registro de origem (ex.: a viagem), para não comparar uma leitura com ela mesma */
  ref?: string;
}

export interface LeituraAtual {
  valor: number;
  data: string | null;
  origem: OrigemLeitura;
  unidade: 'km' | 'h';
}

export const ORIGEM_LABEL: Record<OrigemLeitura, string> = {
  cadastro: 'cadastro',
  abastecimento: 'abastecimento',
  manutencao: 'manutenção',
  logistica: 'foto do odômetro',
  viagem: 'viagem',
};

const num = (v: unknown): number | null => {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

/** Veículo mede em km (hodômetro); maquinário em horas (horímetro). */
export const unidadeDo = (kind?: string | null): 'km' | 'h' => (kind === 'veiculo' ? 'km' : 'h');

/** Agrupa as leituras por item. Fotos de odômetro (km) só contam para veículos. */
export function leiturasPorItem(leituras: Leitura[]): Record<string, Leitura[]> {
  const map: Record<string, Leitura[]> = {};
  for (const l of leituras) {
    if (!l.machinery_id || num(l.valor) == null) continue;
    (map[l.machinery_id] ||= []).push(l);
  }
  return map;
}

/** Maior leitura entre o cadastro e as lançadas. Empate: a mais recente. */
export function leituraAtual(
  item: { kind?: string | null; hodometro_atual?: number | null; horimetro_atual?: number | null; updated_at?: string | null },
  leituras: Leitura[] = [],
): LeituraAtual | null {
  const unidade = unidadeDo(item.kind);
  const doCadastro = num(unidade === 'km' ? item.hodometro_atual : item.horimetro_atual);
  const candidatas: Leitura[] = leituras.filter((l) =>
    num(l.valor) != null && ((l.origem !== 'logistica' && l.origem !== 'viagem') || unidade === 'km'));
  // Data do cadastro = última edição do item (conservador: na estimativa, só
  // contam horas trabalhadas DEPOIS dela — nunca soma duas vezes).
  if (doCadastro != null) candidatas.push({ machinery_id: '', valor: doCadastro, data: item.updated_at ?? null, origem: 'cadastro' });
  if (candidatas.length === 0) return null;
  const melhor = candidatas.reduce((a, b) => {
    const va = Number(a.valor), vb = Number(b.valor);
    if (vb > va) return b;
    if (vb < va) return a;
    return (b.data || '') > (a.data || '') ? b : a;
  });
  return { valor: Number(melhor.valor), data: melhor.data, origem: melhor.origem, unidade };
}

/** Aviso para o formulário: leitura digitada menor que a atual (provável erro). */
export function avisoLeitura(digitado: string, atual: LeituraAtual | null): string | null {
  if (!atual || !digitado.trim()) return null;
  const n = numeroOuNulo(digitado);
  if (n == null || n >= atual.valor) return null;
  return `Menor que a última leitura (${formatarLeitura(atual)}). Confira se digitou certo.`;
}

export function formatarLeitura(l: Pick<LeituraAtual, 'valor' | 'unidade'>): string {
  return `${l.valor.toLocaleString('pt-BR', { maximumFractionDigits: l.unidade === 'h' ? 1 : 0 })} ${l.unidade}`;
}

// ── Situação automática ─────────────────────────────────────────────────────

export type Situacao = 'inativo' | 'manutencao' | 'viagem' | 'servico' | 'disponivel';

export const SITUACOES: { value: Situacao; label: string; classe: string }[] = [
  { value: 'disponivel', label: 'Disponível', classe: 'text-emerald-700 border-emerald-500/40 dark:text-emerald-400' },
  { value: 'servico', label: 'Em serviço', classe: 'text-sky-700 border-sky-500/40 dark:text-sky-400' },
  { value: 'viagem', label: 'Em viagem', classe: 'text-violet-700 border-violet-500/40 dark:text-violet-400' },
  { value: 'manutencao', label: 'Em manutenção', classe: 'text-amber-700 border-amber-500/40 dark:text-amber-400' },
  { value: 'inativo', label: 'Inativo', classe: 'text-muted-foreground' },
];
export const situacaoInfo = (s: Situacao) => SITUACOES.find((x) => x.value === s)!;

export interface Ocupacoes {
  /** ids com manutenção sem término */
  manutencao: Set<string>;
  /** ids com viagem "em andamento" */
  viagem: Set<string>;
  /** ids com atendimento em execução */
  servico: Set<string>;
}

export const OCUPACOES_VAZIAS: Ocupacoes = { manutencao: new Set(), viagem: new Set(), servico: new Set() };

/** Ordem: inativo > em manutenção > em viagem > em serviço > disponível. */
export function situacaoDo(item: { id: string; is_active: boolean }, oc: Ocupacoes = OCUPACOES_VAZIAS): Situacao {
  if (!item.is_active) return 'inativo';
  if (oc.manutencao.has(item.id)) return 'manutencao';
  if (oc.viagem.has(item.id)) return 'viagem';
  if (oc.servico.has(item.id)) return 'servico';
  return 'disponivel';
}

export function montarOcupacoes(dados: {
  manutencoes?: { machinery_id: string | null; ended_at: string | null }[];
  viagens?: { machinery_id: string | null; status: string | null }[];
  servicos?: { machinery_id: string | null; status: string | null }[];
}): Ocupacoes {
  const ids = <T extends { machinery_id: string | null }>(l: T[] | undefined, f: (x: T) => boolean) =>
    new Set((l || []).filter((x) => x.machinery_id && f(x)).map((x) => x.machinery_id as string));
  return {
    manutencao: ids(dados.manutencoes, (m) => !m.ended_at),
    viagem: ids(dados.viagens, (v) => v.status === 'em_andamento'),
    servico: ids(dados.servicos, (s) => s.status === 'in_progress'),
  };
}

// ── Horímetro estimado (maquinário) ─────────────────────────────────────────
// Combinado em 12/12/2026: só conta horas trabalhadas de atendimentos
// concluídos DE HOJE EM DIANTE — nada retroativo.
export const INICIO_ESTIMATIVA = '2026-12-12T04:00:00.000Z'; // 12/12/2026 00:00 em Cuiabá

export interface ServicoHoras { machinery_id: string | null; completed_at: string | null; worked_hours: number | null }

export interface Estimativa {
  valor: number;
  /** horas de atendimentos somadas à última leitura real */
  horas: number;
  base: LeituraAtual;
}

/** Última leitura real + horas trabalhadas nos atendimentos concluídos depois dela (e a partir de 12/12/2026). */
export function horimetroEstimado(base: LeituraAtual | null, servicos: ServicoHoras[] = []): Estimativa | null {
  if (!base || base.unidade !== 'h') return null;
  const desde = [base.data || '', INICIO_ESTIMATIVA].sort().pop()!;
  const desdeMs = new Date(desde).getTime();
  const horas = servicos.reduce((soma, s) => {
    const h = Number(s.worked_hours);
    if (!s.completed_at || !Number.isFinite(h) || h <= 0) return soma;
    return new Date(s.completed_at).getTime() > desdeMs ? soma + h : soma;
  }, 0);
  if (horas <= 0) return null;
  return { valor: Math.round((base.valor + horas) * 10) / 10, horas: Math.round(horas * 10) / 10, base };
}
