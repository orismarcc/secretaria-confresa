// Aba "Motoristas" em Colaboradores: login de quem só dirige (vê apenas
// Minhas viagens). A senha inicial é definida por quem cadastra, como nos
// operadores; o motorista pode trocá-la depois no próprio perfil.
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Plus, Car } from 'lucide-react';
import { useMotoristas, useCriarMotorista, useAtivarMotorista } from '@/hooks/useMotoristas';

export function MotoristasTab() {
  const { data: motoristas = [], isLoading, isError, refetch } = useMotoristas();
  const criar = useCriarMotorista();
  const ativar = useAtivarMotorista();
  const [aberto, setAberto] = useState(false);
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const valido = f.name.trim().length >= 2 && /\S+@\S+\.\S+/.test(f.email) && f.password.length >= 6;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground max-w-xl">
          Quem só dirige. Entra no celular e vê apenas <strong>Minhas viagens</strong>, para registrar saída, paradas,
          chegada e retorno das viagens aprovadas em que é o condutor.
        </p>
        <Button onClick={() => { setF({ name: '', email: '', password: '' }); setAberto(true); }}><Plus className="h-4 w-4 mr-2" /> Novo motorista</Button>
      </div>
      {isLoading ? <Skeleton className="h-24 w-full" /> : isError ? (
        <div className="text-center py-8 space-y-2">
          <p className="text-sm text-destructive">Não foi possível carregar os motoristas.</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>Recarregar</Button>
        </div>
      ) : motoristas.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground py-10 border rounded-xl border-dashed">Nenhum motorista cadastrado.</p>
      ) : (
        <div className="divide-y rounded-xl border">
          {motoristas.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Car className="h-4 w-4 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{m.name}</p>
                <p className="text-xs text-muted-foreground">{m.email}{m.condutor ? '' : ' · sem condutor ligado'}</p>
              </div>
              <Badge variant="outline" className={m.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-muted text-muted-foreground'}>
                {m.is_active ? 'Ativo' : 'Inativo'}
              </Badge>
              <Button size="sm" variant="outline" disabled={ativar.isPending}
                onClick={() => ativar.mutate({ userId: m.id, is_active: !m.is_active })}>
                {m.is_active ? 'Desativar' : 'Ativar'}
              </Button>
            </div>
          ))}
        </div>
      )}

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Novo motorista</DialogTitle>
            <DialogDescription>Cria o login e já o cadastra como condutor. A CNH pode ser completada em Frota → Condutores.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5"><Label htmlFor="mot-nome">Nome completo</Label>
              <Input id="mot-nome" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="mot-email">E-mail (login)</Label>
              <Input id="mot-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="mot-senha">Senha inicial</Label>
              <Input id="mot-senha" type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
              <p className="text-[11px] text-muted-foreground">Mínimo de 6 caracteres. Entregue ao motorista; ele pode trocar no perfil.</p></div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
            <Button disabled={!valido || criar.isPending}
              onClick={() => criar.mutate({ name: f.name.trim(), email: f.email.trim(), password: f.password }, { onSuccess: () => setAberto(false) })}>
              {criar.isPending ? 'Criando…' : 'Criar motorista'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
