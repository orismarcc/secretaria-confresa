// Viagens da Frota (etapa 3a): Pedidos · Agenda · Histórico.
// Fluxo: pedido → aprovação (escritório) → saída → paradas → destino → retorno;
// cada ponto do trajeto com localização (GPS ou marcada no mapa), hora e km.
// O banco garante as regras (sem conflito de agenda, veículo em manutenção não
// sai, finalidade obrigatória, km final ≥ inicial); a tela avisa antes.
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { SearchInput } from '@/components/SearchInput';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Plus, Pencil, Trash2, ArrowRight, FileSignature, Link2, Check, X, LogOut, LogIn, Inbox, CalendarDays, History,
  User, Clock, Gauge, Ban, AlertTriangle, MapPin, Flag, Route, Crosshair,
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { textIncludes } from '@/lib/text';
import { numeroOuNulo } from '@/lib/frotaTecnico';
import {
  agruparPorDia, conflitosDe, juntarDataHora, kmAnterior, kmPercorridos, separarDataHora, statusViagemInfo,
  COR_PONTO, ROTULO_PONTO, type TipoPontoViagem,
} from '@/lib/viagens';
import { avisoLeitura, leituraAtual } from '@/lib/frotaSituacao';
import { useFrotaSituacao } from '@/hooks/useFrotaSituacao';
import {
  useViagens, useSaveViagem, useDeleteViagem, useAcaoViagem, useCondutores, useTermos, termoLabel, type Viagem,
  useViagemPontos, useRegistrarPonto, useApagarPonto, type ViagemPonto,
} from '@/hooks/useTransito';
import { useMachinery } from '@/hooks/useSupabaseData';
import { useMaintenances } from '@/hooks/useMaintenanceData';
import { CidadeUfInput, normalizeCidadeUf } from '@/components/transito/CidadeUfInput';
import { EscolherNoMapaDialog, type PontoMapa } from '@/components/mapa/EscolherNoMapaDialog';
import { TrajetoMapa } from '@/components/transito/TrajetoMapa';
import { FotoViagem } from '@/components/transito/FotoViagem';
import { useGeolocation } from '@/hooks/useGeolocation';

const NONE = '__none__';
const ORIGEM_PADRAO = 'Confresa/MT';
type Sub = 'pedidos' | 'agenda' | 'historico';
const SUBS: Sub[] = ['pedidos', 'agenda', 'historico'];

const dataHora = (iso?: string | null) => (iso ? format(new Date(iso), "dd/MM 'às' HH:mm", { locale: ptBR }) : '—');
const hora = (iso?: string | null) => (iso ? format(new Date(iso), 'HH:mm') : '—');
const diaLongo = (d: string) => (d === 'sem-data' ? 'Sem data' : format(new Date(`${d}T12:00:00`), "EEEE, dd 'de' MMMM", { locale: ptBR }));
const diaAntigo = (iso?: string | null) => (iso ? format(new Date(iso.slice(0, 10) + 'T12:00:00'), 'dd/MM/yyyy') : '—');
const km = (v?: number | null) => (v == null ? '—' : `${Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} km`);

const vazio = {
  termo_id: NONE, machinery_id: '', condutor_id: NONE, origem: ORIGEM_PADRAO, destino: '', nad: '', finalidade: '',
  saidaData: '', saidaHora: '08:00', retornoData: '', retornoHora: '18:00', observacao: '',
};

export function ViagensTab() {
  const { data: viagens = [], isLoading } = useViagens();
  const { data: machinery = [] } = useMachinery();
  const { data: condutores = [] } = useCondutores();
  const { data: termos = [] } = useTermos();
  const { data: manutencoes = [] } = useMaintenances();
  const { leituras } = useFrotaSituacao();
  const save = useSaveViagem();
  const del = useDeleteViagem();
  const acao = useAcaoViagem();
  const { data: pontos = [] } = useViagemPontos();
  const registrarPonto = useRegistrarPonto();
  const apagarPonto = useApagarPonto();

  const [params, setParams] = useSearchParams();
  const pedidos = useMemo(() => viagens.filter((v) => v.status === 'solicitada'), [viagens]);
  const agenda = useMemo(() => viagens.filter((v) => v.status === 'programada' || v.status === 'em_andamento'), [viagens]);
  const historico = useMemo(() => viagens.filter((v) => ['concluida', 'cancelada', 'recusada'].includes(v.status)), [viagens]);
  const pedida = params.get('sub') as Sub | null;
  const sub: Sub = pedida && SUBS.includes(pedida) ? pedida : pedidos.length > 0 ? 'pedidos' : 'agenda';
  const setSub = (s: string) => setParams((p) => { const n = new URLSearchParams(p); n.set('sub', s); return n; }, { replace: true });

  const veiculos = useMemo(() => (machinery as any[]).filter((m) => m.kind === 'veiculo'), [machinery]);
  const veiculoPorId = useMemo(() => new Map((machinery as any[]).map((m) => [m.id, m])), [machinery]);
  const emManutencao = useMemo(() => new Set(manutencoes.filter((m) => !m.ended_at).map((m) => m.machinery_id)), [manutencoes]);

  // ── Formulário (novo / editar) ──
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState<Viagem | null>(null);
  const [f, setF] = useState<typeof vazio>(vazio);
  const set = (patch: Partial<typeof vazio>) => setF((s) => ({ ...s, ...patch }));
  const termo = f.termo_id !== NONE ? termos.find((t) => t.id === f.termo_id) : undefined;

  const aplicarTermo = (id: string) => {
    if (id === NONE) { set({ termo_id: NONE }); return; }
    const t = termos.find((x) => x.id === id);
    if (!t) return;
    set({ termo_id: id, machinery_id: t.machinery_id, condutor_id: t.condutor_id || NONE, origem: t.origem || f.origem, destino: t.destino || f.destino });
  };

  const abrirNovo = () => { setEditando(null); setF(vazio); setAberto(true); };
  const abrirEditar = (v: Viagem) => {
    const s = separarDataHora(v.saida_prevista);
    const r = separarDataHora(v.retorno_previsto);
    setEditando(v);
    setF({
      termo_id: v.termo_id || NONE, machinery_id: v.machinery_id, condutor_id: v.condutor_id || NONE,
      origem: v.origem || '', destino: v.destino || '', nad: v.nad || '', finalidade: v.finalidade || '',
      saidaData: s.data || (v.data_saida || '').slice(0, 10), saidaHora: s.hora || '08:00',
      retornoData: r.data || (v.data_retorno || '').slice(0, 10), retornoHora: r.hora || '18:00',
      observacao: v.observacao || '',
    });
    setAberto(true);
  };

  const saidaIso = juntarDataHora(f.saidaData, f.saidaHora);
  const retornoIso = juntarDataHora(f.retornoData, f.retornoHora);
  const periodoInvalido = !!saidaIso && !!retornoIso && new Date(retornoIso) <= new Date(saidaIso);
  const condutorId = f.condutor_id === NONE ? null : f.condutor_id;
  const conflitos = f.machinery_id && saidaIso && retornoIso && !periodoInvalido
    ? conflitosDe({ id: editando?.id, machinery_id: f.machinery_id, condutor_id: condutorId, saida_prevista: saidaIso, retorno_previsto: retornoIso }, viagens as any)
    : { veiculo: [], condutor: [] };
  const temConflito = conflitos.veiculo.length > 0 || conflitos.condutor.length > 0;
  const podeSalvar = !!f.machinery_id && !!saidaIso && !!retornoIso && !periodoInvalido && !!f.finalidade.trim();

  const enviar = (status: 'solicitada' | 'programada') => {
    if (!podeSalvar) return;
    // O banco reaplica os dados do termo (gatilho), então aqui só enviamos o formulário.
    const dados: Record<string, unknown> = {
      termo_id: f.termo_id === NONE ? null : f.termo_id,
      machinery_id: f.machinery_id, condutor_id: condutorId,
      origem: normalizeCidadeUf(f.origem), destino: normalizeCidadeUf(f.destino),
      nad: f.nad.trim() || null, finalidade: f.finalidade.trim(),
      saida_prevista: saidaIso, retorno_previsto: retornoIso,
      observacao: f.observacao.trim() || null,
    };
    if (editando) {
      // Editar não muda a situação, exceto quando o escritório aprova pelo próprio formulário.
      if (editando.status === 'solicitada' && status === 'programada') dados.status = 'programada';
      save.mutate({ id: editando.id, ...dados }, { onSuccess: () => setAberto(false) });
    } else {
      save.mutate({ ...dados, status }, { onSuccess: () => setAberto(false) });
    }
  };

  // ── Passos do fluxo ──
  const [recusar, setRecusar] = useState<Viagem | null>(null);
  const [motivo, setMotivo] = useState('');
  const [cancelar, setCancelar] = useState<Viagem | null>(null);
  const [excluir, setExcluir] = useState<Viagem | null>(null);
  type TipoRegistro = TipoPontoViagem | 'km';
  const [registro, setRegistro] = useState<{ v: Viagem; tipo: TipoRegistro } | null>(null);
  const [regData, setRegData] = useState('');
  const [regHora, setRegHora] = useState('');
  const [regKm, setRegKm] = useState('');
  const [regKm2, setRegKm2] = useState('');
  const [regPonto, setRegPonto] = useState<PontoMapa | null>(null);
  const [regFonte, setRegFonte] = useState<'gps' | 'mapa'>('mapa');
  const [regLocal, setRegLocal] = useState('');
  const [mapaAberto, setMapaAberto] = useState(false);
  const [verTrajeto, setVerTrajeto] = useState<Viagem | null>(null);
  const { getCurrentPosition, isLoading: gpsLoading } = useGeolocation();

  const pontosPorViagem = useMemo(() => {
    const m = new Map<string, ViagemPonto[]>();
    pontos.forEach((p) => { if (!m.has(p.viagem_id)) m.set(p.viagem_id, []); m.get(p.viagem_id)!.push(p); });
    return m;
  }, [pontos]);
  const pontosDe = (id: string) => pontosPorViagem.get(id) || [];
  const ultimoPonto = (id: string): PontoMapa | null => {
    const l = pontosDe(id);
    return l.length ? { lat: l[l.length - 1].latitude, lng: l[l.length - 1].longitude } : null;
  };

  const abrirRegistro = (v: Viagem, tipo: TipoRegistro) => {
    const agora = separarDataHora(new Date().toISOString());
    setRegistro({ v, tipo });
    setRegData(agora.data); setRegHora(agora.hora);
    setRegKm(tipo === 'km' ? (v.km_saida != null ? String(v.km_saida) : '') : '');
    setRegKm2(v.km_chegada != null ? String(v.km_chegada) : '');
    setRegPonto(null); setRegFonte('mapa');
    setRegLocal(tipo === 'destino' ? (v.destino || '') : tipo === 'saida' ? (v.origem || '') : tipo === 'retorno' ? (v.origem || '') : '');
  };

  const usarGps = async () => {
    try {
      const { latitude, longitude } = await getCurrentPosition();
      setRegPonto({ lat: Number(latitude.toFixed(6)), lng: Number(longitude.toFixed(6)) }); setRegFonte('gps');
    } catch { /* o aviso já aparece pelo próprio GPS; dá para marcar no mapa */ }
  };

  const leituraDoVeiculo = (id: string) => {
    const m = veiculoPorId.get(id);
    return m ? leituraAtual(m, (leituras[id] || []).filter((l) => !(l.origem === 'viagem' && registro && l.ref === registro.v.id))) : null;
  };
  const regHoraIso = juntarDataHora(regData, regHora);
  const regKmInvalido = (regKm.trim() !== '' && numeroOuNulo(regKm) == null) || (regKm2.trim() !== '' && numeroOuNulo(regKm2) == null);
  const kmRef = registro && registro.tipo !== 'saida' && registro.tipo !== 'km'
    ? (kmAnterior(pontosDe(registro.v.id), regHoraIso || new Date().toISOString()) ?? (registro.v.km_saida ?? null))
    : null;
  const kmDigitado = numeroOuNulo(regKm);
  const regKmMenor = registro?.tipo === 'km'
    ? (kmDigitado != null && numeroOuNulo(regKm2) != null && Number(numeroOuNulo(regKm2)) < kmDigitado)
    : (kmRef != null && kmDigitado != null && kmDigitado < Number(kmRef));
  const avisoSaida = registro && (registro.tipo === 'saida' || registro.tipo === 'km') ? avisoLeitura(regKm, leituraDoVeiculo(registro.v.machinery_id)) : null;
  const regHoraAntes = !!registro && registro.tipo !== 'saida' && registro.tipo !== 'km' && !!registro.v.saida_em && !!regHoraIso
    && new Date(regHoraIso) < new Date(registro.v.saida_em);
  const saidaBloqueada = registro?.tipo === 'saida' && emManutencao.has(registro.v.machinery_id);
  // Fotos do odômetro (saída/retorno) para o escritório conferir e digitar o km.
  const fotosKm = registro?.tipo === 'km' ? pontosDe(registro.v.id).filter((p) => p.foto_path && (p.tipo === 'saida' || p.tipo === 'retorno')) : [];

  const confirmarRegistro = () => {
    if (!registro) return;
    const { v, tipo } = registro;
    if (tipo === 'km') {
      acao.mutate({ id: v.id, patch: { km_saida: numeroOuNulo(regKm), km_chegada: numeroOuNulo(regKm2) }, msg: 'Km da viagem atualizado' },
        { onSuccess: () => setRegistro(null) });
      return;
    }
    if (!regPonto || !regHoraIso) return;
    const msg = tipo === 'saida' ? 'Saída registrada' : tipo === 'retorno' ? 'Retorno registrado — viagem concluída'
      : tipo === 'destino' ? 'Chegada ao destino registrada' : 'Parada registrada';
    registrarPonto.mutate({
      viagem_id: v.id, tipo, quando: regHoraIso, latitude: regPonto.lat, longitude: regPonto.lng, fonte: regFonte,
      local: regLocal.trim() || null, km: kmDigitado, msg,
    }, { onSuccess: () => setRegistro(null) });
  };

  const veiculoNome = (v: Viagem) => v.machinery?.name || veiculoPorId.get(v.machinery_id)?.name || 'Veículo';
  const trajeto = (v: Viagem) => (
    <span className="inline-flex items-center gap-1 flex-wrap">
      <span>{v.origem || '—'}</span><ArrowRight className="h-3 w-3 text-muted-foreground" /><span>{v.destino || '—'}</span>
    </span>
  );

  // ── Cartão de uma viagem ──
  const Cartao = ({ v }: { v: Viagem }) => {
    const st = statusViagemInfo(v.status);
    const conf = v.status === 'solicitada' && v.saida_prevista && v.retorno_previsto
      ? conflitosDe({ id: v.id, machinery_id: v.machinery_id, condutor_id: v.condutor_id, saida_prevista: v.saida_prevista, retorno_previsto: v.retorno_previsto }, viagens as any)
      : null;
    const manut = (v.status === 'solicitada' || v.status === 'programada') && emManutencao.has(v.machinery_id);
    const percorrido = kmPercorridos(v);
    const pts = pontosDe(v.id);
    const destinoPt = pts.find((p) => p.tipo === 'destino');
    const temDestino = !!destinoPt;
    const paradas = pts.filter((p) => p.tipo === 'parada').length;
    const faltaKm = pts.some((p) => p.foto_path && ((p.tipo === 'saida' && v.km_saida == null) || (p.tipo === 'retorno' && v.km_chegada == null)));
    return (
      <div data-testid="cartao-viagem" className={cn('rounded-xl border bg-card p-4 flex flex-col gap-2 shadow-sm', v.status === 'em_andamento' && 'border-amber-300 bg-amber-50/40 dark:bg-amber-500/5')}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold text-sm truncate">{veiculoNome(v)}</p>
            <p className="text-xs text-muted-foreground">{trajeto(v)}</p>
          </div>
          <Badge variant="outline" className={cn('shrink-0', st.classe)}>{st.label}</Badge>
        </div>
        {v.finalidade && <p className="text-sm line-clamp-2">{v.finalidade}</p>}
        <div className="text-xs text-muted-foreground space-y-0.5">
          {v.saida_prevista
            ? <p className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> {dataHora(v.saida_prevista)} → {dataHora(v.retorno_previsto)}</p>
            : <p className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> {diaAntigo(v.data_saida)}</p>}
          <p className="flex items-center gap-1.5"><User className="h-3.5 w-3.5" /> {v.condutores?.name || 'Condutor não definido'}</p>
          {(v.saida_em || v.km_saida != null) && (
            <p className="flex items-center gap-1.5"><LogOut className="h-3.5 w-3.5" /> Saiu {v.saida_em ? dataHora(v.saida_em) : ''}{v.km_saida != null ? ` · ${km(v.km_saida)}` : ''}</p>
          )}
          {destinoPt && (
            <p className="flex items-center gap-1.5"><Flag className="h-3.5 w-3.5" /> No destino {dataHora(destinoPt.registrado_em)}{destinoPt.local ? ` · ${destinoPt.local}` : ''}</p>
          )}
          {paradas > 0 && <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {paradas} parada(s)</p>}
          {(v.chegada_em || v.km_chegada != null) && (
            <p className="flex items-center gap-1.5"><LogIn className="h-3.5 w-3.5" /> Retornou {v.chegada_em ? dataHora(v.chegada_em) : ''}{v.km_chegada != null ? ` · ${km(v.km_chegada)}` : ''}{percorrido != null ? ` · ${km(percorrido)} rodados` : ''}</p>
          )}
          {v.nad && <p>NAD {v.nad}</p>}
          {v.termo_id && <p className="inline-flex items-center gap-1"><FileSignature className="h-3 w-3" />sob termo</p>}
          {v.status === 'recusada' && v.motivo_recusa && <p className="text-red-700 dark:text-red-400">Motivo: {v.motivo_recusa}</p>}
        </div>
        {conf && (conf.veiculo.length > 0 || conf.condutor.length > 0) && (
          <p className="text-xs rounded-md bg-red-500/10 text-red-700 dark:text-red-400 px-2 py-1 flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            {conf.veiculo.length > 0 ? 'O veículo já tem viagem aprovada nesse horário.' : 'O condutor já está em outra viagem nesse horário.'}
          </p>
        )}
        {faltaKm && (
          <p className="text-xs rounded-md bg-sky-500/10 text-sky-800 dark:text-sky-300 px-2 py-1 flex items-center gap-1.5" data-testid="falta-km">
            <Gauge className="h-3.5 w-3.5 shrink-0" /> Foto do odômetro recebida — confira e digite o km (botão Km).
          </p>
        )}
        {manut && (
          <p className="text-xs rounded-md bg-amber-500/10 text-amber-800 dark:text-amber-400 px-2 py-1 flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> Veículo em manutenção — só sai depois de finalizada.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-1 pt-2 mt-auto border-t">
          {v.status === 'solicitada' && (
            <>
              <Button size="sm" className="h-8 gap-1 bg-emerald-600 hover:bg-emerald-700" disabled={acao.isPending}
                onClick={() => acao.mutate({ id: v.id, patch: { status: 'programada' }, msg: 'Viagem aprovada' })}>
                <Check className="h-3.5 w-3.5" /> Aprovar
              </Button>
              <Button size="sm" variant="outline" className="h-8 gap-1 text-destructive hover:text-destructive" onClick={() => { setRecusar(v); setMotivo(''); }}>
                <X className="h-3.5 w-3.5" /> Recusar
              </Button>
            </>
          )}
          {v.status === 'programada' && (
            <Button size="sm" className="h-8 gap-1" onClick={() => abrirRegistro(v, 'saida')}><LogOut className="h-3.5 w-3.5" /> Registrar saída</Button>
          )}
          {v.status === 'em_andamento' && (
            <>
              <Button size="sm" variant="outline" className="h-8 gap-1" onClick={() => abrirRegistro(v, 'parada')}><MapPin className="h-3.5 w-3.5" /> Parada</Button>
              {!temDestino && (
                <Button size="sm" variant="outline" className="h-8 gap-1" onClick={() => abrirRegistro(v, 'destino')}><Flag className="h-3.5 w-3.5" /> Chegou ao destino</Button>
              )}
              <Button size="sm" className="h-8 gap-1 bg-emerald-600 hover:bg-emerald-700" onClick={() => abrirRegistro(v, 'retorno')}><LogIn className="h-3.5 w-3.5" /> Registrar retorno</Button>
            </>
          )}
          {pts.length > 0 && (
            <Button size="sm" variant="ghost" className="h-8 gap-1" onClick={() => setVerTrajeto(v)}><Route className="h-3.5 w-3.5" /> Trajeto ({pts.length})</Button>
          )}
          {(v.status === 'concluida' || v.status === 'em_andamento') && (
            <Button size="sm" variant="ghost" className="h-8 gap-1" onClick={() => abrirRegistro(v, 'km')}><Gauge className="h-3.5 w-3.5" /> Km</Button>
          )}
          <span className="ml-auto" />
          {(v.status === 'solicitada' || v.status === 'programada') && (
            <>
              <Button variant="ghost" size="icon" className="h-8 w-8" title="Editar" onClick={() => abrirEditar(v)}><Pencil className="h-3.5 w-3.5" /></Button>
              <Button variant="ghost" size="icon" className="h-8 w-8" title="Cancelar viagem" onClick={() => setCancelar(v)}><Ban className="h-3.5 w-3.5" /></Button>
            </>
          )}
          {(v.status === 'solicitada' || v.status === 'recusada' || v.status === 'cancelada') && (
            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" title="Excluir" onClick={() => setExcluir(v)}><Trash2 className="h-3.5 w-3.5" /></Button>
          )}
        </div>
      </div>
    );
  };

  // ── Histórico: busca ──
  const [busca, setBusca] = useState('');
  const historicoFiltrado = historico.filter((v) => !busca ||
    textIncludes(veiculoNome(v), busca) || textIncludes(v.destino, busca) || textIncludes(v.origem, busca) ||
    textIncludes(v.finalidade, busca) || textIncludes(v.condutores?.name, busca) || textIncludes(v.nad, busca));
  const ordemHist = (v: Viagem) => v.chegada_em || v.saida_prevista || v.data_saida || '';

  return (
    <div className="space-y-4">
      <Tabs value={sub} onValueChange={setSub} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList className="grid grid-cols-3 w-full sm:w-auto sm:inline-grid">
            <TabsTrigger value="pedidos" className="gap-1.5">
              <Inbox className="h-4 w-4" /> Pedidos
              {pedidos.length > 0 && <span className="rounded-full bg-sky-600 text-white text-[10px] px-1.5">{pedidos.length}</span>}
            </TabsTrigger>
            <TabsTrigger value="agenda" className="gap-1.5">
              <CalendarDays className="h-4 w-4" /> Agenda
              {agenda.length > 0 && <span className="text-[10px] text-muted-foreground">{agenda.length}</span>}
            </TabsTrigger>
            <TabsTrigger value="historico" className="gap-1.5"><History className="h-4 w-4" /> Histórico</TabsTrigger>
          </TabsList>
          <Button onClick={abrirNovo}><Plus className="h-4 w-4 mr-2" /> Nova viagem</Button>
        </div>

        {isLoading ? <Skeleton className="h-40 w-full" /> : (
          <>
            <TabsContent value="pedidos">
              {pedidos.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground py-12 border rounded-xl border-dashed">Nenhum pedido aguardando aprovação.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {[...pedidos].sort((a, b) => (a.saida_prevista || '').localeCompare(b.saida_prevista || '')).map((v) => <Cartao key={v.id} v={v} />)}
                </div>
              )}
            </TabsContent>

            <TabsContent value="agenda" className="space-y-4">
              {agenda.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground py-12 border rounded-xl border-dashed">Nenhuma viagem aprovada ou em andamento.</p>
              ) : agruparPorDia(agenda).map(([dia, lista]) => (
                <section key={dia} className="space-y-2">
                  <h3 className="text-sm font-semibold capitalize">{diaLongo(dia)}</h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {lista.map((v) => <Cartao key={v.id} v={v} />)}
                  </div>
                </section>
              ))}
            </TabsContent>

            <TabsContent value="historico" className="space-y-3">
              <SearchInput value={busca} onChange={setBusca} placeholder="Buscar por veículo, destino, finalidade, condutor, NAD..." className="max-w-md" />
              {historicoFiltrado.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground py-12 border rounded-xl border-dashed">
                  {historico.length === 0 ? 'Nenhuma viagem encerrada ainda.' : 'Nada encontrado.'}
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {[...historicoFiltrado].sort((a, b) => ordemHist(b).localeCompare(ordemHist(a))).map((v) => <Cartao key={v.id} v={v} />)}
                </div>
              )}
            </TabsContent>
          </>
        )}
      </Tabs>

      {/* Formulário */}
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editando ? 'Editar viagem' : 'Nova viagem'}</DialogTitle>
            {!editando && <DialogDescription>Salve como pedido para aprovar depois, ou agende já aprovada.</DialogDescription>}
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5 rounded-lg border p-3">
              <Label className="inline-flex items-center gap-1.5"><Link2 className="h-3.5 w-3.5" /> Termo de responsabilidade</Label>
              <Select value={f.termo_id} onValueChange={aplicarTermo}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Sem termo</SelectItem>
                  {termos.map((t) => <SelectItem key={t.id} value={t.id}>{termoLabel(t)}</SelectItem>)}
                </SelectContent>
              </Select>
              {termo && <p className="text-[11px] text-muted-foreground">Veículo, condutor e trajeto definidos no termo ficam amarrados a ele.</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Veículo *</Label>
                <Select value={f.machinery_id} disabled={!!termo} onValueChange={(v) => set({ machinery_id: v })}>
                  <SelectTrigger aria-label="Veículo"><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {veiculos.filter((m) => m.is_active || m.id === f.machinery_id).map((m) => (
                      <SelectItem key={m.id} value={m.id}>{m.name}{m.placa ? ` · ${m.placa}` : ''}{emManutencao.has(m.id) ? ' (em manutenção)' : ''}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Condutor</Label>
                <Select value={f.condutor_id} disabled={!!termo} onValueChange={(v) => set({ condutor_id: v })}>
                  <SelectTrigger aria-label="Condutor"><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Não definido</SelectItem>
                    {condutores.filter((c: any) => c.is_active !== false || c.id === f.condutor_id).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="viagem-finalidade">Finalidade *</Label>
              <Input id="viagem-finalidade" value={f.finalidade} onChange={(e) => set({ finalidade: e.target.value })} placeholder="Ex.: reunião na SEAF em Cuiabá" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label htmlFor="viagem-saida-data">Saída prevista *</Label><Input id="viagem-saida-data" type="date" value={f.saidaData} onChange={(e) => set({ saidaData: e.target.value, retornoData: f.retornoData || e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="viagem-saida-hora">Hora</Label><Input id="viagem-saida-hora" type="time" value={f.saidaHora} onChange={(e) => set({ saidaHora: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="viagem-retorno-data">Retorno previsto *</Label><Input id="viagem-retorno-data" type="date" value={f.retornoData} min={f.saidaData || undefined} onChange={(e) => set({ retornoData: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="viagem-retorno-hora">Hora</Label><Input id="viagem-retorno-hora" type="time" value={f.retornoHora} onChange={(e) => set({ retornoHora: e.target.value })} /></div>
            </div>
            {periodoInvalido && <p className="text-xs text-destructive">O retorno previsto deve ser depois da saída.</p>}
            {conflitos.veiculo.length > 0 && (
              <p className="text-xs text-destructive">Este veículo já tem viagem aprovada nesse horário ({conflitos.veiculo.map((v) => `${dataHora(v.saida_prevista)}–${hora(v.retorno_previsto)}`).join(', ')}).</p>
            )}
            {conflitos.condutor.length > 0 && <p className="text-xs text-destructive">Este condutor já está em outra viagem aprovada nesse horário.</p>}
            {f.machinery_id && emManutencao.has(f.machinery_id) && (
              <p className="text-xs text-amber-700 dark:text-amber-400">Veículo em manutenção agora — dá para agendar, mas ele só sai depois de finalizada.</p>
            )}

            <div className="space-y-1.5">
              <Label>Local de saída (Cidade/UF)</Label>
              <CidadeUfInput value={f.origem} disabled={!!termo?.origem} onChange={(v) => set({ origem: v })} />
            </div>
            <div className="space-y-1.5">
              <Label>Destino (Cidade/UF)</Label>
              <CidadeUfInput value={f.destino} disabled={!!termo?.destino} onChange={(v) => set({ destino: v })} />
            </div>
            <div className="space-y-1.5"><Label>NAD</Label><Input value={f.nad} onChange={(e) => set({ nad: e.target.value })} placeholder="Nº da autorização (opcional)" /></div>
            <div className="space-y-1.5"><Label>Observação</Label><Textarea value={f.observacao} onChange={(e) => set({ observacao: e.target.value })} rows={2} /></div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button type="button" variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
            {editando ? (
              <>
                <Button type="button" variant={editando.status === 'solicitada' ? 'outline' : 'default'} disabled={!podeSalvar || save.isPending} onClick={() => enviar('solicitada')}>Salvar</Button>
                {editando.status === 'solicitada' && (
                  <Button type="button" disabled={!podeSalvar || temConflito || save.isPending} onClick={() => enviar('programada')}>Salvar e aprovar</Button>
                )}
              </>
            ) : (
              <>
                <Button type="button" variant="outline" disabled={!podeSalvar || save.isPending} onClick={() => enviar('solicitada')}>Salvar como pedido</Button>
                <Button type="button" disabled={!podeSalvar || temConflito || save.isPending} onClick={() => enviar('programada')}>Agendar (aprovada)</Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pontos do trajeto (saída / parada / destino / retorno) e ajuste de km */}
      <Dialog open={!!registro && !mapaAberto} onOpenChange={(o) => { if (!o) setRegistro(null); }}>
        <DialogContent className="sm:max-w-sm max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{registro ? (registro.tipo === 'km' ? 'Km da viagem' : `Registrar ${ROTULO_PONTO[registro.tipo].toLowerCase()}`) : ''}</DialogTitle>
            {registro && <DialogDescription>{veiculoNome(registro.v)} · {registro.v.destino || 'sem destino'}</DialogDescription>}
          </DialogHeader>
          {registro && (
            <div className="space-y-3">
              {registro.tipo !== 'km' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5"><Label htmlFor="reg-data">Data</Label><Input id="reg-data" type="date" value={regData} onChange={(e) => setRegData(e.target.value)} /></div>
                    <div className="space-y-1.5"><Label htmlFor="reg-hora">Hora</Label><Input id="reg-hora" type="time" value={regHora} onChange={(e) => setRegHora(e.target.value)} /></div>
                  </div>
                  <div className="space-y-1.5 rounded-lg border p-3">
                    <Label>Ponto no mapa *</Label>
                    {regPonto
                      ? <p className="text-xs flex items-center gap-1.5" data-testid="ponto-marcado"><MapPin className="h-3.5 w-3.5 text-emerald-600" />
                          <span className="font-mono">{regPonto.lat.toFixed(5)}, {regPonto.lng.toFixed(5)}</span>
                          <span className="text-muted-foreground">({regFonte === 'gps' ? 'GPS' : 'marcado no mapa'})</span></p>
                      : <p className="text-xs text-muted-foreground">Use o GPS deste aparelho (se estiver no local) ou marque no mapa.</p>}
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" size="sm" variant="outline" className="gap-1" disabled={gpsLoading} onClick={usarGps}>
                        <Crosshair className="h-3.5 w-3.5" /> {gpsLoading ? 'Obtendo...' : 'Usar GPS'}
                      </Button>
                      <Button type="button" size="sm" variant="outline" className="gap-1" onClick={() => setMapaAberto(true)}>
                        <MapPin className="h-3.5 w-3.5" /> Marcar no mapa
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-local">Local</Label>
                    <Input id="reg-local" value={regLocal} onChange={(e) => setRegLocal(e.target.value)}
                      placeholder={registro.tipo === 'parada' ? 'Ex.: posto de combustível, almoço' : registro.tipo === 'destino' ? 'Ex.: SEAF Cuiabá' : 'Ex.: garagem da secretaria'} />
                  </div>
                </>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="reg-km">{registro.tipo === 'retorno' ? 'Km no retorno' : registro.tipo === 'km' || registro.tipo === 'saida' ? 'Km na saída' : 'Km no painel'}</Label>
                <Input id="reg-km" value={regKm} onChange={(e) => setRegKm(e.target.value)} placeholder="Opcional — pode ser lançado depois" inputMode="decimal" />
              </div>
              {registro.tipo === 'km' && fotosKm.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  {fotosKm.map((p) => <FotoViagem key={p.id} path={p.foto_path!} rotulo={`${ROTULO_PONTO[p.tipo]} · ${dataHora(p.registrado_em)}`} />)}
                </div>
              )}
              {registro.tipo === 'km' && (
                <div className="space-y-1.5">
                  <Label htmlFor="reg-km2">Km no retorno</Label>
                  <Input id="reg-km2" value={regKm2} onChange={(e) => setRegKm2(e.target.value)} placeholder="Opcional" inputMode="decimal" />
                </div>
              )}
              {registro.tipo !== 'saida' && registro.tipo !== 'km' && kmRef != null && <p className="text-xs text-muted-foreground">Último km registrado: {km(kmRef)}.</p>}
              {regKmInvalido && <p className="text-xs text-destructive">Use só números (ex.: 15.230).</p>}
              {regKmMenor && <p className="text-xs text-destructive">O km não pode ser menor que o já registrado antes.</p>}
              {regHoraAntes && <p className="text-xs text-destructive">A hora não pode ser antes da saída ({dataHora(registro.v.saida_em)}).</p>}
              {avisoSaida && <p className="text-xs text-amber-700 dark:text-amber-400">{avisoSaida}</p>}
              {saidaBloqueada && <p className="text-xs text-destructive">Veículo em manutenção. Finalize a manutenção antes de registrar a saída.</p>}
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRegistro(null)}>Cancelar</Button>
            <Button onClick={confirmarRegistro}
              disabled={acao.isPending || registrarPonto.isPending || regKmInvalido || regKmMenor || !!regHoraAntes || saidaBloqueada
                || (registro?.tipo !== 'km' && (!regHoraIso || !regPonto))}>
              {registro?.tipo === 'km' ? 'Salvar km' : `Confirmar ${registro ? ROTULO_PONTO[registro.tipo].toLowerCase() : ''}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <EscolherNoMapaDialog open={mapaAberto} onOpenChange={setMapaAberto} inicial={regPonto}
        centroSugerido={registro ? ultimoPonto(registro.v.id) : null}
        onConfirm={(p) => { setRegPonto(p); setRegFonte('mapa'); }} />

      {/* Trajeto */}
      <Dialog open={!!verTrajeto} onOpenChange={(o) => { if (!o) setVerTrajeto(null); }}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Trajeto</DialogTitle>
            {verTrajeto && <DialogDescription>{veiculoNome(verTrajeto)} · {verTrajeto.origem || '—'} → {verTrajeto.destino || '—'}</DialogDescription>}
          </DialogHeader>
          {verTrajeto && (
            <div className="space-y-3">
              <TrajetoMapa pontos={pontosDe(verTrajeto.id)} />
              <ol className="space-y-1.5">
                {pontosDe(verTrajeto.id).map((p, i) => (
                  <li key={p.id} className="flex items-start gap-2 text-sm border rounded-lg px-3 py-2">
                    <span className="shrink-0 mt-0.5 h-5 w-5 rounded-full text-white text-[11px] font-semibold flex items-center justify-center" style={{ background: COR_PONTO[p.tipo] }}>{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{ROTULO_PONTO[p.tipo]}{p.local ? ` · ${p.local}` : ''}</p>
                      <p className="text-xs text-muted-foreground">
                        {dataHora(p.registrado_em)}{p.km != null ? ` · ${km(p.km)}` : ''} · {p.fonte === 'gps' ? 'GPS' : 'marcado no mapa'}{p.pelo_condutor ? ' · pelo celular do condutor' : ''}
                        {' · '}<a className="underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${p.latitude},${p.longitude}`}>abrir no mapa</a>
                      </p>
                      {p.foto_path && <FotoViagem path={p.foto_path} className="mt-1.5 h-24 w-auto max-w-full object-contain rounded-md border bg-muted" />}
                    </div>
                    {verTrajeto.status === 'em_andamento' && (p.tipo === 'parada' || p.tipo === 'destino') && (
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" title="Remover ponto"
                        onClick={() => apagarPonto.mutate(p.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Recusar */}
      <Dialog open={!!recusar} onOpenChange={(o) => { if (!o) setRecusar(null); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Recusar pedido</DialogTitle></DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="motivo-recusa">Motivo *</Label>
            <Textarea id="motivo-recusa" value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} placeholder="Ex.: veículo reservado para outra demanda" />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRecusar(null)}>Voltar</Button>
            <Button variant="destructive" disabled={!motivo.trim() || acao.isPending}
              onClick={() => recusar && acao.mutate({ id: recusar.id, patch: { status: 'recusada', motivo_recusa: motivo.trim() }, msg: 'Pedido recusado' }, { onSuccess: () => setRecusar(null) })}>
              Recusar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={!!cancelar} onOpenChange={(o) => { if (!o) setCancelar(null); }}
        title="Cancelar viagem" description="A viagem fica no histórico como cancelada e o horário é liberado na agenda."
        onConfirm={() => { if (cancelar) acao.mutate({ id: cancelar.id, patch: { status: 'cancelada' }, msg: 'Viagem cancelada' }); setCancelar(null); }}
        confirmLabel="Cancelar viagem" variant="destructive" />
      <ConfirmDialog open={!!excluir} onOpenChange={(o) => { if (!o) setExcluir(null); }}
        title="Excluir viagem" description={excluir ? `Excluir a viagem ${excluir.origem || '?'} → ${excluir.destino || '?'}? Esta ação não pode ser desfeita.` : ''}
        onConfirm={() => { if (excluir) del.mutate(excluir.id); setExcluir(null); }} confirmLabel="Excluir" variant="destructive" />
    </div>
  );
}
