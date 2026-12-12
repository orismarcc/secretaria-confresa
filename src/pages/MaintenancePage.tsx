// Manutenções da Frota, organizadas como as Associações:
//   Em aberto (o que está parado agora) · Histórico (busca e filtros) · Painel (números e gráficos).
// As gravações são as mesmas de antes (criar, editar, finalizar e excluir);
// a novidade é a leitura do painel (km/h) na entrada, que alimenta o
// hodômetro/horímetro automático da ficha do veículo.
import { Fragment, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { SearchInput } from '@/components/SearchInput';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Plus, Pencil, Trash2, Wrench, Clock, CalendarDays, User, CheckCircle, DollarSign, ListChecks,
  History, LayoutDashboard, Gauge, Timer,
} from 'lucide-react';
import { differenceInCalendarDays, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  BarChart, Bar, ComposedChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import { cn } from '@/lib/utils';
import { textIncludes } from '@/lib/text';
import { numeroOuNulo } from '@/lib/frotaTecnico';
import { avisoLeitura, leituraAtual } from '@/lib/frotaSituacao';
import { useFrotaSituacao } from '@/hooks/useFrotaSituacao';
import { useMachinery } from '@/hooks/useSupabaseData';
import { useOperators } from '@/hooks/useOperatorData';
import {
  useMaintenances, useCreateMaintenance, useUpdateMaintenance, useDeleteMaintenance,
  maintenanceMinutes, formatDuration, type MaintenanceRow,
} from '@/hooks/useMaintenanceData';

// ── Helpers de data/hora ─────────────────────────────────────────────────────
const parseTs = (raw: string) => new Date(raw.replace(' ', 'T'));
const buildIso = (date: string, time: string): string => new Date(`${date}T${time}:00`).toISOString();
const pad = (n: number) => String(n).padStart(2, '0');
const isoToParts = (raw: string | null): { date: string; time: string } => {
  if (!raw) return { date: '', time: '' };
  const d = parseTs(raw);
  if (isNaN(d.getTime())) return { date: '', time: '' };
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
};

interface FormState {
  machineryId: string;
  operatorId: string;
  date: string;
  startTime: string;
  endDate: string;
  endTime: string;
  cost: string;
  leitura: string;
  description: string;
}

const EMPTY: FormState = { machineryId: '', operatorId: 'none', date: '', startTime: '', endDate: '', endTime: '', cost: '', leitura: '', description: '' };

type Sub = 'abertas' | 'historico' | 'painel';
const SUBS: Sub[] = ['abertas', 'historico', 'painel'];

const MESES_ABREV = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const CHART_COLORS = ['#2D5A27', '#3a7d34', '#66a35b', '#8fbf83', '#c2843f', '#2563eb', '#7c3aed', '#db2777', '#0891b2', '#ca8a04', '#dc2626', '#059669'];
const fmtBRL = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const parseCost = (v: string): number | null => {
  if (!v.trim()) return null;
  const n = parseFloat(v.replace(/\./g, '').replace(',', '.'));
  return isNaN(n) ? null : n;
};
const unidadeDe = (kind?: string | null) => (kind === 'veiculo' ? 'km' : 'h');
const fmtLeitura = (v: number, kind?: string | null) =>
  `${Number(v).toLocaleString('pt-BR', { maximumFractionDigits: kind === 'veiculo' ? 0 : 1 })} ${unidadeDe(kind)}`;
const diasParado = (m: MaintenanceRow) => Math.max(0, differenceInCalendarDays(new Date(), parseTs(m.started_at)));

/** embedded: dentro da página Frota (sem moldura própria). */
export default function MaintenancePage({ embedded = false }: { embedded?: boolean } = {}) {
  const { data: maintenances = [], isLoading } = useMaintenances();
  const { data: machinery = [] } = useMachinery();
  const { data: operators = [] } = useOperators();
  const { leituras } = useFrotaSituacao();
  const createM = useCreateMaintenance();
  const updateM = useUpdateMaintenance();
  const deleteM = useDeleteMaintenance();

  const [params, setParams] = useSearchParams();
  const sub: Sub = SUBS.includes(params.get('sub') as Sub) ? (params.get('sub') as Sub) : 'abertas';
  const setSub = (s: string) => setParams((p) => { const n = new URLSearchParams(p); n.set('sub', s); return n; }, { replace: true });

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [finalizando, setFinalizando] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [toDelete, setToDelete] = useState<MaintenanceRow | null>(null);

  const machineryById = useMemo(() => {
    const map = new Map<string, any>();
    (machinery as any[]).forEach((m) => map.set(m.id, m));
    return map;
  }, [machinery]);
  const activeMachinery = useMemo(
    () => (machinery as any[]).filter((m) => m.is_active),
    [machinery],
  );
  const operatorName = useMemo(() => {
    const map = new Map<string, string>();
    (operators as any[]).forEach((o) => map.set(o.id, o.name));
    return map;
  }, [operators]);

  const abertas = useMemo(
    () => maintenances.filter((m) => !m.ended_at).sort((a, b) => parseTs(a.started_at).getTime() - parseTs(b.started_at).getTime()),
    [maintenances],
  );

  // ── Formulário ──────────────────────────────────────────────────────────────
  const openNew = () => {
    setEditingId(null);
    setFinalizando(false);
    const agora = new Date();
    setForm({ ...EMPTY, date: format(agora, 'yyyy-MM-dd'), startTime: format(agora, 'HH:mm') });
    setFormOpen(true);
  };

  const fillFrom = (m: MaintenanceRow): FormState => {
    const s = isoToParts(m.started_at);
    const e = isoToParts(m.ended_at);
    return {
      machineryId: m.machinery_id,
      operatorId: m.operator_id || 'none',
      date: s.date,
      startTime: s.time,
      endDate: e.date,
      endTime: e.time,
      cost: m.cost != null ? String(m.cost).replace('.', ',') : '',
      leitura: m.hour_meter != null ? String(m.hour_meter).replace('.', ',') : '',
      description: m.description,
    };
  };

  const openEdit = (m: MaintenanceRow) => {
    setEditingId(m.id);
    setFinalizando(false);
    setForm(fillFrom(m));
    setFormOpen(true);
  };

  /** Finalizar: abre o mesmo formulário com o término = agora, para já lançar o valor. */
  const openFinalizar = (m: MaintenanceRow) => {
    const agora = new Date();
    setEditingId(m.id);
    setFinalizando(true);
    setForm({ ...fillFrom(m), endDate: format(agora, 'yyyy-MM-dd'), endTime: format(agora, 'HH:mm') });
    setFormOpen(true);
  };

  const setF = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  const maquinaForm = form.machineryId ? machineryById.get(form.machineryId) : null;
  const kindForm = maquinaForm?.kind as string | undefined;
  // Aviso de leitura menor: compara com a maior leitura conhecida, sem contar a própria manutenção em edição.
  const leituraRef = useMemo(() => {
    if (!maquinaForm) return null;
    const lista = (leituras[maquinaForm.id] || []).filter((l) => {
      if (!editingId) return true;
      const propria = maintenances.find((x) => x.id === editingId);
      return !(l.origem === 'manutencao' && propria && Number(propria.hour_meter) === l.valor && propria.started_at === l.data);
    });
    return leituraAtual(maquinaForm, lista);
  }, [maquinaForm, leituras, editingId, maintenances]);
  const aviso = avisoLeitura(form.leitura, leituraRef);

  // Fim = data fim (ou a data de início, se não informada) + hora fim.
  const effectiveEndDate = form.endDate || form.date;
  const startMs = form.date && form.startTime ? new Date(`${form.date}T${form.startTime}:00`).getTime() : NaN;
  const endMs = form.endTime ? new Date(`${effectiveEndDate}T${form.endTime}:00`).getTime() : NaN;
  const invalidRange = !isNaN(startMs) && !isNaN(endMs) && endMs < startMs;
  // Fim só é válido com hora fim; se informar data fim sem hora, pedimos a hora.
  const endDateWithoutTime = !!form.endDate && !form.endTime;
  const leituraInvalida = form.leitura.trim() !== '' && numeroOuNulo(form.leitura) == null;
  const canSubmit =
    !!form.machineryId && !!form.date && !!form.startTime && !!form.description.trim()
    && !invalidRange && !endDateWithoutTime && !leituraInvalida;

  const handleSubmit = () => {
    if (!canSubmit) return;
    const payload = {
      machinery_id: form.machineryId,
      operator_id: form.operatorId !== 'none' ? form.operatorId : null,
      description: form.description.trim(),
      started_at: buildIso(form.date, form.startTime),
      ended_at: form.endTime ? buildIso(effectiveEndDate, form.endTime) : null,
      cost: parseCost(form.cost),
      hour_meter: numeroOuNulo(form.leitura),
    };
    if (editingId) {
      updateM.mutate({ id: editingId, ...payload }, { onSuccess: () => setFormOpen(false) });
    } else {
      createM.mutate(payload, { onSuccess: () => setFormOpen(false) });
    }
  };

  const confirmDelete = () => {
    if (toDelete) deleteM.mutate(toDelete.id, { onSuccess: () => setToDelete(null) });
  };

  const Moldura = embedded ? Fragment : AppLayout;
  return (
    <Moldura>
      {!embedded && (
        <PageHeader
          title="Manutenções"
          description="Registro de manutenções e reparos da frota"
          action={{ label: 'Nova manutenção', onClick: openNew, icon: <Plus className="h-4 w-4 mr-2" /> }}
        />
      )}

      <Tabs value={sub} onValueChange={setSub} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList className="grid grid-cols-3 w-full sm:w-auto sm:inline-grid">
            <TabsTrigger value="abertas" className="gap-1.5">
              <Wrench className="h-4 w-4" /> Em aberto
              {abertas.length > 0 && <span className="rounded-full bg-amber-500 text-white text-[10px] px-1.5">{abertas.length}</span>}
            </TabsTrigger>
            <TabsTrigger value="historico" className="gap-1.5"><History className="h-4 w-4" /> Histórico</TabsTrigger>
            <TabsTrigger value="painel" className="gap-1.5"><LayoutDashboard className="h-4 w-4" /> Painel</TabsTrigger>
          </TabsList>
          {embedded && <Button onClick={openNew}><Plus className="h-4 w-4 mr-2" /> Nova manutenção</Button>}
        </div>

        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}
          </div>
        ) : (
          <>
            <TabsContent value="abertas">
              <EmAberto
                abertas={abertas}
                operatorName={operatorName}
                onNova={openNew}
                onFinalizar={openFinalizar}
                onEditar={openEdit}
                onExcluir={setToDelete}
                semRegistros={maintenances.length === 0}
              />
            </TabsContent>
            <TabsContent value="historico">
              <Historico
                maintenances={maintenances}
                machinery={machinery as any[]}
                operatorName={operatorName}
                onEditar={openEdit}
                onExcluir={setToDelete}
              />
            </TabsContent>
            <TabsContent value="painel">
              <Painel maintenances={maintenances} />
            </TabsContent>
          </>
        )}
      </Tabs>

      {/* Formulário */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{finalizando ? 'Finalizar manutenção' : editingId ? 'Editar manutenção' : 'Nova manutenção'}</DialogTitle>
            {finalizando && (
              <DialogDescription>Confira o término e, se já souber, informe o valor gasto.</DialogDescription>
            )}
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label>Veículo / máquina *</Label>
              <Select value={form.machineryId} onValueChange={(v) => setF({ machineryId: v })}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {activeMachinery.length === 0 ? (
                    <div className="px-2 py-1.5 text-sm text-muted-foreground">Nenhum item ativo</div>
                  ) : activeMachinery.map((m: any) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}{m.placa ? ` · ${m.placa}` : m.patrimony_number ? ` · Nº ${m.patrimony_number}` : ''}
                    </SelectItem>
                  ))}
                  {/* Em edição de item hoje inativo: mantém o nome visível no seletor. */}
                  {maquinaForm && !maquinaForm.is_active && (
                    <SelectItem value={maquinaForm.id}>{maquinaForm.name} (inativo)</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Descrição do problema *</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setF({ description: e.target.value })}
                placeholder="Ex.: troca de correia, reparo hidráulico, superaquecimento do motor..."
                rows={3}
                className="resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Data de início *</Label>
                <Input type="date" value={form.date} onChange={(e) => setF({ date: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Hora início *</Label>
                <Input type="time" value={form.startTime} onChange={(e) => setF({ startTime: e.target.value })} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Data de término</Label>
                <Input type="date" value={form.endDate} min={form.date || undefined} onChange={(e) => setF({ endDate: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Hora fim</Label>
                <Input type="time" value={form.endTime} onChange={(e) => setF({ endTime: e.target.value })} />
              </div>
            </div>
            {invalidRange && (
              <p className="text-xs text-destructive">O término deve ser igual ou posterior ao início.</p>
            )}
            {endDateWithoutTime && (
              <p className="text-xs text-destructive">Informe a hora de fim junto com a data de término.</p>
            )}
            {!form.endTime && (
              <p className="text-xs text-muted-foreground">Sem término = em aberto (o veículo aparece "Em manutenção"). Quando terminar, use o botão Finalizar.</p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Valor (R$)</Label>
                <Input value={form.cost} onChange={(e) => setF({ cost: e.target.value })} placeholder="Ex.: 1.250,00" inputMode="decimal" />
              </div>
              <div className="space-y-1.5">
                <Label>{kindForm === 'veiculo' ? 'Hodômetro (km)' : kindForm ? 'Horímetro (h)' : 'Hodômetro / horímetro'}</Label>
                <Input value={form.leitura} onChange={(e) => setF({ leitura: e.target.value })} placeholder="Opcional" inputMode="decimal" />
              </div>
            </div>
            {leituraInvalida && <p className="text-xs text-destructive">Leitura inválida — use só números (ex.: 15.000 ou 1250,5).</p>}
            {aviso && <p className="text-xs text-amber-700 dark:text-amber-400">{aviso}</p>}

            <div className="space-y-1.5">
              <Label>Operador que acompanhou (opcional)</Label>
              <Select value={form.operatorId} onValueChange={(v) => setF({ operatorId: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhum</SelectItem>
                  {(operators as any[]).filter((o) => o.is_active || o.id === form.operatorId).map((o: any) => (
                    <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={!canSubmit || createM.isPending || updateM.isPending}>
              {finalizando ? 'Finalizar' : editingId ? 'Salvar' : 'Registrar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => { if (!o) setToDelete(null); }}
        title="Excluir manutenção"
        description="Tem certeza que deseja excluir este registro de manutenção? Esta ação não pode ser desfeita."
        onConfirm={confirmDelete}
        confirmLabel="Excluir"
        variant="destructive"
      />
    </Moldura>
  );
}

// ── Em aberto ────────────────────────────────────────────────────────────────

function EmAberto({ abertas, operatorName, onNova, onFinalizar, onEditar, onExcluir, semRegistros }: {
  abertas: MaintenanceRow[];
  operatorName: Map<string, string>;
  onNova: () => void;
  onFinalizar: (m: MaintenanceRow) => void;
  onEditar: (m: MaintenanceRow) => void;
  onExcluir: (m: MaintenanceRow) => void;
  semRegistros: boolean;
}) {
  if (abertas.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-14 text-muted-foreground gap-3 border rounded-xl border-dashed">
        <CheckCircle className="h-10 w-10 text-emerald-600/60" />
        <p className="text-sm">{semRegistros ? 'Nenhuma manutenção registrada ainda.' : 'Nenhuma manutenção em aberto — a frota está toda liberada.'}</p>
        <Button variant="outline" onClick={onNova} className="gap-2"><Plus className="h-4 w-4" /> Registrar manutenção</Button>
      </div>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {abertas.map((m) => {
        const started = parseTs(m.started_at);
        const dias = diasParado(m);
        return (
          <div key={m.id} className="rounded-xl border border-amber-300 bg-amber-50/40 dark:bg-amber-500/5 p-4 flex flex-col gap-2.5 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate">{m.machinery?.name || 'Veículo / máquina'}</p>
                {m.machinery?.patrimony_number && <p className="text-[11px] text-muted-foreground">Nº {m.machinery.patrimony_number}</p>}
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-500/15 border border-amber-300 rounded-full px-2 py-0.5 shrink-0">
                <Timer className="h-3 w-3" /> {dias === 0 ? 'desde hoje' : `${dias} dia${dias > 1 ? 's' : ''} parado`}
              </span>
            </div>
            <p className="text-sm text-foreground/90 line-clamp-3">{m.description}</p>
            <div className="mt-auto space-y-1 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> Desde {format(started, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</div>
              {m.hour_meter != null && <div className="flex items-center gap-1.5"><Gauge className="h-3.5 w-3.5" /> Entrou com {fmtLeitura(m.hour_meter, m.machinery?.kind)}</div>}
              {m.cost != null && <div className="flex items-center gap-1.5"><DollarSign className="h-3.5 w-3.5" /> <span className="font-semibold text-foreground">{fmtBRL(Number(m.cost))}</span></div>}
              {m.operator_id && operatorName.get(m.operator_id) && (
                <div className="flex items-center gap-1.5"><User className="h-3.5 w-3.5" /> {operatorName.get(m.operator_id)}</div>
              )}
            </div>
            <div className="flex items-center gap-1 pt-2 border-t">
              <Button size="sm" className="gap-1 h-8 bg-emerald-600 hover:bg-emerald-700" onClick={() => onFinalizar(m)}>
                <CheckCircle className="h-3.5 w-3.5" /> Finalizar
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 ml-auto" onClick={() => onEditar(m)} title="Editar"><Pencil className="h-3.5 w-3.5" /></Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => onExcluir(m)} title="Excluir"><Trash2 className="h-3.5 w-3.5" /></Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Histórico ────────────────────────────────────────────────────────────────

function Historico({ maintenances, machinery, operatorName, onEditar, onExcluir }: {
  maintenances: MaintenanceRow[];
  machinery: any[];
  operatorName: Map<string, string>;
  onEditar: (m: MaintenanceRow) => void;
  onExcluir: (m: MaintenanceRow) => void;
}) {
  const [busca, setBusca] = useState('');
  const [veiculo, setVeiculo] = useState('todos');
  const [ano, setAno] = useState('todos');
  const [situacao, setSituacao] = useState<'todas' | 'abertas' | 'concluidas'>('todas');

  const anos = useMemo(() => {
    const set = new Set<number>();
    maintenances.forEach((m) => { const y = parseTs(m.started_at).getFullYear(); if (!isNaN(y)) set.add(y); });
    return Array.from(set).sort((a, b) => b - a);
  }, [maintenances]);
  // Só os itens que têm manutenção aparecem no filtro.
  const comManutencao = useMemo(() => {
    const ids = new Set(maintenances.map((m) => m.machinery_id));
    return machinery.filter((m) => ids.has(m.id)).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [maintenances, machinery]);

  const filtradas = maintenances.filter((m) =>
    (veiculo === 'todos' || m.machinery_id === veiculo) &&
    (ano === 'todos' || String(parseTs(m.started_at).getFullYear()) === ano) &&
    (situacao === 'todas' || (situacao === 'abertas' ? !m.ended_at : !!m.ended_at)) &&
    (!busca || textIncludes(m.description, busca) || textIncludes(m.machinery?.name, busca) ||
      textIncludes(m.machinery?.patrimony_number, busca) || textIncludes(m.operator_id ? operatorName.get(m.operator_id) : '', busca)),
  );

  // Agrupa por mês (mais recente primeiro), com o total gasto no mês.
  const grupos = useMemo(() => {
    const map = new Map<string, MaintenanceRow[]>();
    filtradas.forEach((m) => {
      const d = parseTs(m.started_at);
      const k = isNaN(d.getTime()) ? 'sem-data' : `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(m);
    });
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtradas]);
  const totalFiltrado = filtradas.reduce((s, m) => s + (Number(m.cost) || 0), 0);
  const filtrando = busca || veiculo !== 'todos' || ano !== 'todos' || situacao !== 'todas';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={busca} onChange={setBusca} placeholder="Buscar por problema, veículo, operador..." className="flex-1 min-w-[220px] max-w-md" />
        <Select value={veiculo} onValueChange={setVeiculo}>
          <SelectTrigger className="h-9 w-[200px]" aria-label="Veículo"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os veículos</SelectItem>
            {comManutencao.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={ano} onValueChange={setAno}>
          <SelectTrigger className="h-9 w-[120px]" aria-label="Ano"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os anos</SelectItem>
            {anos.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={situacao} onValueChange={(v) => setSituacao(v as typeof situacao)}>
          <SelectTrigger className="h-9 w-[140px]" aria-label="Situação"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas</SelectItem>
            <SelectItem value="abertas">Em aberto</SelectItem>
            <SelectItem value="concluidas">Concluídas</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <p className="text-xs text-muted-foreground">
        {filtradas.length} registro(s){totalFiltrado > 0 ? ` · ${fmtBRL(totalFiltrado)}` : ''}
        {filtrando && (
          <Button variant="link" size="sm" className="h-auto px-1 text-xs" onClick={() => { setBusca(''); setVeiculo('todos'); setAno('todos'); setSituacao('todas'); }}>
            limpar filtros
          </Button>
        )}
      </p>

      {grupos.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground py-12 border rounded-xl border-dashed">
          {maintenances.length === 0 ? 'Nenhuma manutenção registrada ainda.' : 'Nada encontrado com esses filtros.'}
        </p>
      ) : grupos.map(([chave, lista]) => {
        const [y, mo] = chave.split('-');
        const titulo = chave === 'sem-data' ? 'Sem data' : `${MESES_ABREV[Number(mo) - 1]} ${y}`;
        const gasto = lista.reduce((s, m) => s + (Number(m.cost) || 0), 0);
        return (
          <section key={chave} className="rounded-xl border bg-card overflow-hidden">
            <header className="flex items-center justify-between px-4 py-2 bg-muted/40 text-xs font-semibold">
              <span>{titulo} · {lista.length} registro(s)</span>
              {gasto > 0 && <span className="text-primary">{fmtBRL(gasto)}</span>}
            </header>
            <ul className="divide-y">
              {lista.map((m) => {
                const aberta = !m.ended_at;
                const started = parseTs(m.started_at);
                const ended = m.ended_at ? parseTs(m.ended_at) : null;
                const minutos = maintenanceMinutes(m);
                return (
                  <li key={m.id} className="flex items-start gap-3 px-4 py-3 hover:bg-muted/30">
                    <button type="button" className="flex-1 min-w-0 text-left" onClick={() => onEditar(m)} title="Abrir para editar">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-sm">{m.machinery?.name || 'Veículo / máquina'}</span>
                        {aberta ? (
                          <span className="text-[10px] font-semibold text-amber-800 bg-amber-500/15 border border-amber-300 rounded-full px-1.5">Em aberto</span>
                        ) : (
                          <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-500/10 border border-emerald-200 rounded-full px-1.5">Concluída</span>
                        )}
                      </div>
                      <p className="text-sm text-foreground/90 line-clamp-2">{m.description}</p>
                      <p className="text-[11px] text-muted-foreground flex flex-wrap gap-x-3 mt-0.5">
                        <span className="inline-flex items-center gap-1"><CalendarDays className="h-3 w-3" />{format(started, 'dd/MM/yyyy')}{ended && format(started, 'yyyy-MM-dd') !== format(ended, 'yyyy-MM-dd') ? ` → ${format(ended, 'dd/MM/yyyy')}` : ''}</span>
                        {!aberta && minutos > 0 && <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{formatDuration(minutos)}</span>}
                        {m.hour_meter != null && <span className="inline-flex items-center gap-1"><Gauge className="h-3 w-3" />{fmtLeitura(m.hour_meter, m.machinery?.kind)}</span>}
                        {m.operator_id && operatorName.get(m.operator_id) && <span className="inline-flex items-center gap-1"><User className="h-3 w-3" />{operatorName.get(m.operator_id)}</span>}
                      </p>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {m.cost != null && <span className="text-sm font-semibold tabular-nums mr-1">{fmtBRL(Number(m.cost))}</span>}
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEditar(m)} title="Editar"><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => onExcluir(m)} title="Excluir"><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// ── Painel ───────────────────────────────────────────────────────────────────

function Painel({ maintenances }: { maintenances: MaintenanceRow[] }) {
  const CURRENT_YEAR = new Date().getFullYear();
  const [year, setYear] = useState<number>(CURRENT_YEAR);

  const availableYears = useMemo(() => {
    const set = new Set<number>([CURRENT_YEAR]);
    maintenances.forEach((m) => {
      const y = parseTs(m.started_at).getFullYear();
      if (!isNaN(y)) set.add(y);
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [maintenances, CURRENT_YEAR]);

  const yearMaintenances = useMemo(
    () => maintenances.filter((m) => parseTs(m.started_at).getFullYear() === year),
    [maintenances, year],
  );

  const metrics = useMemo(() => {
    const totalCount = yearMaintenances.length;
    const ongoing = yearMaintenances.filter((m) => !m.ended_at).length;
    const gastoAno = yearMaintenances.reduce((s, m) => s + (Number(m.cost) || 0), 0);
    const gastoAcumuladoTotal = maintenances.reduce((s, m) => s + (Number(m.cost) || 0), 0);

    const series = Array.from(new Set(yearMaintenances.map((m) => m.machinery?.name || 'Sem veículo')))
      .sort((a, b) => a.localeCompare(b, 'pt-BR'));

    const porMes = MESES_ABREV.map((mesLabel) => {
      const base: Record<string, number | string> = { mes: mesLabel };
      series.forEach((s) => (base[s] = 0));
      return base;
    });
    const gastoPorMes = MESES_ABREV.map((mesLabel) => ({ mes: mesLabel, gasto: 0, acumulado: 0 }));

    yearMaintenances.forEach((m) => {
      const mi = parseTs(m.started_at).getMonth();
      if (mi < 0 || mi > 11) return;
      const nome = m.machinery?.name || 'Sem veículo';
      porMes[mi][nome] = (Number(porMes[mi][nome]) || 0) + 1;
      gastoPorMes[mi].gasto += Number(m.cost) || 0;
    });
    let acc = 0;
    gastoPorMes.forEach((g) => { acc += g.gasto; g.acumulado = acc; });

    // Ranking por veículo no ano: quantidade, tempo parado e gasto.
    const porVeiculo = new Map<string, { nome: string; qtd: number; minutos: number; gasto: number; semValor: number }>();
    yearMaintenances.forEach((m) => {
      const nome = m.machinery?.name || 'Sem veículo';
      const v = porVeiculo.get(m.machinery_id) || { nome, qtd: 0, minutos: 0, gasto: 0, semValor: 0 };
      v.qtd += 1;
      v.minutos += maintenanceMinutes(m);
      v.gasto += Number(m.cost) || 0;
      if (m.cost == null) v.semValor += 1;
      porVeiculo.set(m.machinery_id, v);
    });
    const ranking = Array.from(porVeiculo.values()).sort((a, b) => b.gasto - a.gasto || b.qtd - a.qtd);

    return { totalCount, ongoing, gastoAno, gastoAcumuladoTotal, series, porMes, gastoPorMes, ranking };
  }, [yearMaintenances, maintenances]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Exercício {year}</h2>
        <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
          <SelectTrigger className="w-[130px] h-8"><SelectValue /></SelectTrigger>
          <SelectContent>
            {availableYears.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-xs"><ListChecks className="h-4 w-4" /> Manutenções ({year})</div>
          <p className="mt-1 text-2xl font-bold">{metrics.totalCount}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-xs"><Wrench className="h-4 w-4" /> Em aberto</div>
          <p className="mt-1 text-2xl font-bold text-amber-600">{metrics.ongoing}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-xs"><DollarSign className="h-4 w-4" /> Gasto em {year}</div>
          <p className="mt-1 text-2xl font-bold text-primary">{fmtBRL(metrics.gastoAno)}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-xs"><DollarSign className="h-4 w-4" /> Gasto acumulado (total)</div>
          <p className="mt-1 text-2xl font-bold">{fmtBRL(metrics.gastoAcumuladoTotal)}</p>
        </div>
      </div>

      {metrics.totalCount === 0 ? (
        <div className="rounded-xl border border-dashed bg-muted/20 p-6 text-center text-sm text-muted-foreground">
          Sem manutenções registradas em {year}.
        </div>
      ) : (
        <>
          <div className="rounded-xl border bg-card overflow-hidden">
            <p className="text-sm font-semibold px-4 pt-4 pb-2">Por veículo em {year}</p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="text-left font-medium px-4 py-2">Veículo / máquina</th>
                    <th className="text-right font-medium px-4 py-2">Manutenções</th>
                    <th className="text-right font-medium px-4 py-2">Tempo parado</th>
                    <th className="text-right font-medium px-4 py-2">Gasto</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.ranking.map((r, i) => (
                    <tr key={`${r.nome}-${i}`} className="border-b last:border-0">
                      <td className="px-4 py-2 font-medium">{r.nome}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{r.qtd}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{formatDuration(r.minutos)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {fmtBRL(r.gasto)}
                        {r.semValor > 0 && <span className="block text-[10px] text-muted-foreground">{r.semValor} sem valor</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-xl border bg-card p-4">
              <p className="text-sm font-semibold mb-3">Manutenções mensais por veículo</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.porMes} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="mes" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} axisLine={{ stroke: 'hsl(var(--border))' }} />
                    <YAxis allowDecimals={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} axisLine={{ stroke: 'hsl(var(--border))' }} width={28} />
                    <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {metrics.series.map((s, i) => (
                      <Bar key={s} dataKey={s} stackId="a" fill={CHART_COLORS[i % CHART_COLORS.length]} radius={i === metrics.series.length - 1 ? [3, 3, 0, 0] : undefined} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border bg-card p-4">
              <p className="text-sm font-semibold mb-3">Gasto mensal e acumulado</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={metrics.gastoPorMes} margin={{ top: 4, right: 8, left: -6, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="mes" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} axisLine={{ stroke: 'hsl(var(--border))' }} />
                    <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} axisLine={{ stroke: 'hsl(var(--border))' }} width={54} tickFormatter={(v) => `R$${(Number(v) / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k`} />
                    <Tooltip formatter={(v: any) => fmtBRL(Number(v))} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="gasto" name="Gasto no mês" fill="#2D5A27" radius={[3, 3, 0, 0]} />
                    <Line dataKey="acumulado" name="Acumulado" stroke="#c2843f" strokeWidth={2} dot={{ r: 2 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
