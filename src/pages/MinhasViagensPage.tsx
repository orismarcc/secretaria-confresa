// Minhas viagens (celular do condutor) — etapa 3b da Frota.
// O condutor (motorista, operador ou alguém da equipe interna ligado a um
// condutor) registra as etapas das viagens APROVADAS em que ele dirige:
// saída → paradas → chegada ao destino → retorno. Cada etapa leva o ponto do
// GPS; saída e retorno exigem a foto do odômetro (o escritório digita o km).
// Sem sinal: tudo fica guardado no aparelho e é enviado quando o sinal voltar
// (fila própria — não mistura com a fila do app do operador).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Camera, Car, CheckCircle2, Clock, Crosshair, Flag, Loader2, LogIn, LogOut, MapPin, RefreshCw, Trash2, AlertTriangle,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/PageHeader';
import { OnlineIndicator } from '@/components/ConnectionStatus';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { cn } from '@/lib/utils';
import { ROTULO_PONTO } from '@/lib/viagens';
import { lerGpsViagem, reduzirFoto, type LeituraViagem } from '@/lib/gpsViagem';
import {
  atualizarEtapa, caminhoFoto, erroDefinitivo, etapasPendentes, fotoDaEtapa, guardarEtapa, removerEtapa,
  type EtapaPendente, type TipoEtapa,
} from '@/lib/viagemFila';

interface PontoServidor { id: string; tipo: TipoEtapa; registrado_em: string; local: string | null; tem_foto: boolean }
interface MinhaViagem {
  id: string; status: string; saida_prevista: string | null; retorno_previsto: string | null;
  origem: string | null; destino: string | null; finalidade: string | null;
  saida_em: string | null; chegada_em: string | null; veiculo: string; placa: string | null; pontos: PontoServidor[];
}
interface Dados { ligado: boolean; viagens: MinhaViagem[]; salvoEm: string; doAparelho?: boolean }

const CACHE = 'minhas-viagens-cache-v1';
const lerCache = (): Dados | null => { try { const t = localStorage.getItem(CACHE); return t ? JSON.parse(t) : null; } catch { return null; } };
const dh = (iso?: string | null) => (iso ? format(new Date(iso), "dd/MM 'às' HH:mm", { locale: ptBR }) : '—');
const FOTO_OBRIGATORIA: TipoEtapa[] = ['saida', 'retorno'];

export default function MinhasViagensPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const online = useOnlineStatus();

  // ── Viagens (do servidor; sem sinal, a última lista guardada no aparelho) ──
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['minhas_viagens'],
    queryFn: async (): Promise<Dados> => {
      try {
        const [{ data: cid, error: e1 }, { data: vs, error: e2 }] = await Promise.all([
          supabase.rpc('meu_condutor_id'), supabase.rpc('minhas_viagens'),
        ]);
        if (e1) throw e1;
        if (e2) throw e2;
        const d: Dados = { ligado: !!cid, viagens: (vs ?? []) as unknown as MinhaViagem[], salvoEm: new Date().toISOString() };
        try { localStorage.setItem(CACHE, JSON.stringify(d)); } catch { /* sem espaço: segue */ }
        return d;
      } catch (e) {
        const c = lerCache();
        if (c) return { ...c, doAparelho: true };
        throw e;
      }
    },
    retry: 1,
  });

  // ── Etapas guardadas no aparelho ──
  const [pendentes, setPendentes] = useState<EtapaPendente[]>([]);
  const recarregarPendentes = useCallback(async () => setPendentes(await etapasPendentes()), []);
  useEffect(() => { recarregarPendentes(); }, [recarregarPendentes]);

  const enviando = useRef(false);
  const [sincronizando, setSincronizando] = useState(false);
  const sincronizar = useCallback(async () => {
    if (enviando.current || !navigator.onLine) return;
    enviando.current = true; setSincronizando(true);
    let enviou = 0;
    try {
      for (const item of await etapasPendentes()) {
        if (item.erro) continue;
        // 1) foto
        if (item.temFoto && !item.fotoEnviada) {
          const foto = await fotoDaEtapa(item.id);
          if (foto) {
            const { error } = await supabase.storage.from('viagem-fotos')
              .upload(caminhoFoto(item), foto, { contentType: 'image/jpeg', upsert: false });
            const jaExiste = error && /exist|duplicate/i.test(error.message);
            if (error && !jaExiste) {
              if (erroDefinitivo(error as any)) { await atualizarEtapa({ ...item, erro: 'A foto não foi aceita. Fale com o escritório.' }); continue; }
              break;  // sem sinal / falha de rede: tenta depois, mantendo a ordem
            }
          }
          item.fotoEnviada = true;
          await atualizarEtapa(item);
        }
        // 2) etapa
        const { error } = await supabase.rpc('condutor_registrar_ponto', {
          _id: item.id, _viagem_id: item.viagemId, _tipo: item.tipo, _quando: item.quando,
          _latitude: item.latitude, _longitude: item.longitude, _precisao_m: item.precisaoM,
          _foto_path: item.temFoto ? caminhoFoto(item) : null, _local: item.local, _observacao: item.observacao,
        });
        if (error) {
          if (erroDefinitivo(error as any)) {
            await atualizarEtapa({ ...item, erro: (error.message || 'Não aceito').replace(/^.*?ERROR:\s*/i, '') });
            continue;
          }
          await atualizarEtapa({ ...item, tentativas: (item.tentativas || 0) + 1 });
          break;
        }
        await removerEtapa(item.id);
        enviou++;
      }
    } finally {
      enviando.current = false; setSincronizando(false);
      await recarregarPendentes();
      if (enviou > 0) qc.invalidateQueries({ queryKey: ['minhas_viagens'] });
    }
  }, [qc, recarregarPendentes]);

  useEffect(() => { if (online) sincronizar(); }, [online, sincronizar]);
  useEffect(() => { const t = setInterval(() => sincronizar(), 60000); return () => clearInterval(t); }, [sincronizar]);

  // ── Estado de cada viagem = o que o servidor tem + o que está no aparelho ──
  const viagens = useMemo(() => (data?.viagens ?? []).map((v) => {
    const doAparelho = pendentes.filter((p) => p.viagemId === v.id && !p.erro);
    const tipos = new Set<TipoEtapa>([...v.pontos.map((p) => p.tipo), ...doAparelho.map((p) => p.tipo)]);
    return { v, doAparelho, tipos };
  }), [data, pendentes]);
  const comErro = pendentes.filter((p) => p.erro);
  const aguardando = pendentes.filter((p) => !p.erro).length;

  // ── Registro de uma etapa ──
  const [etapa, setEtapa] = useState<{ v: MinhaViagem; tipo: TipoEtapa } | null>(null);
  const [foto, setFoto] = useState<Blob | null>(null);
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [gps, setGps] = useState<LeituraViagem | null>(null);
  const [lendoGps, setLendoGps] = useState(false);
  const [gpsFalhou, setGpsFalhou] = useState(false);
  const [local, setLocal] = useState('');
  const [salvando, setSalvando] = useState(false);
  const inputFoto = useRef<HTMLInputElement>(null);

  const lerGps = useCallback(async () => {
    setLendoGps(true); setGpsFalhou(false); setGps(null);
    const r = await lerGpsViagem();
    setLendoGps(false);
    if (r) setGps(r); else setGpsFalhou(true);
  }, []);

  const abrir = (v: MinhaViagem, tipo: TipoEtapa) => {
    setEtapa({ v, tipo }); setFoto(null); setFotoUrl(null); setLocal(tipo === 'destino' ? (v.destino || '') : '');
    lerGps();
  };
  useEffect(() => () => { if (fotoUrl) URL.revokeObjectURL(fotoUrl); }, [fotoUrl]);

  const escolherFoto = async (f?: File | null) => {
    if (!f) return;
    const reduzida = await reduzirFoto(f);
    setFoto(reduzida);
    setFotoUrl(URL.createObjectURL(reduzida));
  };

  const exigeFoto = !!etapa && FOTO_OBRIGATORIA.includes(etapa.tipo);
  const podeSalvar = !!etapa && !!gps && (!exigeFoto || !!foto) && !salvando;

  const confirmar = async () => {
    if (!etapa || !gps) return;
    setSalvando(true);
    try {
      await guardarEtapa({
        id: crypto.randomUUID(), viagemId: etapa.v.id, tipo: etapa.tipo, quando: new Date().toISOString(),
        latitude: gps.latitude, longitude: gps.longitude, precisaoM: gps.precisaoM != null ? Math.round(gps.precisaoM) : null,
        local: local.trim() || null, observacao: null,
      }, foto);
      await recarregarPendentes();
      toast({
        title: `${ROTULO_PONTO[etapa.tipo]} ${etapa.tipo === 'retorno' ? 'registrado' : 'registrada'}`,
        description: navigator.onLine ? 'Enviando ao escritório…' : 'Sem sinal: fica guardada no celular e vai sozinha quando o sinal voltar.',
      });
      setEtapa(null);
      sincronizar();
    } catch {
      toast({ title: 'Não foi possível guardar no celular', description: 'Tente de novo.', variant: 'destructive' });
    } finally {
      setSalvando(false);
    }
  };

  const descartar = async (id: string) => { await removerEtapa(id); await recarregarPendentes(); };

  return (
    <AppLayout>
      <PageHeader title="Minhas viagens" description="Registre a saída, as paradas, a chegada e o retorno">
        <OnlineIndicator />
      </PageHeader>

      {aguardando > 0 && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/20 px-3 py-2 text-sm text-amber-800 dark:text-amber-300" data-testid="aguardando-envio">
          <RefreshCw className={cn('h-4 w-4 shrink-0', sincronizando && 'animate-spin')} />
          <span>{aguardando} registro{aguardando > 1 ? 's' : ''} aguardando envio{online ? ' — enviando…' : ' — vai quando o sinal voltar.'}</span>
        </div>
      )}
      {comErro.map((p) => (
        <div key={p.id} className="mb-3 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-medium">O registro “{ROTULO_PONTO[p.tipo]}” de {dh(p.quando)} não foi aceito</p>
            <p className="text-xs text-muted-foreground">{p.erro}</p>
          </div>
          <Button size="sm" variant="ghost" className="h-7 gap-1" onClick={() => descartar(p.id)}><Trash2 className="h-3.5 w-3.5" /> Descartar</Button>
        </div>
      ))}
      {data?.doAparelho && (
        <p className="mb-3 text-xs text-muted-foreground">Sem conexão — mostrando a lista guardada em {dh(data.salvoEm)}.</p>
      )}

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : !data ? (
        <div className="text-center py-12 space-y-3">
          <p className="text-sm text-muted-foreground">Não foi possível carregar suas viagens.</p>
          <Button variant="outline" onClick={() => refetch()}><RefreshCw className="h-4 w-4 mr-2" /> Tentar de novo</Button>
        </div>
      ) : !data.ligado ? (
        <p className="text-center text-sm text-muted-foreground py-12 border rounded-xl border-dashed px-4">
          Seu login ainda não está ligado a um condutor. Peça ao escritório para ligar em Frota → Condutores.
        </p>
      ) : viagens.length === 0 ? (
        <div className="text-center py-12 border rounded-xl border-dashed space-y-3">
          <p className="text-sm text-muted-foreground">Nenhuma viagem aprovada para você agora.</p>
          <Button variant="outline" size="sm" disabled={isFetching} onClick={() => refetch()}><RefreshCw className="h-4 w-4 mr-2" /> Atualizar</Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {viagens.map(({ v, doAparelho, tipos }) => {
            const saiu = tipos.has('saida');
            const voltou = tipos.has('retorno');
            const linhas = [
              ...v.pontos.map((p) => ({ id: p.id, tipo: p.tipo, quando: p.registrado_em, local: p.local, foto: p.tem_foto, pendente: false })),
              ...doAparelho.map((p) => ({ id: p.id, tipo: p.tipo, quando: p.quando, local: p.local, foto: p.temFoto, pendente: true })),
            ].sort((a, b) => a.quando.localeCompare(b.quando));
            return (
              <div key={v.id} className={cn('rounded-xl border bg-card p-4 space-y-3 shadow-sm', saiu && !voltou && 'border-amber-300')} data-testid="minha-viagem">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold flex items-center gap-1.5"><Car className="h-4 w-4" /> {v.veiculo}{v.placa ? ` · ${v.placa}` : ''}</p>
                    <p className="text-sm text-muted-foreground">{v.origem || '—'} → {v.destino || '—'}</p>
                  </div>
                  <Badge variant="outline" className={cn('shrink-0',
                    voltou ? 'bg-emerald-100 text-emerald-700' : saiu ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-700')}>
                    {voltou ? 'Concluída' : saiu ? 'Em viagem' : 'Aprovada'}
                  </Badge>
                </div>
                {v.finalidade && <p className="text-sm">{v.finalidade}</p>}
                {v.saida_prevista && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> Previsto: {dh(v.saida_prevista)} → {dh(v.retorno_previsto)}</p>
                )}
                {linhas.length > 0 && (
                  <ol className="space-y-1 text-sm">
                    {linhas.map((l) => (
                      <li key={l.id} className="flex items-center gap-2">
                        {l.pendente ? <Clock className="h-3.5 w-3.5 text-amber-600" /> : <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                        <span className="font-medium">{ROTULO_PONTO[l.tipo]}</span>
                        <span className="text-xs text-muted-foreground">{dh(l.quando)}{l.local ? ` · ${l.local}` : ''}{l.foto ? ' · com foto' : ''}</span>
                        {l.pendente && <span className="text-[10px] text-amber-700">aguardando envio</span>}
                      </li>
                    ))}
                  </ol>
                )}
                {!voltou && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t">
                    {!saiu ? (
                      <Button className="h-11 flex-1 gap-2" onClick={() => abrir(v, 'saida')}><LogOut className="h-4 w-4" /> Registrar saída</Button>
                    ) : (
                      <>
                        <Button variant="outline" className="h-11 gap-2" onClick={() => abrir(v, 'parada')}><MapPin className="h-4 w-4" /> Parada</Button>
                        {!tipos.has('destino') && (
                          <Button variant="outline" className="h-11 gap-2" onClick={() => abrir(v, 'destino')}><Flag className="h-4 w-4" /> Cheguei ao destino</Button>
                        )}
                        <Button className="h-11 flex-1 gap-2 bg-emerald-600 hover:bg-emerald-700" onClick={() => abrir(v, 'retorno')}><LogIn className="h-4 w-4" /> Registrar retorno</Button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={!!etapa} onOpenChange={(o) => { if (!o && !salvando) setEtapa(null); }}>
        <DialogContent className="sm:max-w-sm max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{etapa ? `Registrar ${ROTULO_PONTO[etapa.tipo].toLowerCase()}` : ''}</DialogTitle>
            {etapa && <DialogDescription>{etapa.v.veiculo} · {etapa.v.destino || 'sem destino'}</DialogDescription>}
          </DialogHeader>
          {etapa && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Foto do odômetro {exigeFoto ? '*' : '(opcional)'}</Label>
                <input ref={inputFoto} type="file" accept="image/*" capture="environment" className="hidden" data-testid="foto-odometro"
                  onChange={(e) => { escolherFoto(e.target.files?.[0]); e.target.value = ''; }} />
                {fotoUrl && <img src={fotoUrl} alt="Foto do odômetro" className="w-full max-h-56 object-contain rounded-lg border bg-muted" />}
                <Button type="button" variant={foto ? 'outline' : 'default'} className="w-full h-11 gap-2" onClick={() => inputFoto.current?.click()}>
                  <Camera className="h-4 w-4" /> {foto ? 'Tirar outra foto' : 'Tirar foto do odômetro'}
                </Button>
              </div>
              <div className="rounded-lg border p-3 space-y-1.5">
                <Label>Localização (GPS) *</Label>
                {lendoGps && <p className="text-sm flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Pegando a localização…</p>}
                {gps && (
                  <p className="text-sm flex items-center gap-2" data-testid="gps-ok"><Crosshair className="h-4 w-4 text-emerald-600" />
                    Localização obtida{gps.precisaoM != null ? ` (±${Math.round(gps.precisaoM)} m)` : ''}</p>
                )}
                {gpsFalhou && (
                  <div className="space-y-2">
                    <p className="text-sm text-destructive">Não consegui a localização. Ligue o GPS do celular, vá para céu aberto e tente de novo.</p>
                    <Button type="button" size="sm" variant="outline" className="gap-1" onClick={lerGps}><RefreshCw className="h-3.5 w-3.5" /> Tentar de novo</Button>
                  </div>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="etapa-local">Local (opcional)</Label>
                <Input id="etapa-local" value={local} onChange={(e) => setLocal(e.target.value)}
                  placeholder={etapa.tipo === 'parada' ? 'Ex.: posto, almoço' : etapa.tipo === 'destino' ? 'Ex.: SEAF Cuiabá' : 'Ex.: garagem'} />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" disabled={salvando} onClick={() => setEtapa(null)}>Cancelar</Button>
            <Button className="h-11" disabled={!podeSalvar} onClick={confirmar}>
              {salvando ? 'Guardando…' : `Confirmar ${etapa ? ROTULO_PONTO[etapa.tipo].toLowerCase() : ''}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
