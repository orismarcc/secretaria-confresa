// Fila offline do condutor (Minhas viagens): cada etapa (saída, parada, destino,
// retorno) fica guardada no aparelho até ser enviada. Bancos PRÓPRIOS no
// IndexedDB — totalmente separados da fila do operador (operatorQueue.ts).
import { get, set, del, keys, createStore } from 'idb-keyval';

const etapasStore = createStore('viagem-condutor-etapas-db', 'etapas');
const fotosStore = createStore('viagem-condutor-fotos-db', 'fotos');

export type TipoEtapa = 'saida' | 'parada' | 'destino' | 'retorno';

export interface EtapaPendente {
  id: string;               // gerado no aparelho — o banco não grava duas vezes
  viagemId: string;
  tipo: TipoEtapa;
  quando: string;           // ISO — momento real (mesmo sem sinal)
  latitude: number;
  longitude: number;
  precisaoM: number | null;
  local: string | null;
  observacao: string | null;
  temFoto: boolean;
  fotoEnviada?: boolean;
  /** Erro definitivo do servidor (ex.: viagem cancelada). Fica visível para o condutor descartar. */
  erro?: string | null;
  tentativas?: number;
}

const chaveFoto = (id: string) => `foto-${id}`;

export async function guardarEtapa(e: Omit<EtapaPendente, 'temFoto'>, foto?: Blob | null): Promise<EtapaPendente> {
  const item: EtapaPendente = { ...e, temFoto: !!foto, fotoEnviada: false, erro: null, tentativas: 0 };
  // ArrayBuffer é mais estável que Blob no IndexedDB do Android (mesmo motivo da fila do operador).
  if (foto) await set(chaveFoto(e.id), await foto.arrayBuffer(), fotosStore);
  await set(e.id, item, etapasStore);
  return item;
}

export async function etapasPendentes(): Promise<EtapaPendente[]> {
  const ks = await keys(etapasStore);
  const itens = await Promise.all(ks.map((k) => get<EtapaPendente>(k, etapasStore)));
  return itens.filter((x): x is EtapaPendente => !!x).sort((a, b) => a.quando.localeCompare(b.quando));
}

export async function fotoDaEtapa(id: string): Promise<Blob | null> {
  const buf = await get<ArrayBuffer>(chaveFoto(id), fotosStore);
  return buf ? new Blob([buf], { type: 'image/jpeg' }) : null;
}

export async function atualizarEtapa(item: EtapaPendente): Promise<void> {
  await set(item.id, item, etapasStore);
}

export async function removerEtapa(id: string): Promise<void> {
  await del(id, etapasStore);
  await del(chaveFoto(id), fotosStore);
}

/** Caminho da foto no armazenamento: pasta = id da viagem (o banco confere). */
export const caminhoFoto = (e: Pick<EtapaPendente, 'viagemId' | 'id'>) => `${e.viagemId}/${e.id}.jpg`;

/** Erros que não adianta tentar de novo (regra do banco), x erros de rede. */
export function erroDefinitivo(e: { code?: string; message?: string } | null | undefined): boolean {
  if (!e) return false;
  if (e.code && ['23514', '42501', '23505', '23503', '22P02', 'P0001'].includes(e.code)) return true;
  return /condutor desta viagem|obrigatória|não pode|inválid|encerrada|aprovada|antes da saída|row-level security/i.test(e.message || '');
}
