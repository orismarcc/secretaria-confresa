import { useState, useMemo } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/PageHeader';
import { DataTable } from '@/components/DataTable';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { MotoristasTab } from '@/components/equipe/MotoristasTab';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { OperatorForm } from '@/components/forms/OperatorForm';
import { AvatarThumb, AvatarUpload } from '@/components/AvatarUpload';
import {
  useOperators,
  useCreateOperator,
  useCreateInternalUser,
  useDeleteOperator,
  useUpdateOperator,
  useToggleOperatorStatus,
  useProfilesMap,
  useAdminUsers,
  useUpdateUserProfile,
  Operator,
  type AppUser,
} from '@/hooks/useOperatorData';
import { useAuth } from '@/contexts/AuthContext';
import {
  useResponsibleTechnicians,
  useCreateResponsibleTechnician,
  useUpdateResponsibleTechnician,
  useDeleteResponsibleTechnician,
  useServices,
  useDemandTypes,
  useOperatorDemandTypes,
  useSetOperatorDemandTypes,
  useMachinery,
  useOperatorMachinery,
  useSetOperatorMachinery,
  useSettlements,
  useOperatorSettlements,
  useSetOperatorSettlements,
  useGlebas,
  useOperatorGlebas,
  useSetOperatorGlebas,
  useDriverLicense,
  useSetDriverLicense,
} from '@/hooks/useSupabaseData';
import {
  Plus, Pencil, Trash2, UserCog, BarChart3, CheckCircle,
  ClipboardList, HardHat, User, Briefcase, FileText, Loader2,
  Eye, Landmark, RefreshCw, FileDown, KeyRound, Car,
} from 'lucide-react';
import { RedefinirSenhaDialog } from '@/components/RedefinirSenhaDialog';
import { generateExecutiveReport } from '@/lib/executiveReportPdf';
import { DetalhesTecnicoSheet } from '@/components/tecnicos/DetalhesTecnicoSheet';
import {
  formatDocument,
  formatCpf,
  formatCnpj,
  detectDocType,
  documentPlaceholder,
  onlyDigits,
  type DocType,
} from '@/lib/documents';

interface ResponsibleTechnician {
  id: string;
  name: string;
  cpf: string | null;
  cargo: string | null;
  photo_url?: string | null;
  is_active: boolean;
  created_at: string | null;
}

// ─── Responsável Técnico Form ─────────────────────────────────────────────────

/** Pessoa da equipe interna ou operador que pode virar responsável técnico. */
interface PessoaEquipe { id: string; name: string; cpf: string | null; cargo: string; avatarUrl: string | null; grupo: 'Equipe interna' | 'Operadores' }

function TechnicianForm({
  initial,
  onSubmit,
  onCancel,
  isPending,
  equipe = [],
}: {
  initial?: Partial<ResponsibleTechnician>;
  onSubmit: (data: { name: string; cpf: string; cargo: string; photoUrl: string | null }) => void;
  onCancel: () => void;
  isPending?: boolean;
  /** Ao cadastrar: permite puxar nome, CPF, cargo e foto da equipe interna/operadores. */
  equipe?: PessoaEquipe[];
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [cpf, setCpf] = useState(initial?.cpf ?? '');
  const [docType, setDocType] = useState<DocType>(detectDocType(initial?.cpf));
  const [cargo, setCargo] = useState(initial?.cargo ?? '');
  const [photoUrl, setPhotoUrl] = useState<string | null>(initial?.photo_url ?? null);

  const handleDocTypeChange = (type: DocType) => {
    if (type === docType) return;
    setDocType(type);
    const digits = onlyDigits(cpf);
    setCpf(type === 'cnpj' ? formatCnpj(digits) : formatCpf(digits));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({ name, cpf, cargo, photoUrl });
  };

  // Puxar os dados de alguém da equipe (dá para ajustar antes de salvar).
  const puxar = (id: string) => {
    const p = equipe.find((x) => x.id === id);
    if (!p) return;
    const digits = onlyDigits(p.cpf || '');
    const tipo: DocType = digits.length === 14 ? 'cnpj' : 'cpf';
    setName((p.name || '').toUpperCase());
    setDocType(tipo);
    setCpf(digits ? (tipo === 'cnpj' ? formatCnpj(digits) : formatCpf(digits)) : '');
    setCargo(p.cargo || '');
    setPhotoUrl(p.avatarUrl || null);
  };
  const grupos = (['Equipe interna', 'Operadores'] as const)
    .map((g) => ({ g, pessoas: equipe.filter((p) => p.grupo === g).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')) }))
    .filter((x) => x.pessoas.length > 0);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!initial?.id && grupos.length > 0 && (
        <div className="space-y-1.5 rounded-lg border bg-muted/30 p-3">
          <Label>Puxar da equipe interna / operadores (opcional)</Label>
          <Select onValueChange={puxar}>
            <SelectTrigger><SelectValue placeholder="Escolha uma pessoa para preencher os dados" /></SelectTrigger>
            <SelectContent>
              {grupos.map(({ g, pessoas }) => (
                <SelectGroup key={g}>
                  <SelectLabel>{g}</SelectLabel>
                  {pessoas.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}{p.cargo ? ` — ${p.cargo}` : ''}</SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
          <p className="text-[11px] text-muted-foreground">Preenche nome, CPF, cargo e foto — confira e ajuste antes de cadastrar.</p>
        </div>
      )}
      <AvatarUpload value={photoUrl} onChange={setPhotoUrl} />
      <div className="space-y-2">
        <Label htmlFor="tech-name">Nome Completo *</Label>
        <Input
          id="tech-name"
          value={name}
          onChange={(e) => setName(e.target.value.toUpperCase())}
          placeholder="NOME DO RESPONSÁVEL"
          required
        />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="tech-cpf">{docType === 'cnpj' ? 'CNPJ' : 'CPF'}</Label>
          <div className="inline-flex rounded-md border bg-muted/40 p-0.5">
            {(['cpf', 'cnpj'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleDocTypeChange(t)}
                className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors ${
                  docType === t
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <Input
          id="tech-cpf"
          value={cpf}
          onChange={(e) => setCpf(formatDocument(e.target.value, docType))}
          placeholder={documentPlaceholder(docType)}
          inputMode="numeric"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="tech-cargo">Cargo</Label>
        <Input
          id="tech-cargo"
          value={cargo}
          onChange={(e) => setCargo(e.target.value)}
          placeholder="Ex: Engenheiro Agrônomo, Técnico Agrícola"
        />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Salvando...' : initial?.id ? 'Salvar' : 'Cadastrar'}
        </Button>
      </div>
    </form>
  );
}

// ─── Admin edit form (nome + CPF) ─────────────────────────────────────────────

const FUNCOES_EQUIPE = ['Secretário de Agricultura', 'Diretor de Campo', 'Supervisor', 'Coordenador', 'Assistente de Campo'];

function AdminEditForm({
  initial,
  onSubmit,
  onCancel,
  isPending,
  canEditFunction,
}: {
  initial: { name: string; cpf: string | null; avatarUrl?: string | null; jobTitle?: string | null };
  onSubmit: (data: { name: string; cpf: string; avatarUrl: string | null; jobTitle: string | null }) => void;
  onCancel: () => void;
  isPending?: boolean;
  canEditFunction?: boolean;
}) {
  const [name, setName] = useState(initial.name ?? '');
  const [cpf, setCpf] = useState(initial.cpf ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initial.avatarUrl ?? null);
  const [jobTitle, setJobTitle] = useState<string>(initial.jobTitle ?? '');
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit({ name, cpf, avatarUrl, jobTitle: jobTitle || null }); }} className="space-y-4">
      <AvatarUpload value={avatarUrl} onChange={setAvatarUrl} />
      <div className="space-y-2">
        <Label>Função</Label>
        {canEditFunction ? (
          <Select value={jobTitle} onValueChange={setJobTitle}>
            <SelectTrigger><SelectValue placeholder="Selecione a função" /></SelectTrigger>
            <SelectContent>
              {FUNCOES_EQUIPE.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
            </SelectContent>
          </Select>
        ) : (
          <>
            <Input value={jobTitle || '—'} disabled className="bg-muted" />
            <p className="text-xs text-muted-foreground">Somente Secretário, Diretor de Campo ou Supervisor podem alterar funções.</p>
          </>
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor="adm-name">Nome Completo</Label>
        <Input id="adm-name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="adm-cpf">CPF</Label>
        <Input
          id="adm-cpf"
          value={cpf}
          onChange={(e) => setCpf(formatCpf(e.target.value))}
          placeholder="000.000.000-00"
          inputMode="numeric"
        />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={isPending}>{isPending ? 'Salvando...' : 'Salvar'}</Button>
      </div>
    </form>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function OperatorsPage() {
  const { canDelete, isFullAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState<'operators' | 'admins' | 'technicians' | 'motoristas'>('admins');

  // ── Operators state ────────────────────────────────────────────────────────
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [assistFormOpen, setAssistFormOpen] = useState(false);
  const [editingOperator, setEditingOperator] = useState<Operator | null>(null);
  const [deletingOperator, setDeletingOperator] = useState<Operator | null>(null);
  const [metricsOperator, setMetricsOperator] = useState<Operator | null>(null);

  const { data: operators, isLoading: opLoading, isError: opError, refetch: refetchOperators } = useOperators();
  const { data: services = [] } = useServices();
  const { data: demandTypes = [] } = useDemandTypes();
  const { data: machinery = [] } = useMachinery();
  const { data: settlements = [] } = useSettlements();
  const { data: glebas = [] } = useGlebas();
  const { data: profilesMap } = useProfilesMap();
  const { data: adminUsers = [], isLoading: adminsLoading } = useAdminUsers();
  const createOperator = useCreateOperator();
  const createInternalUser = useCreateInternalUser();
  const updateOperator = useUpdateOperator();
  const deleteOperator = useDeleteOperator();
  const toggleStatus = useToggleOperatorStatus();
  const updateUserProfile = useUpdateUserProfile();

  // ── Admins state ───────────────────────────────────────────────────────────
  const [editingAdmin, setEditingAdmin] = useState<AppUser | null>(null);
  // Redefinir senha (esqueceu a senha) — só admin pleno.
  const [senhaDe, setSenhaDe] = useState<{ id: string; name: string } | null>(null);
  const cpfOf = (id: string) => profilesMap?.get(id)?.cpf || '';
  const avatarOf = (id: string) => profilesMap?.get(id)?.avatarUrl || null;
  const setOperatorDemandTypes = useSetOperatorDemandTypes();
  const setOperatorMachinery = useSetOperatorMachinery();
  const setOperatorSettlements = useSetOperatorSettlements();
  const setOperatorGlebas = useSetOperatorGlebas();
  const setDriverLicense = useSetDriverLicense();

  // Tipos de serviço ofertáveis a operadores (exclui Entregas — fluxo próprio)
  const operatorDemandTypeOptions = useMemo(
    () => (demandTypes as any[])
      .filter(d => (d.is_active ?? true) && (d as any).category !== 'entregas')
      .map(d => ({ id: d.id, name: d.name })),
    [demandTypes],
  );

  // Maquinários ofertáveis (ativos)
  const operatorMachineryOptions = useMemo(
    () => (machinery as any[])
      .filter((m) => m.is_active ?? true)
      .map((m) => ({ id: m.id, name: m.name })),
    [machinery],
  );

  // Assentamentos ofertáveis (ativos, se houver a flag)
  const operatorSettlementOptions = useMemo(
    () => (settlements as any[])
      .filter((s) => s.is_active ?? true)
      .map((s) => ({ id: s.id, name: s.name })),
    [settlements],
  );

  // Glebas ofertáveis (com o assentamento a que pertencem)
  const operatorGlebaOptions = useMemo(
    () => (glebas as any[]).map((g) => ({ id: g.id, name: g.name, settlement_id: g.settlement_id })),
    [glebas],
  );

  // Acessos, maquinários e assentamentos já atribuídos ao operador em edição
  const { data: editingOperatorDemandTypeIds = [], isLoading: editingDtLoading } =
    useOperatorDemandTypes(editingOperator?.id);
  const { data: editingOperatorMachineryIds = [], isLoading: editingMachLoading } =
    useOperatorMachinery(editingOperator?.id);
  const { data: editingOperatorSettlementIds = [], isLoading: editingSettlLoading } =
    useOperatorSettlements(editingOperator?.id);
  const { data: editingOperatorGlebaIds = [], isLoading: editingGlebaLoading } =
    useOperatorGlebas(editingOperator?.id);
  const { data: editingOperatorCnh } = useDriverLicense(editingOperator?.id);
  // Assentamentos selecionados do operador em foco no painel de detalhes ("olho").
  const { data: metricsOperatorSettlementIds = [] } = useOperatorSettlements(metricsOperator?.id);
  const metricsOperatorSettlementNames = useMemo(
    () => (metricsOperatorSettlementIds as string[])
      .map((id) => (settlements as any[]).find((s) => s.id === id)?.name)
      .filter(Boolean) as string[],
    [metricsOperatorSettlementIds, settlements],
  );

  // ── Technicians state ──────────────────────────────────────────────────────
  const [techFormOpen, setTechFormOpen] = useState(false);
  const [editingTech, setEditingTech] = useState<ResponsibleTechnician | null>(null);
  const [detalheTech, setDetalheTech] = useState<ResponsibleTechnician | null>(null);
  const [deletingTech, setDeletingTech] = useState<ResponsibleTechnician | null>(null);

  const { data: technicians = [], isLoading: techLoading } = useResponsibleTechnicians();
  const createTech = useCreateResponsibleTechnician();
  const updateTech = useUpdateResponsibleTechnician();
  const deleteTech = useDeleteResponsibleTechnician();

  // ── M-10: Memoized operator metrics — O(services + operators) instead of
  //         O(services × operators) per render ────────────────────────────────
  const operatorMetricsMap = useMemo(() => {
    interface M {
      total: number;
      hours: number;
      byDemandType: { name: string; count: number }[];
      _days: Set<string>;
      _settlements: Set<string>;
      dias: number;
      assentamentosAtendidos: number;
    }
    const map: Record<string, M> = {};
    (services as any[])
      .filter(s => s.status === 'completed' && s.operator_id)
      .forEach(s => {
        if (!map[s.operator_id]) map[s.operator_id] = { total: 0, hours: 0, byDemandType: [], _days: new Set(), _settlements: new Set(), dias: 0, assentamentosAtendidos: 0 };
        const m = map[s.operator_id];
        m.total++;
        m.hours += Number(s.worked_hours) || 0;
        // Dia de operação = data de finalização (só a parte da data).
        const raw = s.completed_at || s.scheduled_date;
        if (raw) m._days.add(String(raw).slice(0, 10));
        if (s.settlement_id) m._settlements.add(s.settlement_id);
        const dt = (demandTypes as any[]).find(d => d.id === s.demand_type_id);
        const name = dt?.name || s.demand_types?.name || 'Desconhecido';
        const entry = m.byDemandType.find(e => e.name === name);
        if (entry) entry.count++;
        else m.byDemandType.push({ name, count: 1 });
      });
    Object.values(map).forEach(m => {
      m.byDemandType.sort((a, b) => b.count - a.count);
      m.dias = m._days.size;
      m.assentamentosAtendidos = m._settlements.size;
    });
    return map;
  }, [services, demandTypes]);

  const emptyMetrics = { total: 0, hours: 0, byDemandType: [] as { name: string; count: number }[], _days: new Set<string>(), _settlements: new Set<string>(), dias: 0, assentamentosAtendidos: 0 };
  const getOperatorMetrics = (operatorId: string) =>
    operatorMetricsMap[operatorId] ?? emptyMetrics;

  // ── Operator helpers ───────────────────────────────────────────────────────
  const handleCreate = async (
    data: { name: string; email: string; password: string; cpf?: string; avatarUrl?: string | null; demandTypeIds: string[]; machineryIds: string[]; settlementIds: string[]; glebaIds: string[]; cnhNumero?: string; cnhCategoria?: string; cnhValidade?: string }
  ) => {
    const { demandTypeIds, machineryIds, settlementIds, glebaIds, cnhNumero, cnhCategoria, cnhValidade, cpf, avatarUrl, ...operatorData } = data;
    const newUser = await createOperator.mutateAsync(operatorData);
    if (newUser?.id) {
      if (cpf || avatarUrl) await updateUserProfile.mutateAsync({ id: newUser.id, cpf: cpf || undefined, avatar_url: avatarUrl ?? undefined });
      await setOperatorDemandTypes.mutateAsync({ operatorId: newUser.id, demandTypeIds });
      await setOperatorMachinery.mutateAsync({ operatorId: newUser.id, machineryIds });
      await setOperatorSettlements.mutateAsync({ operatorId: newUser.id, settlementIds });
      await setOperatorGlebas.mutateAsync({ operatorId: newUser.id, glebaIds });
      await setDriverLicense.mutateAsync({ operatorId: newUser.id, nome: operatorData.name, numero: cnhNumero, categoria: cnhCategoria, validade: cnhValidade });
    }
    setIsFormOpen(false);
  };

  // Cria um MEMBRO DA EQUIPE INTERNA com login próprio e o cargo escolhido
  // (Secretário, Diretor, Supervisor, Coordenador ou Assistente de Campo).
  // Todos são role='admin'; só o Assistente de Campo tem restrições (tipos/
  // maquinário/assentamentos) — os demais são admins plenos.
  const handleCreateInternal = async (
    data: { name: string; email: string; password: string; cpf?: string; avatarUrl?: string | null; demandTypeIds: string[]; machineryIds: string[]; settlementIds: string[]; glebaIds: string[]; jobTitle?: string }
  ) => {
    const cargo = data.jobTitle || 'Assistente de Campo';
    const newUser = await createInternalUser.mutateAsync({
      name: data.name, email: data.email, password: data.password,
      role: 'admin', jobTitle: cargo,
    });
    if (newUser?.id) {
      if (data.cpf || data.avatarUrl) await updateUserProfile.mutateAsync({ id: newUser.id, cpf: data.cpf || undefined, avatar_url: data.avatarUrl ?? undefined });
      // Restrições só se aplicam ao Assistente de Campo.
      if (cargo === 'Assistente de Campo') {
        await setOperatorDemandTypes.mutateAsync({ operatorId: newUser.id, demandTypeIds: data.demandTypeIds });
        await setOperatorMachinery.mutateAsync({ operatorId: newUser.id, machineryIds: data.machineryIds });
        await setOperatorSettlements.mutateAsync({ operatorId: newUser.id, settlementIds: data.settlementIds });
        await setOperatorGlebas.mutateAsync({ operatorId: newUser.id, glebaIds: data.glebaIds });
      }
    }
    setAssistFormOpen(false);
  };

  const handleUpdate = async (data: { name: string; cpf?: string; avatarUrl?: string | null; demandTypeIds: string[]; machineryIds: string[]; settlementIds: string[]; glebaIds: string[]; cnhNumero?: string; cnhCategoria?: string; cnhValidade?: string }) => {
    if (editingOperator) {
      await updateOperator.mutateAsync({ userId: editingOperator.id, name: data.name });
      await updateUserProfile.mutateAsync({ id: editingOperator.id, cpf: data.cpf ?? '', avatar_url: data.avatarUrl ?? null });
      await setOperatorDemandTypes.mutateAsync({
        operatorId: editingOperator.id,
        demandTypeIds: data.demandTypeIds,
      });
      await setOperatorMachinery.mutateAsync({
        operatorId: editingOperator.id,
        machineryIds: data.machineryIds,
      });
      await setOperatorSettlements.mutateAsync({
        operatorId: editingOperator.id,
        settlementIds: data.settlementIds,
      });
      await setOperatorGlebas.mutateAsync({
        operatorId: editingOperator.id,
        glebaIds: data.glebaIds,
      });
      await setDriverLicense.mutateAsync({
        operatorId: editingOperator.id,
        nome: data.name,
        numero: data.cnhNumero, categoria: data.cnhCategoria, validade: data.cnhValidade,
      });
      setEditingOperator(null);
    }
  };

  const handleDelete = () => {
    if (deletingOperator) {
      deleteOperator.mutate(deletingOperator.id, { onSuccess: () => setDeletingOperator(null) });
    }
  };

  const handleToggleStatus = (operator: Operator) => {
    toggleStatus.mutate({ userId: operator.id, is_active: !operator.is_active });
  };

  // Equipe interna (administradores) e operadores — para "puxar" ao cadastrar responsável técnico.
  const equipeParaTecnico = useMemo<PessoaEquipe[]>(() => {
    const out: PessoaEquipe[] = (adminUsers as AppUser[]).map((u) => ({
      id: u.id, name: u.name, cpf: u.cpf, cargo: u.jobTitle || '', avatarUrl: u.avatarUrl ?? null, grupo: 'Equipe interna' as const,
    }));
    ((operators ?? []) as Operator[]).forEach((o) => {
      if (out.some((x) => x.id === o.id)) return;
      const p = (profilesMap as Map<string, any> | undefined)?.get(o.id);
      out.push({ id: o.id, name: o.name, cpf: p?.cpf ?? null, cargo: 'Operador', avatarUrl: p?.avatarUrl ?? null, grupo: 'Operadores' });
    });
    return out.filter((p) => p.name);
  }, [adminUsers, operators, profilesMap]);

  // ── Technician helpers ─────────────────────────────────────────────────────
  const getTechnicianServiceCount = (techId: string) =>
    (services as any[]).filter((s: any) => s.responsible_technician_id === techId).length;

  const handleTechCreate = (data: { name: string; cpf: string; cargo: string; photoUrl: string | null }) => {
    createTech.mutate(
      { name: data.name, cpf: data.cpf || null, cargo: data.cargo || null, photo_url: data.photoUrl },
      { onSuccess: () => setTechFormOpen(false) }
    );
  };

  const handleTechUpdate = (data: { name: string; cpf: string; cargo: string; photoUrl: string | null }) => {
    if (!editingTech) return;
    updateTech.mutate(
      { id: editingTech.id, name: data.name, cpf: data.cpf || null, cargo: data.cargo || null, photo_url: data.photoUrl },
      { onSuccess: () => setEditingTech(null) }
    );
  };

  const handleTechDelete = () => {
    if (deletingTech) {
      deleteTech.mutate(deletingTech.id, { onSuccess: () => setDeletingTech(null) });
    }
  };

  // ── Operator columns ───────────────────────────────────────────────────────
  const operatorColumns = [
    {
      key: 'name',
      header: 'Nome',
      render: (row: Operator) => (
        <div className="flex items-center gap-2">
          <AvatarThumb url={avatarOf(row.id)} />
          <span className="font-medium">{row.name}</span>
        </div>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      className: 'hidden sm:table-cell',
      render: (row: Operator) => <span className="truncate max-w-[200px] block">{row.email}</span>,
    },
    {
      key: 'cpf',
      header: 'CPF',
      className: 'hidden md:table-cell',
      render: (row: Operator) => <span className="text-muted-foreground">{cpfOf(row.id) || '—'}</span>,
    },
    {
      key: 'completed',
      header: 'Atendimentos',
      render: (row: Operator) => {
        const metrics = getOperatorMetrics(row.id);
        return (
          <Badge variant="secondary" className="gap-1">
            <CheckCircle className="h-3 w-3" />
            {metrics.total}
          </Badge>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: Operator) => (
        <div className="flex items-center gap-2">
          <Switch
            checked={row.is_active}
            onCheckedChange={() => handleToggleStatus(row)}
            disabled={toggleStatus.isPending}
          />
          <Badge variant="outline" className={`hidden sm:inline-flex ${row.is_active ? 'status-completed' : ''}`}>
            {row.is_active ? 'Ativo' : 'Inativo'}
          </Badge>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Ações',
      render: (row: Operator) => (
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setMetricsOperator(row); }} title="Ver detalhes">
            <Eye className="h-4 w-4 text-primary" />
          </Button>
          <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setEditingOperator(row); }}>
            <Pencil className="h-4 w-4" />
          </Button>
          {isFullAdmin && (
            <Button variant="ghost" size="icon" title="Redefinir senha"
              onClick={(e) => { e.stopPropagation(); setSenhaDe({ id: row.id, name: row.name }); }}>
              <KeyRound className="h-4 w-4 text-amber-600" />
            </Button>
          )}
          {canDelete && (
            <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setDeletingOperator(row); }}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  // ── Technician columns ─────────────────────────────────────────────────────
  const technicianColumns = [
    {
      key: 'name',
      header: 'Nome',
      render: (row: ResponsibleTechnician) => (
        <div className="flex items-center gap-2">
          <AvatarThumb url={row.photo_url} />
          <span className="font-medium">{row.name}</span>
        </div>
      ),
    },
    {
      key: 'cpf',
      header: 'CPF / CNPJ',
      className: 'hidden sm:table-cell',
      render: (row: ResponsibleTechnician) => <span>{row.cpf || '—'}</span>,
    },
    {
      key: 'cargo',
      header: 'Cargo',
      className: 'hidden md:table-cell',
      render: (row: ResponsibleTechnician) => (
        <span className="text-muted-foreground">{row.cargo || '—'}</span>
      ),
    },
    {
      key: 'atendimentos',
      header: 'Atendimentos',
      render: (row: ResponsibleTechnician) => (
        <Badge variant="secondary" className="gap-1">
          <ClipboardList className="h-3 w-3" />
          {getTechnicianServiceCount(row.id)}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: ResponsibleTechnician) => (
        <div className="flex items-center gap-2">
          <Switch
            checked={row.is_active}
            onCheckedChange={() =>
              updateTech.mutate({ id: row.id, is_active: !row.is_active })
            }
            disabled={updateTech.isPending}
          />
          <Badge variant="outline" className={`hidden sm:inline-flex ${row.is_active ? 'status-completed' : ''}`}>
            {row.is_active ? 'Ativo' : 'Inativo'}
          </Badge>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Ações',
      render: (row: ResponsibleTechnician) => (
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" title="Ver detalhes e atendimentos" onClick={(e) => { e.stopPropagation(); setDetalheTech(row); }}>
            <Eye className="h-4 w-4 text-primary" />
          </Button>
          <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setEditingTech(row); }}>
            <Pencil className="h-4 w-4" />
          </Button>
          {canDelete && (
            <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setDeletingTech(row); }}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  // ── Admin columns ──────────────────────────────────────────────────────────
  const adminColumns = [
    {
      key: 'name',
      header: 'Nome',
      render: (row: AppUser) => (
        <div className="flex items-center gap-2">
          <AvatarThumb url={row.avatarUrl} />
          <span className="font-medium">{row.name}</span>
          {row.email === 'edivaldo@secretaria.com' && (
            <span className="text-xs text-muted-foreground italic">(Dono)</span>
          )}
        </div>
      ),
    },
    {
      key: 'cargo',
      header: 'Função',
      render: (row: AppUser) => (
        row.jobTitle === 'Secretário de Agricultura' ? (
          <Badge className="bg-primary text-primary-foreground">{row.jobTitle}</Badge>
        ) : (
          <span className={row.jobTitle ? 'font-medium' : 'text-muted-foreground'}>{row.jobTitle || '—'}</span>
        )
      ),
    },
    {
      key: 'email',
      header: 'Email',
      className: 'hidden md:table-cell',
      render: (row: AppUser) => <span className="truncate max-w-[220px] block">{row.email}</span>,
    },
    {
      key: 'cpf',
      header: 'CPF',
      className: 'hidden sm:table-cell',
      render: (row: AppUser) => <span className="text-muted-foreground">{row.cpf || '—'}</span>,
    },
    {
      key: 'actions',
      header: 'Ações',
      render: (row: AppUser) => (
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setEditingAdmin(row); }} title="Editar CPF">
            <Pencil className="h-4 w-4" />
          </Button>
          {isFullAdmin && (
            <Button variant="ghost" size="icon" title="Redefinir senha"
              onClick={(e) => { e.stopPropagation(); setSenhaDe({ id: row.id, name: row.name }); }}>
              <KeyRound className="h-4 w-4 text-amber-600" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const metricsData = metricsOperator ? getOperatorMetrics(metricsOperator.id) : null;
  // Pendentes cadastrados para o operador (pendente, próximo e em execução).
  const pendentesOperador = metricsOperator
    ? (services as any[]).filter((s) => s.operator_id === metricsOperator.id && s.status !== 'completed' && s.status !== 'cancelled')
    : [];

  return (
    <AppLayout>
      <PageHeader
        title="Colaboradores"
        description="Gerencie operadores e responsáveis técnicos"
        action={
          activeTab === 'operators'
            ? { label: 'Novo Operador', onClick: () => setIsFormOpen(true), icon: <Plus className="h-4 w-4 mr-2" /> }
            : activeTab === 'admins'
              ? (isFullAdmin
                  ? { label: 'Novo integrante', onClick: () => setAssistFormOpen(true), icon: <Plus className="h-4 w-4 mr-2" /> }
                  : undefined)
              : activeTab === 'motoristas'
                ? undefined
                : { label: 'Novo Responsável', onClick: () => setTechFormOpen(true), icon: <Plus className="h-4 w-4 mr-2" /> }
        }
      />

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="space-y-4">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="admins" className="gap-2">
            <User className="h-4 w-4" />
            Equipe interna
          </TabsTrigger>
          <TabsTrigger value="operators" className="gap-2">
            <UserCog className="h-4 w-4" />
            Operadores
          </TabsTrigger>
          <TabsTrigger value="technicians" className="gap-2">
            <HardHat className="h-4 w-4" />
            Responsáveis Técnicos
          </TabsTrigger>
          <TabsTrigger value="motoristas" className="gap-2">
            <Car className="h-4 w-4" />
            Motoristas
          </TabsTrigger>
        </TabsList>

        {/* ── Motoristas (só dirigem — Minhas viagens) ── */}
        <TabsContent value="motoristas">
          <MotoristasTab />
        </TabsContent>

        {/* ── Operadores tab ── */}
        <TabsContent value="operators">
          {opError ? (
            <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-6 text-center space-y-3">
              <p className="text-sm text-destructive font-medium">
                Não foi possível carregar os operadores (falha de conexão ou sessão expirada).
              </p>
              <p className="text-xs text-muted-foreground">
                Isso não apaga nenhum operador — é só a listagem que não carregou. Tente recarregar; se persistir, saia e entre novamente (renova a sessão).
              </p>
              <Button variant="outline" size="sm" onClick={() => refetchOperators()}>
                <RefreshCw className="h-4 w-4 mr-2" /> Recarregar
              </Button>
            </div>
          ) : (
            <DataTable
              data={operators || []}
              columns={operatorColumns}
              keyExtractor={(row) => row.id}
              isLoading={opLoading}
              emptyMessage="Nenhum operador cadastrado"
            />
          )}
        </TabsContent>

        {/* ── Administradores tab ── */}
        <TabsContent value="admins">
          <DataTable
            data={adminUsers}
            columns={adminColumns}
            keyExtractor={(row) => row.id}
            isLoading={adminsLoading}
            emptyMessage="Nenhum administrador"
          />
        </TabsContent>

        {/* ── Responsáveis Técnicos tab ── */}
        <TabsContent value="technicians">
          <DataTable
            data={(technicians as ResponsibleTechnician[]) || []}
            columns={technicianColumns}
            keyExtractor={(row) => row.id}
            isLoading={techLoading}
            emptyMessage="Nenhum responsável técnico cadastrado"
          />
        </TabsContent>
      </Tabs>

      {/* ── Operator Metrics Sheet ─────────────────────────────────────────── */}
      <Sheet open={!!metricsOperator} onOpenChange={(open) => !open && setMetricsOperator(null)}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="text-left">Detalhes do Operador</SheetTitle>
          </SheetHeader>
          {metricsOperator && metricsData && (
            <div className="mt-6 space-y-6">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-full bg-primary/10">
                  <UserCog className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="font-semibold text-lg">{metricsOperator.name}</p>
                  <p className="text-sm text-muted-foreground">{metricsOperator.email}</p>
                </div>
              </div>
              {/* Relatórios do Operador — mesmo PDF padrão (Relatório de Atividades),
                  só com os atendimentos DESTE operador: realizados (finalizados) e
                  pendentes (cadastrados para ele e ainda não finalizados). */}
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  className="gap-2"
                  disabled={metricsData.total === 0}
                  onClick={() => generateExecutiveReport({
                    services: (services as any[]).filter((s) => s.operator_id === metricsOperator.id),
                    deliveries: [],
                    producers: [],
                    demandTypes: demandTypes as any[],
                    settlements: settlements as any[],
                    category: 'all',
                    settlementId: 'all',
                    servicesOnly: true,
                    includeDamRevenue: isFullAdmin,
                    scope: 'completed',
                    operator: {
                      name: metricsOperator.name,
                      extraKpis: [
                        { label: 'Dias de operação', value: String((metricsData as any).dias ?? 0) },
                        { label: 'Assentamentos atendidos', value: String((metricsData as any).assentamentosAtendidos ?? 0) },
                      ],
                    },
                  })}
                >
                  <FileDown className="h-4 w-4" />
                  Realizados (PDF)
                </Button>
                <Button
                  variant="outline"
                  className="gap-2"
                  disabled={pendentesOperador.length === 0}
                  title={pendentesOperador.length === 0 ? 'Nenhum atendimento pendente cadastrado para este operador' : undefined}
                  onClick={() => generateExecutiveReport({
                    services: pendentesOperador,
                    deliveries: [],
                    producers: [],
                    demandTypes: demandTypes as any[],
                    settlements: settlements as any[],
                    category: 'all',
                    settlementId: 'all',
                    servicesOnly: true,
                    includeDamRevenue: false,
                    scope: 'active',
                    operator: {
                      name: metricsOperator.name,
                      extraKpis: [
                        { label: 'Em execução', value: String(pendentesOperador.filter((s) => s.status === 'in_progress').length) },
                        { label: 'Assentamentos', value: String(new Set(pendentesOperador.map((s) => s.settlement_id).filter(Boolean)).size) },
                      ],
                    },
                  })}
                >
                  <FileDown className="h-4 w-4" />
                  Pendentes ({pendentesOperador.length})
                </Button>
              </div>
              <Separator />
              <Card className="bg-gradient-to-br from-primary/10 to-primary/5">
                <CardContent className="p-6 flex items-center gap-4">
                  <div className="p-3 rounded-xl bg-primary/20">
                    <CheckCircle className="h-8 w-8 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Atendimentos realizados</p>
                    <p className="text-4xl font-black text-foreground">{metricsData.total}</p>
                  </div>
                </CardContent>
              </Card>

              {/* Resumo em números */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg border p-3 text-center">
                  <p className="text-2xl font-bold text-foreground">{(metricsData as any).dias ?? 0}</p>
                  <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">dias de operação</p>
                </div>
                <div className="rounded-lg border p-3 text-center">
                  <p className="text-2xl font-bold text-foreground">{(metricsData as any).assentamentosAtendidos ?? 0}</p>
                  <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">assentamentos atendidos</p>
                </div>
                <div className="rounded-lg border p-3 text-center">
                  <p className="text-2xl font-bold text-foreground">{((metricsData as any).hours ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</p>
                  <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">horas realizadas</p>
                </div>
              </div>

              {/* Assentamentos que o operador pode operar (selecionados no cadastro) */}
              <div>
                <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-2">
                  <Landmark className="h-4 w-4" />
                  Assentamentos selecionados
                </h3>
                {metricsOperatorSettlementNames.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Todos os assentamentos (nenhuma restrição).</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {metricsOperatorSettlementNames.map((n) => (
                      <Badge key={n} variant="secondary">{n}</Badge>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                  <ClipboardList className="h-4 w-4" />
                  Atendimentos por Tipo de Serviço
                </h3>
                {metricsData.byDemandType.length === 0 ? (
                  <p className="text-center text-muted-foreground py-6">Nenhum atendimento finalizado</p>
                ) : (
                  <div className="space-y-2">
                    {metricsData.byDemandType.map((item, index) => (
                      <div key={index} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border">
                        <span className="font-medium">{item.name}</span>
                        <Badge variant="secondary" className="text-base px-3">{item.count}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* ── Operator Dialogs ────────────────────────────────────────────────── */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Novo Operador</DialogTitle></DialogHeader>
          <OperatorForm
            onSubmit={(data) => handleCreate(data as Parameters<typeof handleCreate>[0])}
            onCancel={() => setIsFormOpen(false)}
            isLoading={createOperator.isPending || setOperatorDemandTypes.isPending || setOperatorMachinery.isPending || setOperatorSettlements.isPending || setOperatorGlebas.isPending}
            mode="create"
            demandTypes={operatorDemandTypeOptions}
            machinery={operatorMachineryOptions}
            settlements={operatorSettlementOptions}
            glebas={operatorGlebaOptions}
          />
        </DialogContent>
      </Dialog>

      {/* Novo integrante da equipe interna — escolhe o cargo; só o Assistente
          de Campo tem restrições (tipos/maquinário/assentamentos). */}
      <Dialog open={assistFormOpen} onOpenChange={setAssistFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Novo integrante da equipe interna</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground -mt-2">
            Selecione a função. O <strong>Assistente de Campo</strong> tem acesso restrito
            (Maquinários + Atendimentos por operador) e só vê atendimentos dos maquinários e
            assentamentos selecionados. Os demais cargos têm acesso completo.
          </p>
          <OperatorForm
            onSubmit={(data) => handleCreateInternal(data as Parameters<typeof handleCreateInternal>[0])}
            onCancel={() => setAssistFormOpen(false)}
            isLoading={createInternalUser.isPending || setOperatorDemandTypes.isPending || setOperatorMachinery.isPending || setOperatorSettlements.isPending || setOperatorGlebas.isPending}
            mode="create"
            roleOptions={FUNCOES_EQUIPE}
            initialRole="Assistente de Campo"
            demandTypes={operatorDemandTypeOptions}
            machinery={operatorMachineryOptions}
            settlements={operatorSettlementOptions}
            glebas={operatorGlebaOptions}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingOperator} onOpenChange={(open) => !open && setEditingOperator(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar Operador</DialogTitle></DialogHeader>
          {editingOperator && (
            (editingDtLoading || editingMachLoading || editingSettlLoading || editingGlebaLoading) ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <OperatorForm
                key={editingOperator.id}
                defaultValues={{ name: editingOperator.name, email: editingOperator.email, cpf: cpfOf(editingOperator.id), avatarUrl: avatarOf(editingOperator.id) }}
                onSubmit={handleUpdate}
                onCancel={() => setEditingOperator(null)}
                isLoading={updateOperator.isPending || setOperatorDemandTypes.isPending || setOperatorMachinery.isPending || setOperatorSettlements.isPending || setOperatorGlebas.isPending}
                mode="edit"
                demandTypes={operatorDemandTypeOptions}
                initialDemandTypeIds={editingOperatorDemandTypeIds}
                machinery={operatorMachineryOptions}
                initialMachineryIds={editingOperatorMachineryIds}
                settlements={operatorSettlementOptions}
                initialSettlementIds={editingOperatorSettlementIds}
                glebas={operatorGlebaOptions}
                initialGlebaIds={editingOperatorGlebaIds}
                initialCnh={editingOperatorCnh}
              />
            )
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deletingOperator}
        onOpenChange={(open) => !open && setDeletingOperator(null)}
        title="Excluir Operador"
        description={`Tem certeza que deseja excluir o operador "${deletingOperator?.name}"?`}
        onConfirm={handleDelete}
        variant="destructive"
      />

      {/* ── Admin edit dialog (CPF/nome) ─────────────────────────────────────── */}
      <Dialog open={!!editingAdmin} onOpenChange={(open) => !open && setEditingAdmin(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar Administrador</DialogTitle></DialogHeader>
          {editingAdmin && (
            <AdminEditForm
              initial={{ name: editingAdmin.name, cpf: editingAdmin.cpf, avatarUrl: editingAdmin.avatarUrl, jobTitle: editingAdmin.jobTitle }}
              isPending={updateUserProfile.isPending}
              canEditFunction={isFullAdmin}
              onCancel={() => setEditingAdmin(null)}
              onSubmit={(data) => {
                updateUserProfile.mutate(
                  { id: editingAdmin.id, name: data.name, cpf: data.cpf, avatar_url: data.avatarUrl, ...(isFullAdmin ? { job_title: data.jobTitle } : {}) },
                  { onSuccess: () => setEditingAdmin(null) },
                );
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* ── Detalhes do responsável técnico ─────────────────────────────────── */}
      <DetalhesTecnicoSheet tecnico={detalheTech} services={services as any[]} onClose={() => setDetalheTech(null)} />

      {/* ── Technician Dialogs ───────────────────────────────────────────────── */}
      <Dialog open={techFormOpen} onOpenChange={setTechFormOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Novo Responsável Técnico</DialogTitle></DialogHeader>
          <TechnicianForm
            equipe={equipeParaTecnico}
            onSubmit={handleTechCreate}
            onCancel={() => setTechFormOpen(false)}
            isPending={createTech.isPending}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingTech} onOpenChange={(open) => !open && setEditingTech(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar Responsável Técnico</DialogTitle></DialogHeader>
          {editingTech && (
            <TechnicianForm
              initial={editingTech}
              onSubmit={handleTechUpdate}
              onCancel={() => setEditingTech(null)}
              isPending={updateTech.isPending}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deletingTech}
        onOpenChange={(open) => !open && setDeletingTech(null)}
        title="Excluir Responsável Técnico"
        description={`Tem certeza que deseja excluir "${deletingTech?.name}"? Esta ação não pode ser desfeita.`}
        onConfirm={handleTechDelete}
        variant="destructive"
      />
      <RedefinirSenhaDialog pessoa={senhaDe} onClose={() => setSenhaDe(null)} />
    </AppLayout>
  );
}
