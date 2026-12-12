import { Fragment, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/PageHeader';
import { textIncludes } from '@/lib/text';
import { DataTable } from '@/components/DataTable';
import { SearchInput } from '@/components/SearchInput';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Pencil, Trash2, Wrench, Droplet, User, FileText, Car, Link2, LayoutGrid, List, AlertTriangle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useMachinery,
  usePatrimony,
  useCreateMachinery,
  useUpdateMachinery,
  useDeleteMachinery,
  useOperatorMachineryMap,
  useMachineryRefuelTotals,
  useFleetDocumentsWithValidade,
} from '@/hooks/useSupabaseData';
import { useOperators } from '@/hooks/useOperatorData';
import { MachineryRefuelDialog, FUEL_TYPES } from '@/components/MachineryRefuelDialog';
import { CustoMaquinasPanel } from '@/components/CustoMaquinasPanel';
import { FleetDocsDialog } from '@/components/FleetDocsDialog';
import { FleetAlerts } from '@/components/FleetAlerts';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { VINCULOS, vinculoLabel, vinculoOrigemLabel, vinculoBadgeClass, type Vinculo } from '@/lib/vinculo';
import { TECNICO_VAZIO, tecnicoDoItem, tecnicoParaGravar, validarTecnico, type DadosTecnicos } from '@/lib/frotaTecnico';
import { statusVencimento, vencClasses, vencLabel } from '@/lib/vencimento';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { VeiculoCard } from '@/components/frota/VeiculoCard';
import { FichaVeiculo } from '@/components/frota/FichaVeiculo';
import { docsPorItem, contarPendencias } from '@/lib/frotaFicha';
import { horimetroEstimado, leituraAtual, situacaoDo, SITUACOES, type Situacao } from '@/lib/frotaSituacao';
import { useFrotaSituacao } from '@/hooks/useFrotaSituacao';

interface MachineryItem {
  id: string;
  name: string;
  patrimony_number: string | null;
  patrimony_id?: string | null;
  chassis: string | null;
  fuel_type: string | null;
  kind: string | null;
  vinculo?: string | null;
  vinculo_origem?: string | null;
  vinculo_inicio?: string | null;
  vinculo_fim?: string | null;
  is_active: boolean;
  created_at: string | null;
  placa?: string | null;
  renavam?: string | null;
  marca?: string | null;
  modelo?: string | null;
  ano_fabricacao?: number | null;
  ano_modelo?: number | null;
  numero_serie?: string | null;
  capacidade_tanque?: number | null;
  hodometro_atual?: number | null;
  horimetro_atual?: number | null;
}

const NO_FUEL = '__none__';

type Visao = 'cartoes' | 'lista';
const VISAO_KEY = 'frota.visao';
const lerVisao = (): Visao => {
  try { return localStorage.getItem(VISAO_KEY) === 'lista' ? 'lista' : 'cartoes'; } catch { return 'cartoes'; }
};

// Animação da foto do cartão até a ficha (só em navegadores que suportam e
// quando a pessoa não pediu "menos movimento"; nos demais, abre normalmente).
const podeAnimar = () =>
  typeof document !== 'undefined' && 'startViewTransition' in document &&
  !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** embedded: dentro da página Frota (sem moldura própria nem alertas, que ficam no topo da Frota). */
export default function MachineryPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { isAssistente } = useAuth();
  const { toast } = useToast();
  // Assistente de Campo: só vê e ABASTECE — não cria/edita/exclui maquinário.
  const canManage = !isAssistente;
  const { data: machinery = [], isLoading } = useMachinery();
  const { data: bensPatrimonio = [] } = usePatrimony();
  const [formPatrimonyId, setFormPatrimonyId] = useState('');
  const createMachinery = useCreateMachinery();
  const updateMachinery = useUpdateMachinery();
  const deleteMachinery = useDeleteMachinery();
  const { data: operators = [] } = useOperators();
  const { data: opMachineryMap = {} } = useOperatorMachineryMap();
  const { data: refuelTotals = {} } = useMachineryRefuelTotals();
  const { data: docsValidade = [] } = useFleetDocumentsWithValidade();
  const docsMap = useMemo(() => docsPorItem(docsValidade as any[]), [docsValidade]);
  // Etapa 2: leitura atual (hodômetro/horímetro) e situação automática.
  const { leituras, ocupacoes, horasPorItem } = useFrotaSituacao();
  const leituraDe = (m: MachineryItem) => leituraAtual(m, leituras[m.id]);
  // Maquinário: última leitura real + horas trabalhadas nos atendimentos (a partir de 12/12/2026).
  const estimativaDe = (m: MachineryItem) => horimetroEstimado(leituraDe(m), horasPorItem[m.id]);
  const situacaoDe = (m: MachineryItem) => situacaoDo(m, ocupacoes);
  // Foto do cartão: primeira foto do bem ligado no Patrimônio.
  const fotoPorPatrimonio = useMemo(() => {
    const map: Record<string, string> = {};
    (bensPatrimonio as { id: string; image_url?: string | null }[]).forEach((b) => { if (b.image_url) map[b.id] = b.image_url; });
    return map;
  }, [bensPatrimonio]);
  const fotoDe = (m: MachineryItem) => (m.patrimony_id ? fotoPorPatrimonio[m.patrimony_id] ?? null : null);

  // Mapa maquinário → nomes de operadores (a partir do vínculo em Operadores).
  const machineryOperators = (() => {
    const nameById = new Map<string, string>((operators as any[]).map((o) => [o.id, o.name]));
    const map: Record<string, string[]> = {};
    Object.entries(opMachineryMap as Record<string, string[]>).forEach(([opId, machIds]) => {
      const opName = nameById.get(opId);
      if (!opName) return;
      (machIds || []).forEach((mid) => { (map[mid] = map[mid] || []).push(opName); });
    });
    return map;
  })();

  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'maquinario' | 'veiculo'>('maquinario');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<MachineryItem | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [toDelete, setToDelete] = useState<MachineryItem | null>(null);
  const [refuelMachine, setRefuelMachine] = useState<MachineryItem | null>(null);
  const [docsMachine, setDocsMachine] = useState<MachineryItem | null>(null);
  const [visao, setVisaoState] = useState<Visao>(lerVisao);
  const setVisao = (v: Visao) => { setVisaoState(v); try { localStorage.setItem(VISAO_KEY, v); } catch { /* sem armazenamento */ } };
  const [soPendencias, setSoPendencias] = useState(false);
  const [filtroSituacao, setFiltroSituacao] = useState<Situacao | 'todas'>('todas');
  const [fichaId, setFichaId] = useState<string | null>(null);
  const [cartaoAnimado, setCartaoAnimado] = useState<string | null>(null);

  // Form state
  const [formName, setFormName] = useState('');
  const [formPatrimony, setFormPatrimony] = useState('');
  const [formChassis, setFormChassis] = useState('');
  const [formFuel, setFormFuel] = useState('');
  const [formKind, setFormKind] = useState<'maquinario' | 'veiculo'>('maquinario');
  const [formVinculo, setFormVinculo] = useState<Vinculo>('proprio');
  const [formVinculoOrigem, setFormVinculoOrigem] = useState('');
  const [formVinculoInicio, setFormVinculoInicio] = useState('');
  const [formVinculoFim, setFormVinculoFim] = useState('');
  const [formTec, setFormTec] = useState<DadosTecnicos>(TECNICO_VAZIO);
  const setTec = (campo: keyof DadosTecnicos, valor: string) => setFormTec((s) => ({ ...s, [campo]: valor }));
  const isProprio = formVinculo === 'proprio';

  const kindOf = (m: MachineryItem) => (m.kind === 'veiculo' ? 'veiculo' : 'maquinario');
  const maquinarios = machinery.filter((m: MachineryItem) => kindOf(m) === 'maquinario');
  const veiculos = machinery.filter((m: MachineryItem) => kindOf(m) === 'veiculo');
  const isVeiculoTab = tab === 'veiculo';
  const singular = isVeiculoTab ? 'Veículo' : 'Maquinário';

  const pendenciasDe = (m: MachineryItem) => contarPendencias(m, docsMap[m.id]);
  const daAba = isVeiculoTab ? veiculos : maquinarios;
  const comPendencia = daAba.filter((m: MachineryItem) => pendenciasDe(m) > 0).length;
  const contaSituacao = (s: Situacao) => daAba.filter((m: MachineryItem) => situacaoDe(m) === s).length;
  const filtered = daAba.filter((m: MachineryItem) =>
    (!soPendencias || pendenciasDe(m) > 0) &&
    (filtroSituacao === 'todas' || situacaoDe(m) === filtroSituacao) && (
    textIncludes(m.name, search) ||
    textIncludes(m.patrimony_number, search) ||
    textIncludes(m.placa, search) ||
    textIncludes(m.modelo, search))
  );
  const fichaItem = fichaId ? (machinery as MachineryItem[]).find((m) => m.id === fichaId) ?? null : null;

  const abrirFicha = (m: MachineryItem) => {
    if (!podeAnimar()) { setFichaId(m.id); return; }
    // 1) marca a foto do cartão; 2) na troca, a marca passa para a foto da ficha.
    flushSync(() => setCartaoAnimado(m.id));
    (document as any).startViewTransition(() => {
      flushSync(() => { setCartaoAnimado(null); setFichaId(m.id); });
    });
  };

  const openCreateForm = () => {
    setEditing(null);
    setFormName('');
    setFormPatrimony('');
    setFormPatrimonyId('');
    setFormChassis('');
    setFormFuel('');
    setFormKind(isVeiculoTab ? 'veiculo' : 'maquinario'); // novo item herda a aba atual
    setFormVinculo('proprio');
    setFormVinculoOrigem('');
    setFormVinculoInicio('');
    setFormVinculoFim('');
    setFormTec(TECNICO_VAZIO);
    setFormOpen(true);
  };

  const openEditForm = (item: MachineryItem) => {
    setEditing(item);
    setFormName(item.name);
    setFormPatrimony(item.patrimony_number ?? '');
    setFormPatrimonyId(item.patrimony_id ?? '');
    setFormChassis(item.chassis || '');
    setFormFuel(item.fuel_type || '');
    setFormKind(kindOf(item));
    setFormVinculo(((item.vinculo as Vinculo) || 'proprio'));
    setFormVinculoOrigem(item.vinculo_origem || '');
    setFormVinculoInicio((item.vinculo_inicio || '').slice(0, 10));
    setFormVinculoFim((item.vinculo_fim || '').slice(0, 10));
    setFormTec(tecnicoDoItem(item));
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Não próprio (cedido/locado/consórcio): data de admissão obrigatória;
    // término/validade opcional (vazio = prazo indeterminado).
    if (!isProprio && !formVinculoInicio) {
      toast({ title: 'Informe a data de admissão', description: 'Obrigatória para itens cedidos, locados ou de consórcio.', variant: 'destructive' });
      return;
    }
    if (!isProprio && formVinculoFim && formVinculoFim < formVinculoInicio) {
      toast({ title: 'Datas inválidas', description: 'O término não pode ser antes da admissão.', variant: 'destructive' });
      return;
    }
    // Próprio exige o nº de patrimônio; cedido/locado/consórcio pode não ter.
    if (isProprio && !formPatrimony.trim()) {
      toast({ title: 'Informe o nº de patrimônio', description: 'Obrigatório para itens próprios. Cedidos, locados e de consórcio podem ficar sem.', variant: 'destructive' });
      return;
    }
    const erroTecnico = validarTecnico(formTec);
    if (erroTecnico) {
      toast({ title: 'Dados técnicos', description: erroTecnico, variant: 'destructive' });
      return;
    }
    const tecFields = tecnicoParaGravar(formTec);
    // Próprio: limpa os dados de vínculo (evita datas "órfãs" se o tipo mudou).
    const vinculoFields = {
      vinculo: formVinculo,
      vinculo_origem: isProprio ? null : (formVinculoOrigem.trim() || null),
      vinculo_inicio: isProprio ? null : (formVinculoInicio || null),
      vinculo_fim: isProprio ? null : (formVinculoFim || null),
    };
    if (editing) {
      updateMachinery.mutate({
        id: editing.id,
        name: formName,
        patrimony_number: formPatrimony.trim() || null,
        patrimony_id: formPatrimonyId || null,
        chassis: formChassis || null,
        fuel_type: formFuel || null,
        kind: formKind,
        ...vinculoFields,
        ...tecFields,
      });
    } else {
      createMachinery.mutate({
        name: formName,
        patrimony_number: formPatrimony.trim() || null,
        patrimony_id: formPatrimonyId || null,
        chassis: formChassis || null,
        fuel_type: formFuel || null,
        kind: formKind,
        ...vinculoFields,
        ...tecFields,
      });
    }
    setFormOpen(false);
  };

  const handleDelete = () => {
    if (toDelete) {
      deleteMachinery.mutate(toDelete.id);
      setToDelete(null);
      setDeleteDialogOpen(false);
    }
  };

  const handleToggleActive = (item: MachineryItem) => {
    updateMachinery.mutate({ id: item.id, is_active: !item.is_active });
  };

  const columns = [
    {
      key: 'name',
      header: singular,
      render: (m: MachineryItem) => (
        <div className="flex items-center gap-2">
          {kindOf(m) === 'veiculo'
            ? <Car className="h-4 w-4 text-muted-foreground" />
            : <Wrench className="h-4 w-4 text-muted-foreground" />}
          <div className="flex flex-col">
            <span className="font-medium">{m.name}</span>
            {(m.placa || m.marca || m.modelo) && (
              <span className="text-[11px] text-muted-foreground">
                {[m.placa, [m.marca, m.modelo].filter(Boolean).join(' '), m.ano_modelo || m.ano_fabricacao].filter(Boolean).join(' · ')}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'patrimony',
      header: 'Nº Patrimônio',
      className: 'hidden sm:table-cell',
      render: (m: MachineryItem) => (
        <div className="flex flex-col gap-0.5">
          <span>{m.patrimony_number || <span className="text-muted-foreground">—</span>}</span>
          {m.patrimony_id && (
            <span className="inline-flex items-center gap-1 text-[11px] text-primary"><Link2 className="h-3 w-3" /> no Patrimônio</span>
          )}
        </div>
      ),
    },
    {
      key: 'vinculo',
      header: 'Vínculo',
      className: 'hidden lg:table-cell',
      render: (m: MachineryItem) => {
        const fim = m.vinculo && m.vinculo !== 'proprio' ? m.vinculo_fim : null;
        const st = fim ? statusVencimento(fim) : null;
        return (
          <div className="space-y-1">
            <Badge variant="outline" className={cn('text-xs', vinculoBadgeClass(m.vinculo))}>{vinculoLabel(m.vinculo)}</Badge>
            {m.vinculo && m.vinculo !== 'proprio' && m.vinculo_origem && (
              <p className="text-[11px] text-muted-foreground truncate max-w-[180px]">{m.vinculo_origem}</p>
            )}
            {fim && st && (
              <span className={cn('block w-fit text-[11px] font-medium rounded-full px-2 py-0.5', vencClasses(st.status))}>
                até {format(new Date(fim.slice(0, 10) + 'T12:00:00'), 'dd/MM/yyyy')} — {vencLabel(fim)}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'operator',
      header: 'Operador',
      render: (m: MachineryItem) => {
        const ops = machineryOperators[m.id] || [];
        return ops.length > 0 ? (
          <span className="inline-flex items-center gap-1.5 text-sm">
            <User className="h-3.5 w-3.5 text-violet-600 shrink-0" />
            <span className="truncate max-w-[160px]">{ops.join(', ')}</span>
          </span>
        ) : <span className="text-muted-foreground text-sm">—</span>;
      },
    },
    {
      key: 'fuel',
      header: 'Combustível',
      className: 'hidden sm:table-cell',
      render: (m: MachineryItem) => {
        const total = Number((refuelTotals as Record<string, number>)[m.id] || 0);
        return (
          <div className="text-sm">
            <span>{m.fuel_type || '—'}</span>
            {total > 0 && (
              <span className="block text-xs text-blue-600 font-medium">
                {total.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} L
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (m: MachineryItem) => (
        <div className="flex items-center gap-2">
          <Switch
            checked={m.is_active}
            onCheckedChange={() => handleToggleActive(m)}
            disabled={!canManage}
          />
          <Badge variant="outline" className={`hidden sm:inline-flex ${m.is_active ? 'status-completed' : ''}`}>
            {m.is_active ? 'Ativo' : 'Inativo'}
          </Badge>
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (m: MachineryItem) => (
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={() => abrirFicha(m)} title="Ficha">
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setDocsMachine(m)} title="Documentação">
            <FileText className="h-4 w-4 text-primary" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setRefuelMachine(m)} title="Abastecimento">
            <Droplet className="h-4 w-4 text-blue-500" />
          </Button>
          {canManage && (
            <>
              <Button variant="ghost" size="icon" onClick={() => openEditForm(m)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => { setToDelete(m); setDeleteDialogOpen(true); }}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  const Moldura = embedded ? Fragment : AppLayout;

  if (isLoading) {
    return (
      <Moldura>
        {!embedded && <PageHeader title="Frotas" description="Maquinários, veículos e documentação" />}
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </Moldura>
    );
  }

  return (
    <Moldura>
      {!embedded && (
        <PageHeader
          title="Frotas"
          description="Maquinários, veículos, abastecimento e documentação"
          action={canManage ? { label: `Novo ${singular}`, onClick: openCreateForm, icon: <Plus className="h-4 w-4 mr-2" /> } : undefined}
        />
      )}

      {/* Alertas de vencimento (documentos + CNH). Dentro da Frota ficam no topo da página. */}
      {!embedded && (
        <div className="mb-4">
          <FleetAlerts />
        </div>
      )}

      {/* Custo por hora-máquina (seção própria, recolhida por padrão) */}
      <div className="mb-4">
        <CustoMaquinasPanel />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <Tabs value={tab} onValueChange={(v) => setTab(v as 'maquinario' | 'veiculo')}>
        <TabsList>
          <TabsTrigger value="maquinario" className="gap-2">
            <Wrench className="h-4 w-4" /> Maquinários
            <span className="bg-muted px-1.5 py-0.5 rounded-full text-xs">{maquinarios.length}</span>
          </TabsTrigger>
          <TabsTrigger value="veiculo" className="gap-2">
            <Car className="h-4 w-4" /> Veículos
            <span className="bg-muted px-1.5 py-0.5 rounded-full text-xs">{veiculos.length}</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>
        {embedded && canManage && (
          <Button onClick={openCreateForm}><Plus className="h-4 w-4 mr-2" /> Novo {singular}</Button>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder={`Buscar ${singular.toLowerCase()}...`} className="max-w-md flex-1 min-w-[200px]" />
        <Button
          variant={soPendencias ? 'default' : 'outline'}
          size="sm"
          onClick={() => setSoPendencias((v) => !v)}
          className={cn(!soPendencias && comPendencia > 0 && 'border-red-500/40 text-red-700')}
          aria-pressed={soPendencias}
        >
          <AlertTriangle className="h-4 w-4 mr-1.5" /> Com pendências ({comPendencia})
        </Button>
        <Select value={filtroSituacao} onValueChange={(v) => setFiltroSituacao(v as Situacao | 'todas')}>
          <SelectTrigger className="h-9 w-[190px]" aria-label="Filtrar por situação"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as situações</SelectItem>
            {SITUACOES.map((s) => (
              <SelectItem key={s.value} value={s.value}>{s.label} ({contaSituacao(s.value)})</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="inline-flex rounded-md border p-0.5" role="group" aria-label="Forma de exibição">
          <Button variant={visao === 'cartoes' ? 'secondary' : 'ghost'} size="sm" className="h-8 px-2.5" onClick={() => setVisao('cartoes')} aria-pressed={visao === 'cartoes'} title="Cartões">
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button variant={visao === 'lista' ? 'secondary' : 'ghost'} size="sm" className="h-8 px-2.5" onClick={() => setVisao('lista')} aria-pressed={visao === 'lista'} title="Lista">
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {visao === 'lista' ? (
        <DataTable
          data={filtered}
          columns={columns}
          keyExtractor={(m) => m.id}
          emptyMessage={`Nenhum ${singular.toLowerCase()} cadastrado`}
        />
      ) : filtered.length === 0 ? (
        <p className="text-center text-muted-foreground py-12 border rounded-xl">
          {soPendencias || filtroSituacao !== 'todas' ? 'Nenhum item com esse filtro.' : `Nenhum ${singular.toLowerCase()} cadastrado`}
        </p>
      ) : (
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((m: MachineryItem) => (
            <VeiculoCard
              key={m.id}
              m={m}
              foto={fotoDe(m)}
              docs={docsMap[m.id]}
              pendencias={pendenciasDe(m)}
              operadores={machineryOperators[m.id]}
              litros={Number((refuelTotals as Record<string, number>)[m.id] || 0)}
              situacao={situacaoDe(m)}
              leitura={leituraDe(m)}
              estimativa={estimativaDe(m)}
              transitionName={cartaoAnimado === m.id ? 'ficha-foto' : undefined}
              onOpen={() => abrirFicha(m)}
            />
          ))}
        </div>
      )}

      <FichaVeiculo
        item={fichaItem}
        foto={fichaItem ? fotoDe(fichaItem) : null}
        operadores={fichaItem ? machineryOperators[fichaItem.id] : []}
        situacao={fichaItem ? situacaoDe(fichaItem) : undefined}
        leitura={fichaItem ? leituraDe(fichaItem) : null}
        estimativa={fichaItem ? estimativaDe(fichaItem) : null}
        atendimentos={fichaItem ? horasPorItem[fichaItem.id] : []}
        completo={canManage}
        transitionName="ficha-foto"
        onOpenChange={(o) => { if (!o) setFichaId(null); }}
        onDocumentos={() => fichaItem && setDocsMachine(fichaItem)}
        onAbastecer={() => fichaItem && setRefuelMachine(fichaItem)}
        onEditar={canManage ? () => { if (fichaItem) { setFichaId(null); openEditForm(fichaItem); } } : undefined}
      />

      {/* Form Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? `Editar ${singular}` : `Novo ${singular}`}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select value={formKind} onValueChange={(v) => setFormKind(v as 'maquinario' | 'veiculo')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="maquinario">Maquinário</SelectItem>
                  <SelectItem value="veiculo">Veículo</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">Nome do {singular} *</Label>
              <Input
                id="name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ex: Trator MF 275"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="patrimony">Nº do Patrimônio{isProprio ? ' *' : ' (opcional)'}</Label>
              <Input
                id="patrimony"
                value={formPatrimony}
                onChange={(e) => setFormPatrimony(e.target.value)}
                placeholder={isProprio ? 'Ex: PAT-001' : 'Cedido/locado pode ficar em branco'}
                required={isProprio}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="patrimony-link">Bem no cadastro de Patrimônio (opcional)</Label>
              <select
                id="patrimony-link"
                value={formPatrimonyId}
                onChange={(e) => {
                  setFormPatrimonyId(e.target.value);
                  const bem = (bensPatrimonio as { id: string; patrimony_number: string }[]).find((b) => b.id === e.target.value);
                  if (bem) setFormPatrimony(bem.patrimony_number);
                }}
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Não vinculado</option>
                {(bensPatrimonio as { id: string; name: string; patrimony_number: string; written_off?: boolean }[])
                  .filter((b) => (!b.written_off && !(machinery as MachineryItem[]).some((m) => m.patrimony_id === b.id && m.id !== editing?.id)) || b.id === formPatrimonyId)
                  .map((b) => <option key={b.id} value={b.id}>{b.name} — Nº {b.patrimony_number}</option>)}
              </select>
              <p className="text-xs text-muted-foreground">Ligar ao bem do Patrimônio é opcional. Ao escolher, o nº é preenchido. Itens cedidos ou locados normalmente não têm.</p>
            </div>
            <div className="space-y-2">
              <Label>Vínculo</Label>
              <Select value={formVinculo} onValueChange={(v) => setFormVinculo(v as Vinculo)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {VINCULOS.map((v) => <SelectItem key={v.value} value={v.value}>{v.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {!isProprio && (
              <div className="space-y-3 rounded-lg border p-3">
                <div className="space-y-2">
                  <Label htmlFor="vinculo-origem">{vinculoOrigemLabel(formVinculo)} (opcional)</Label>
                  <Input
                    id="vinculo-origem"
                    value={formVinculoOrigem}
                    onChange={(e) => setFormVinculoOrigem(e.target.value)}
                    placeholder="De quem é o item"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="vinculo-inicio">Data de admissão *</Label>
                    <Input id="vinculo-inicio" type="date" value={formVinculoInicio} onChange={(e) => setFormVinculoInicio(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="vinculo-fim">Término / validade</Label>
                    <Input id="vinculo-fim" type="date" value={formVinculoFim} min={formVinculoInicio || undefined} onChange={(e) => setFormVinculoFim(e.target.value)} />
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">Deixe o término vazio se o prazo for indeterminado.</p>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="chassis">Chassi (opcional)</Label>
              <Input
                id="chassis"
                value={formChassis}
                onChange={(e) => setFormChassis(e.target.value)}
                placeholder="Ex: 9BWHE21JX24060811"
              />
            </div>
            <div className="space-y-3 rounded-lg border p-3">
              <p className="text-sm font-medium">Dados técnicos <span className="font-normal text-muted-foreground">(opcional)</span></p>
              {formKind === 'veiculo' && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="placa">Placa</Label>
                    <Input id="placa" value={formTec.placa} onChange={(e) => setTec('placa', e.target.value.toUpperCase())} placeholder="Ex: ABC1D23" maxLength={8} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="renavam">RENAVAM</Label>
                    <Input id="renavam" value={formTec.renavam} onChange={(e) => setTec('renavam', e.target.value)} inputMode="numeric" maxLength={11} />
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="marca">Marca</Label>
                  <Input id="marca" value={formTec.marca} onChange={(e) => setTec('marca', e.target.value)} placeholder={formKind === 'veiculo' ? 'Ex: Toyota' : 'Ex: Massey Ferguson'} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="modelo">Modelo</Label>
                  <Input id="modelo" value={formTec.modelo} onChange={(e) => setTec('modelo', e.target.value)} placeholder={formKind === 'veiculo' ? 'Ex: Hilux' : 'Ex: MF 275'} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="ano-fab">Ano de fabricação</Label>
                  <Input id="ano-fab" value={formTec.ano_fabricacao} onChange={(e) => setTec('ano_fabricacao', e.target.value.replace(/\D/g, ''))} inputMode="numeric" maxLength={4} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ano-mod">Ano do modelo</Label>
                  <Input id="ano-mod" value={formTec.ano_modelo} onChange={(e) => setTec('ano_modelo', e.target.value.replace(/\D/g, ''))} inputMode="numeric" maxLength={4} />
                </div>
              </div>
              {formKind === 'maquinario' && (
                <div className="space-y-1.5">
                  <Label htmlFor="serie">Nº de série</Label>
                  <Input id="serie" value={formTec.numero_serie} onChange={(e) => setTec('numero_serie', e.target.value)} />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="tanque">Tanque (litros)</Label>
                  <Input id="tanque" value={formTec.capacidade_tanque} onChange={(e) => setTec('capacidade_tanque', e.target.value)} inputMode="decimal" />
                </div>
                {formKind === 'veiculo' ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="hodometro">Hodômetro atual (km)</Label>
                    <Input id="hodometro" value={formTec.hodometro_atual} onChange={(e) => setTec('hodometro_atual', e.target.value)} inputMode="decimal" />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label htmlFor="horimetro">Horímetro atual (h)</Label>
                    <Input id="horimetro" value={formTec.horimetro_atual} onChange={(e) => setTec('horimetro_atual', e.target.value)} inputMode="decimal" />
                  </div>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Tipo de combustível (opcional)</Label>
              <Select
                value={formFuel || NO_FUEL}
                onValueChange={(v) => setFormFuel(v === NO_FUEL ? '' : v)}
              >
                <SelectTrigger><SelectValue placeholder="Selecione o combustível" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_FUEL}>—</SelectItem>
                  {FUEL_TYPES.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">
                {editing ? 'Salvar' : 'Cadastrar'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title={`Excluir ${singular}`}
        description={`Tem certeza que deseja excluir "${toDelete?.name}"? Esta ação não pode ser desfeita. Se ele já tiver histórico (abastecimentos, manutenções, documentos, viagens ou multas), a exclusão será bloqueada para preservar o histórico. Nesse caso, use a chave Ativo/Inativo.`}
        onConfirm={handleDelete}
        confirmLabel="Excluir"
        variant="destructive"
      />

      <MachineryRefuelDialog
        open={!!refuelMachine}
        onOpenChange={(o) => { if (!o) setRefuelMachine(null); }}
        machineryId={refuelMachine?.id ?? null}
        machineryName={refuelMachine?.name}
        defaultFuelType={refuelMachine?.fuel_type}
        kind={refuelMachine?.kind}
        leituraAtual={refuelMachine ? leituraDe(refuelMachine) : null}
      />

      <FleetDocsDialog
        open={!!docsMachine}
        onOpenChange={(o) => { if (!o) setDocsMachine(null); }}
        machineryId={docsMachine?.id ?? null}
        machineryName={docsMachine?.name}
      />
    </Moldura>
  );
}
