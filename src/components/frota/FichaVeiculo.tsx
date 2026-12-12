import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  Dialog, DialogContent, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Droplet, Wrench, Route, AlertTriangle, FileText, Pencil, Receipt, Gauge, CalendarClock, ClipboardCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMachineryRefuels, useFleetDocuments } from '@/hooks/useSupabaseData';
import { useMaintenances } from '@/hooks/useMaintenanceData';
import { useViagens, useMultas, VIAGEM_STATUS, MULTA_STATUS } from '@/hooks/useTransito';
import { statusVencimento, vencClasses, vencLabel, fleetDocLabel } from '@/lib/vencimento';
import { vinculoBadgeClass, vinculoLabel } from '@/lib/vinculo';
import { docsPorItem, resumoCustos, montarLinhaDoTempo, type Evento } from '@/lib/frotaFicha';
import { FotoItem, subtituloItem, type ItemFrota } from './VeiculoCard';
import { formatarLeitura, situacaoInfo, ORIGEM_LABEL, type Estimativa, type LeituraAtual, type ServicoHoras, type Situacao } from '@/lib/frotaSituacao';

export interface ItemFicha extends ItemFrota {
  chassis?: string | null;
  fuel_type?: string | null;
  vinculo_origem?: string | null;
  vinculo_inicio?: string | null;
  vinculo_fim?: string | null;
  renavam?: string | null;
  numero_serie?: string | null;
  capacidade_tanque?: number | null;
  hodometro_atual?: number | null;
  horimetro_atual?: number | null;
}

interface Props {
  item: ItemFicha | null;
  foto?: string | null;
  operadores?: string[];
  /** Etapa 2: situação automática e leitura atual (maior entre cadastro e lançamentos). */
  situacao?: Situacao;
  leitura?: LeituraAtual | null;
  estimativa?: Estimativa | null;
  /** Atendimentos concluídos com horas trabalhadas (a partir de 12/12/2026). */
  atendimentos?: ServicoHoras[];
  /** Admin: vê custos, manutenções, viagens e multas e pode editar. Assistente: só combustível e documentos. */
  completo: boolean;
  transitionName?: string;
  onOpenChange: (open: boolean) => void;
  onEditar?: () => void;
  onDocumentos: () => void;
  onAbastecer: () => void;
}

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dia = (d?: string | null) => (d ? format(new Date(String(d).slice(0, 10) + 'T12:00:00'), 'dd/MM/yyyy') : '—');
const nf = (v: number | string | null | undefined, casas = 0) =>
  v == null || v === '' ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: casas });

const ICONE: Record<Evento['tipo'], { icon: React.ElementType; cor: string }> = {
  abastecimento: { icon: Droplet, cor: 'text-blue-600 bg-blue-500/10' },
  manutencao: { icon: Wrench, cor: 'text-amber-700 bg-amber-500/10' },
  viagem: { icon: Route, cor: 'text-violet-700 bg-violet-500/10' },
  multa: { icon: AlertTriangle, cor: 'text-red-700 bg-red-500/10' },
  documento: { icon: FileText, cor: 'text-emerald-700 bg-emerald-500/10' },
  atendimento: { icon: ClipboardCheck, cor: 'text-sky-700 bg-sky-500/10' },
};

/** Ficha do veículo/máquina. Abre por cima da lista; não altera nenhum dado. */
export function FichaVeiculo(props: Props) {
  const { item, onOpenChange } = props;
  return (
    <Dialog open={!!item} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl p-0 gap-0 overflow-x-hidden">
        {item && (props.completo ? <FichaCompleta {...props} item={item} /> : <FichaCorpo {...props} item={item} />)}
      </DialogContent>
    </Dialog>
  );
}

// Só o admin carrega manutenções, viagens e multas (o assistente não tem acesso a essas telas).
function FichaCompleta(props: Props & { item: ItemFicha }) {
  const { data: manut = [] } = useMaintenances();
  const { data: viagens = [] } = useViagens();
  const { data: multas = [] } = useMultas();
  const id = props.item.id;
  return (
    <FichaCorpo
      {...props}
      manutencoes={manut.filter((m) => m.machinery_id === id)}
      viagens={(viagens as any[]).filter((v) => v.machinery_id === id)}
      multas={(multas as any[]).filter((m) => m.machinery_id === id)}
    />
  );
}

function FichaCorpo({
  item, foto, operadores = [], situacao, leitura, estimativa, atendimentos = [], completo, transitionName, onEditar, onDocumentos, onAbastecer,
  manutencoes = [], viagens = [], multas = [],
}: Props & { item: ItemFicha; manutencoes?: any[]; viagens?: any[]; multas?: any[] }) {
  const { data: abast = [] } = useMachineryRefuels(item.id);
  const { data: docs = [] } = useFleetDocuments(item.id);
  const [verTudo, setVerTudo] = useState(false);
  const veiculo = item.kind === 'veiculo';
  const un = veiculo ? 'km' : 'h';
  const painel = veiculo ? 'hodômetro' : 'horímetro';
  const sit = situacao ? situacaoInfo(situacao) : null;
  const origemReal = (l: LeituraAtual) =>
    (l.origem === 'cadastro' ? 'informado no cadastro' : `${ORIGEM_LABEL[l.origem]} de ${dia(l.data)}`);
  const textoLeitura = estimativa
    ? `≈ ${formatarLeitura({ valor: estimativa.valor, unidade: 'h' })}`
    : leitura ? formatarLeitura(leitura) : '—';
  const origemLeitura = estimativa
    ? `estimado: ${formatarLeitura(estimativa.base)} (${origemReal(estimativa.base)}) + ${nf(estimativa.horas, 1)} h de atendimentos`
    : leitura ? origemReal(leitura) : 'sem leitura registrada';

  const docsAtuais = useMemo(() => docsPorItem(docs as any[])[item.id] || {}, [docs, item.id]);
  const custos = useMemo(
    () => resumoCustos({ abastecimentos: abast as any[], manutencoes, multas }),
    [abast, manutencoes, multas],
  );

  const eventos = useMemo(() => montarLinhaDoTempo([
    (abast as any[]).map((a) => {
      const preco = Number(a.price_per_liter) || 0;
      const partes = [
        preco > 0 ? `${brl(preco)}/L · ${brl(preco * Number(a.liters || 0))}` : null,
        a.hour_meter != null ? `${painel} ${nf(a.hour_meter, 1)} ${un}` : null,
        a.note || null,
      ].filter(Boolean);
      return { id: `a-${a.id}`, tipo: 'abastecimento' as const, data: a.refueled_at, titulo: `Abastecimento · ${nf(a.liters, 2)} L`, detalhe: partes.join(' · ') || null };
    }),
    manutencoes.map((m) => ({
      id: `m-${m.id}`, tipo: 'manutencao' as const, data: m.started_at,
      titulo: `Manutenção${m.ended_at ? '' : ' (em aberto)'}`,
      detalhe: [m.description, m.hour_meter != null ? `${painel} ${nf(m.hour_meter, 1)} ${un}` : null, m.cost ? brl(Number(m.cost)) : null].filter(Boolean).join(' · '),
    })),
    viagens.map((v) => ({
      id: `v-${v.id}`, tipo: 'viagem' as const, data: v.data_saida,
      titulo: `Viagem · ${[v.origem, v.destino].filter(Boolean).join(' → ') || 'sem trajeto'}`,
      detalhe: [VIAGEM_STATUS.find((s) => s.value === v.status)?.label, v.condutores?.name, v.finalidade].filter(Boolean).join(' · '),
    })),
    multas.map((m) => ({
      id: `mu-${m.id}`, tipo: 'multa' as const, data: m.data,
      titulo: `Multa${m.valor ? ` · ${brl(Number(m.valor))}` : ''}`,
      detalhe: [m.infracao, MULTA_STATUS.find((s) => s.value === m.status)?.label].filter(Boolean).join(' · '),
    })),
    atendimentos.map((s, i) => ({
      id: `s-${i}-${s.completed_at}`, tipo: 'atendimento' as const, data: s.completed_at || '',
      titulo: `Atendimento concluído · ${nf(s.worked_hours, 1)} h trabalhadas`,
      detalhe: null,
    })),
    (docs as any[]).map((d) => ({
      id: `d-${d.id}`, tipo: 'documento' as const, data: d.created_at,
      titulo: `Documento · ${fleetDocLabel(d.doc_type)}`,
      detalhe: d.validade ? `validade ${dia(d.validade)}` : d.description,
    })),
  ]), [abast, manutencoes, viagens, multas, docs, atendimentos, painel, un]);

  // Alertas automáticos: só leitura do que já está cadastrado.
  const alertas: { texto: string; nivel: 'vencido' | 'proximo' }[] = [];
  Object.entries(docsAtuais).forEach(([tipo, v]) => {
    const st = statusVencimento(v).status;
    if (st !== 'ok') alertas.push({ texto: `${fleetDocLabel(tipo)}: ${vencLabel(v)} (${dia(v)})`, nivel: st });
  });
  if (item.vinculo && item.vinculo !== 'proprio' && item.vinculo_fim) {
    const st = statusVencimento(item.vinculo_fim).status;
    if (st !== 'ok') alertas.push({ texto: `Término do vínculo (${vinculoLabel(item.vinculo)}): ${vencLabel(item.vinculo_fim)}`, nivel: st });
  }
  const abertas = manutencoes.filter((m) => !m.ended_at);
  if (abertas.length) alertas.push({ texto: `Em manutenção desde ${dia(abertas[0].started_at)}`, nivel: 'proximo' });
  const emViagem = viagens.find((v) => v.status === 'em_andamento');
  if (emViagem) alertas.push({ texto: `Em viagem: ${[emViagem.origem, emViagem.destino].filter(Boolean).join(' → ')}`, nivel: 'proximo' });
  const multasPend = multas.filter((m) => ['pendente', 'vencida'].includes(m.status));
  if (multasPend.length) alertas.push({ texto: `${multasPend.length} multa(s) pendente(s)`, nivel: 'vencido' });

  const sub = subtituloItem(item);
  const lista = verTudo ? eventos : eventos.slice(0, 10);

  const dados: [string, React.ReactNode][] = [
    ['Tipo', veiculo ? 'Veículo' : 'Maquinário'],
    ['Nº de patrimônio', item.patrimony_number || '—'],
    ...(veiculo ? [['Placa', item.placa || '—'], ['RENAVAM', item.renavam || '—']] as [string, string][] : []),
    ['Marca / modelo', [item.marca, item.modelo].filter(Boolean).join(' ') || '—'],
    ['Ano fab. / modelo', [item.ano_fabricacao, item.ano_modelo].filter(Boolean).join(' / ') || '—'],
    ['Chassi', item.chassis || '—'],
    ...(!veiculo ? [['Nº de série', item.numero_serie || '—']] as [string, string][] : []),
    ['Combustível', item.fuel_type || '—'],
    ['Tanque', item.capacidade_tanque ? `${nf(item.capacidade_tanque)} L` : '—'],
    [veiculo ? 'Hodômetro' : 'Horímetro', leitura ? `${textoLeitura} (${origemLeitura})` : '—'],
    ['Vínculo', item.vinculo && item.vinculo !== 'proprio'
      ? `${vinculoLabel(item.vinculo)}${item.vinculo_origem ? ` · ${item.vinculo_origem}` : ''}${item.vinculo_inicio ? ` · desde ${dia(item.vinculo_inicio)}` : ''}${item.vinculo_fim ? ` até ${dia(item.vinculo_fim)}` : ''}`
      : 'Próprio'],
    ['Operador(es)', operadores.length ? operadores.join(', ') : '—'],
  ];

  return (
    <div className="ficha-veiculo">
      {/* Topo: foto + identificação */}
      <div className="relative">
        <FotoItem m={item} foto={foto} className="h-48 sm:h-60 w-full" transitionName={transitionName} />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/40 to-transparent p-4 pt-10 text-white">
          <DialogTitle className="text-xl sm:text-2xl font-bold leading-tight">{item.name}</DialogTitle>
          <DialogDescription className="text-white/85 text-sm">{sub || (veiculo ? 'Veículo' : 'Maquinário')}</DialogDescription>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {sit ? (
              <Badge variant="outline" className={cn('bg-white/90', sit.classe)}>{sit.label}</Badge>
            ) : (
              <Badge className={cn('border-0', item.is_active ? 'bg-emerald-600' : 'bg-zinc-600')}>{item.is_active ? 'Ativo' : 'Inativo'}</Badge>
            )}
            <Badge variant="outline" className={cn('bg-white/90', vinculoBadgeClass(item.vinculo))}>{vinculoLabel(item.vinculo)}</Badge>
            {item.patrimony_number && <Badge variant="outline" className="bg-white/90 text-foreground">Pat. {item.patrimony_number}</Badge>}
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-5 ficha-corpo">
        {/* Números principais */}
        <div className={cn('grid grid-cols-2 gap-2', completo ? 'sm:grid-cols-5' : 'sm:grid-cols-2')}>
          <Kpi icon={Gauge} rotulo={veiculo ? 'Hodômetro' : 'Horímetro'} valor={textoLeitura} extra={origemLeitura} />
          <Kpi icon={Droplet} rotulo="Combustível" valor={`${nf(custos.litros)} L`} extra={completo && custos.combustivel > 0 ? brl(custos.combustivel) : `${(abast as any[]).length} abastecimento(s)`} />
          {completo && (
            <>
              <Kpi icon={Wrench} rotulo="Manutenções" valor={brl(custos.manutencao)} extra={`${manutencoes.length} registro(s)`} />
              <Kpi icon={Route} rotulo="Viagens" valor={String(viagens.length)} extra={`${multas.length} multa(s)`} />
              <Kpi icon={Receipt} rotulo="Custo total" valor={brl(custos.total)} extra="combustível + manutenção + multas" destaque className="col-span-2 sm:col-span-1" />
            </>
          )}
        </div>
        {completo && custos.abastecimentosSemPreco > 0 && (
          <p className="text-[11px] text-muted-foreground -mt-3">
            {custos.abastecimentosSemPreco} abastecimento(s) sem preço por litro não entram no custo.
          </p>
        )}

        {/* Alertas */}
        <section>
          <h3 className="text-sm font-semibold mb-2">Alertas</h3>
          {alertas.length === 0 ? (
            <p className={cn('text-sm rounded-lg px-3 py-2', vencClasses('ok'))}>Nenhuma pendência.</p>
          ) : (
            <ul className="space-y-1.5">
              {alertas.map((a, i) => (
                <li key={i} className={cn('text-sm rounded-lg px-3 py-2', vencClasses(a.nivel))}>{a.texto}</li>
              ))}
            </ul>
          )}
        </section>

        {/* Documentos */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold">Documentos</h3>
            <Button variant="ghost" size="sm" onClick={onDocumentos} className="h-7 text-xs">
              <FileText className="h-3.5 w-3.5 mr-1" /> Gerenciar
            </Button>
          </div>
          {Object.keys(docsAtuais).length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum documento com validade cadastrado.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(docsAtuais).map(([tipo, v]) => (
                <span key={tipo} className={cn('text-xs font-medium rounded-full px-2.5 py-1', vencClasses(statusVencimento(v).status))}>
                  {fleetDocLabel(tipo)} · {dia(v)}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Dados */}
        <section>
          <h3 className="text-sm font-semibold mb-2">Dados</h3>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
            {dados.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-dashed py-1">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="font-medium text-right break-all">{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Linha do tempo */}
        <section>
          <h3 className="text-sm font-semibold mb-2 flex items-center gap-1.5"><CalendarClock className="h-4 w-4" /> Linha do tempo</h3>
          {eventos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nada registrado ainda.</p>
          ) : (
            <ol className="relative border-l ml-3 space-y-3">
              {lista.map((e) => {
                const { icon: Icon, cor } = ICONE[e.tipo];
                return (
                  <li key={e.id} className="ml-5">
                    <span className={cn('absolute -left-3 flex h-6 w-6 items-center justify-center rounded-full ring-4 ring-background', cor)}>
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <p className="text-sm font-medium leading-tight">{e.titulo}</p>
                    <p className="text-xs text-muted-foreground">{dia(e.data)}{e.detalhe ? ` · ${e.detalhe}` : ''}</p>
                  </li>
                );
              })}
            </ol>
          )}
          {eventos.length > 10 && (
            <Button variant="link" size="sm" className="px-0 mt-1" onClick={() => setVerTudo((v) => !v)}>
              {verTudo ? 'Mostrar menos' : `Mostrar tudo (${eventos.length})`}
            </Button>
          )}
        </section>
      </div>

      {/* Ações */}
      <div className="sticky bottom-0 border-t bg-background/95 backdrop-blur p-3 flex flex-wrap justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onDocumentos}><FileText className="h-4 w-4 mr-1.5" /> Documentos</Button>
        <Button variant="outline" size="sm" onClick={onAbastecer}><Droplet className="h-4 w-4 mr-1.5 text-blue-500" /> Abastecer</Button>
        {onEditar && <Button size="sm" onClick={onEditar}><Pencil className="h-4 w-4 mr-1.5" /> Editar</Button>}
      </div>
    </div>
  );
}

function Kpi({ icon: Icon, rotulo, valor, extra, destaque, className }: {
  icon: React.ElementType; rotulo: string; valor: string; extra?: string; destaque?: boolean; className?: string;
}) {
  return (
    <div className={cn('rounded-lg border p-2.5 min-w-0', destaque && 'bg-primary/5 border-primary/30', className)}>
      <p className="text-[11px] text-muted-foreground flex items-center gap-1"><Icon className="h-3.5 w-3.5" /> {rotulo}</p>
      <p className="text-base sm:text-lg font-bold leading-tight mt-0.5">{valor}</p>
      {extra && <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">{extra}</p>}
    </div>
  );
}

