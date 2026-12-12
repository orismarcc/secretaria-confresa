// Km do odômetro na logística — digitado pelo ESCRITÓRIO depois de finalizado,
// olhando as fotos de partida e de finalização (o operador só tira a foto;
// o aplicativo dele não muda).
//
// Grava só service_photos.odometer_km da própria foto (alteração fica na
// auditoria). Esse número alimenta o hodômetro automático da Frota.
import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useServicePhotos } from '@/hooks/useServicePhotos';
import { useToast } from '@/hooks/use-toast';
import { friendlyDbError } from '@/lib/dbErrors';
import { numeroOuNulo } from '@/lib/frotaTecnico';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Gauge, Loader2 } from 'lucide-react';

interface Foto {
  id: string;
  storage_path: string;
  event_type?: string | null;
  odometer_km?: number | null;
  captured_at?: string | null;
  url?: string;
}

const kmTxt = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
const paraCampo = (v?: number | null) => (v == null ? '' : kmTxt(Number(v)));

/** Validação pura (exportada para teste). */
export function validarKm(inicio: string, fim: string): { erro: string | null; aviso: string | null; distancia: number | null } {
  const tI = inicio.trim(), tF = fim.trim();
  const i = numeroOuNulo(tI), f = numeroOuNulo(tF);
  if ((tI && i == null) || (tF && f == null)) return { erro: 'Use só números (ex.: 125.430).', aviso: null, distancia: null };
  if (i != null && f != null) {
    if (f < i) return { erro: 'O km final não pode ser menor que o km da partida.', aviso: null, distancia: null };
    const d = f - i;
    return { erro: null, aviso: d > 1500 ? `Distância de ${kmTxt(d)} km — confira se digitou certo.` : null, distancia: d };
  }
  return { erro: null, aviso: null, distancia: null };
}

export function KmOdometroAtendimento({ serviceId }: { serviceId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: fotos = [], isLoading } = useServicePhotos(serviceId);

  // A foto mais antiga de cada etapa é a do operador (as do escritório vêm depois).
  const { partida, final } = useMemo(() => {
    const ordem = (f: Foto) => f.captured_at || '';
    const da = (tipo: string) => (fotos as Foto[]).filter((f) => f.event_type === tipo).sort((a, b) => ordem(a).localeCompare(ordem(b)))[0];
    return { partida: da('start'), final: da('finish') };
  }, [fotos]);

  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');
  useEffect(() => { setInicio(paraCampo(partida?.odometer_km)); }, [partida?.id, partida?.odometer_km]);
  useEffect(() => { setFim(paraCampo(final?.odometer_km)); }, [final?.id, final?.odometer_km]);

  const { erro, aviso, distancia } = validarKm(inicio, fim);
  const mudou = (partida && inicio !== paraCampo(partida.odometer_km)) || (final && fim !== paraCampo(final.odometer_km));

  const salvar = useMutation({
    mutationFn: async () => {
      const updates: { id: string; km: number | null }[] = [];
      if (partida && inicio !== paraCampo(partida.odometer_km)) updates.push({ id: partida.id, km: numeroOuNulo(inicio) });
      if (final && fim !== paraCampo(final.odometer_km)) updates.push({ id: final.id, km: numeroOuNulo(fim) });
      for (const u of updates) {
        const { error } = await supabase.from('service_photos').update({ odometer_km: u.km }).eq('id', u.id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      // Atualiza a foto do atendimento e o hodômetro da Frota (mesmo prefixo de chave).
      queryClient.invalidateQueries({ queryKey: ['service_photos'] });
      toast({ title: 'Km do odômetro salvo' });
    },
    onError: (e: Error) => toast({ title: 'Erro ao salvar o km', description: friendlyDbError(e), variant: 'destructive' }),
  });

  if (isLoading || (!partida && !final)) return null;

  const campo = (rotulo: string, foto: Foto | undefined, valor: string, set: (v: string) => void, id: string) => (
    <div className="flex items-center gap-3">
      {foto?.url ? (
        <button type="button" onClick={() => window.open(foto.url, '_blank')} title="Abrir foto em tamanho maior"
          className="h-20 w-14 shrink-0 overflow-hidden rounded-md border bg-muted">
          <img src={foto.url} alt={`Foto do odômetro — ${rotulo}`} className="h-full w-full object-cover" />
        </button>
      ) : <div className="h-20 w-14 shrink-0 rounded-md border border-dashed bg-muted/40" />}
      <div className="flex-1 space-y-1">
        <label htmlFor={id} className="text-xs text-muted-foreground">{rotulo}</label>
        <Input id={id} value={valor} onChange={(e) => set(e.target.value)} disabled={!foto}
          placeholder={foto ? 'km que aparece na foto' : 'sem foto'} inputMode="decimal" className="h-9" />
      </div>
    </div>
  );

  return (
    <div className="rounded-lg border p-3 space-y-3">
      <div className="flex items-center gap-2">
        <Gauge className="h-4 w-4 text-muted-foreground" />
        <p className="text-sm font-medium">Km do odômetro</p>
        <span className="text-[11px] text-muted-foreground">confira na foto e digite — atualiza o hodômetro da Frota</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {campo('Partida (km inicial)', partida, inicio, setInicio, `km-ini-${serviceId}`)}
        {campo('Finalização (km final)', final, fim, setFim, `km-fim-${serviceId}`)}
      </div>
      {erro && <p className="text-xs text-destructive">{erro}</p>}
      {!erro && aviso && <p className="text-xs text-amber-700 dark:text-amber-400">{aviso}</p>}
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{distancia != null ? `Percorridos: ${kmTxt(distancia)} km` : ''}</p>
        <Button size="sm" onClick={() => salvar.mutate()} disabled={!mudou || !!erro || salvar.isPending}>
          {salvar.isPending && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />} Salvar km
        </Button>
      </div>
    </div>
  );
}
