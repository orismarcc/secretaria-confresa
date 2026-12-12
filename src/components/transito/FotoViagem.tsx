// Foto do odômetro enviada pelo condutor (bucket privado viagem-fotos).
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { ImageOff } from 'lucide-react';

export function FotoViagem({ path, rotulo, className }: { path: string; rotulo?: string; className?: string }) {
  const { data: url, isLoading } = useQuery({
    queryKey: ['viagem_foto', path],
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from('viagem-fotos').createSignedUrl(path, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
  if (isLoading) return <div className={className ?? 'h-28 w-full rounded-lg bg-muted animate-pulse'} />;
  if (!url) return <div className={(className ?? 'h-28 w-full') + ' rounded-lg bg-muted flex items-center justify-center text-xs text-muted-foreground gap-1'}><ImageOff className="h-4 w-4" /> foto indisponível</div>;
  return (
    <a href={url} target="_blank" rel="noreferrer" title="Abrir a foto" className="block">
      <img src={url} alt={rotulo || 'Foto do odômetro'} className={className ?? 'h-28 w-full object-contain rounded-lg border bg-muted'} data-testid="foto-viagem" />
      {rotulo && <span className="text-[11px] text-muted-foreground">{rotulo}</span>}
    </a>
  );
}
