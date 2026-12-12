// Cálculos da ficha do veículo e dos cartões da Frota. Funções puras (sem
// banco), para poderem ser testadas e reaproveitadas no futuro painel geral.
import { statusVencimento, type VencStatus } from './vencimento';

/** Documentos que aparecem como etiqueta no cartão do veículo. */
export const DOCS_CARTAO: { value: string; label: string }[] = [
  { value: 'LICENCIAMENTO', label: 'Licenciamento' },
  { value: 'SEGURO', label: 'Seguro' },
  { value: 'REVISAO', label: 'Revisão' },
];

export interface DocValidade {
  machinery_id: string;
  doc_type: string;
  validade: string | null;
}

/**
 * Para cada item e tipo de documento, a validade MAIS RECENTE: quando um
 * documento é renovado, o novo registro (validade maior) é o que vale.
 * Resultado: { [machinery_id]: { [doc_type]: 'aaaa-mm-dd' } }.
 */
export function docsPorItem(docs: DocValidade[]): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const d of docs) {
    if (!d.validade || !d.machinery_id) continue;
    const v = String(d.validade).slice(0, 10);
    const m = (out[d.machinery_id] ||= {});
    if (!m[d.doc_type] || v > m[d.doc_type]) m[d.doc_type] = v;
  }
  return out;
}

const PESO: Record<VencStatus, number> = { ok: 0, proximo: 1, vencido: 2 };

/** Pior situação entre várias datas (vencido > próximo > ok). */
export function piorStatus(validades: (string | null | undefined)[]): VencStatus | null {
  let pior: VencStatus | null = null;
  for (const v of validades) {
    if (!v) continue;
    const s = statusVencimento(v).status;
    if (pior === null || PESO[s] > PESO[pior]) pior = s;
  }
  return pior;
}

export interface ItemPendencia {
  id: string;
  is_active?: boolean | null;
  vinculo?: string | null;
  vinculo_fim?: string | null;
}

/**
 * Quantas pendências o item tem: documentos (última validade de cada tipo)
 * vencidos ou perto de vencer + término do vínculo (cedido/locado/consórcio).
 */
export function contarPendencias(item: ItemPendencia, docsDoItem: Record<string, string> | undefined): number {
  let n = 0;
  for (const v of Object.values(docsDoItem || {})) {
    if (statusVencimento(v).status !== 'ok') n++;
  }
  if (item.vinculo && item.vinculo !== 'proprio' && item.vinculo_fim) {
    if (statusVencimento(item.vinculo_fim).status !== 'ok') n++;
  }
  return n;
}

// ─── Custos ──────────────────────────────────────────────────────────────────
export interface AbastecimentoResumo { liters: number | string | null; price_per_liter?: number | string | null }
export interface ManutencaoResumo { cost: number | string | null }
export interface MultaResumo { valor: number | string | null; status?: string | null }

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export function resumoCustos(p: {
  abastecimentos: AbastecimentoResumo[];
  manutencoes?: ManutencaoResumo[];
  multas?: MultaResumo[];
}) {
  let litros = 0, combustivel = 0, semPreco = 0;
  for (const a of p.abastecimentos) {
    const l = num(a.liters);
    litros += l;
    const preco = num(a.price_per_liter);
    if (preco > 0) combustivel += l * preco;
    else if (l > 0) semPreco++;
  }
  const manutencao = (p.manutencoes || []).reduce((s, m) => s + num(m.cost), 0);
  // Multa cancelada não é custo.
  const multas = (p.multas || []).filter((m) => m.status !== 'cancelada').reduce((s, m) => s + num(m.valor), 0);
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return {
    litros: r2(litros),
    combustivel: r2(combustivel),
    abastecimentosSemPreco: semPreco,
    manutencao: r2(manutencao),
    multas: r2(multas),
    total: r2(combustivel + manutencao + multas),
  };
}

// ─── Linha do tempo ──────────────────────────────────────────────────────────
export type EventoTipo = 'abastecimento' | 'manutencao' | 'viagem' | 'multa' | 'documento' | 'atendimento';

export interface Evento {
  id: string;
  tipo: EventoTipo;
  data: string; // aaaa-mm-dd (ou data/hora ISO)
  titulo: string;
  detalhe?: string | null;
}

/** Junta os eventos de todas as fontes, mais recentes primeiro; ignora sem data. */
export function montarLinhaDoTempo(grupos: Evento[][]): Evento[] {
  return grupos
    .flat()
    .filter((e) => !!e.data)
    .sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
}
