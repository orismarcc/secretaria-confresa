import { Car, Wrench, User, Droplet, Link2, Gauge } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { statusVencimento, vencClasses } from '@/lib/vencimento';
import { vinculoBadgeClass, vinculoLabel } from '@/lib/vinculo';
import { DOCS_CARTAO } from '@/lib/frotaFicha';
import { formatarLeitura, situacaoInfo, type Estimativa, type LeituraAtual, type Situacao } from '@/lib/frotaSituacao';

export interface ItemFrota {
  id: string;
  name: string;
  kind: string | null;
  is_active: boolean;
  patrimony_number: string | null;
  patrimony_id?: string | null;
  vinculo?: string | null;
  placa?: string | null;
  marca?: string | null;
  modelo?: string | null;
  ano_fabricacao?: number | null;
  ano_modelo?: number | null;
}

/** Linha "placa · marca modelo · ano" (mesmo texto da lista). */
export function subtituloItem(m: ItemFrota): string {
  return [m.placa, [m.marca, m.modelo].filter(Boolean).join(' '), m.ano_modelo || m.ano_fabricacao]
    .filter(Boolean)
    .join(' · ');
}

/** Foto do item (vinda do Patrimônio) ou um ícone no lugar. */
export function FotoItem({ m, foto, className, transitionName }: {
  m: ItemFrota; foto?: string | null; className?: string; transitionName?: string;
}) {
  const Icon = m.kind === 'veiculo' ? Car : Wrench;
  return (
    <div
      className={cn('relative overflow-hidden bg-gradient-to-br from-muted to-muted/40 flex items-center justify-center', className)}
      style={transitionName ? ({ viewTransitionName: transitionName } as React.CSSProperties) : undefined}
    >
      {foto
        ? <img src={foto} alt={m.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        : <Icon className="h-10 w-10 text-muted-foreground/50" />}
    </div>
  );
}

interface Props {
  m: ItemFrota;
  foto?: string | null;
  docs?: Record<string, string>;
  pendencias: number;
  operadores?: string[];
  litros?: number;
  /** Situação automática (etapa 2). Sem ela, mostra Ativo/Inativo. */
  situacao?: Situacao;
  leitura?: LeituraAtual | null;
  /** Horímetro estimado (≈): leitura real + horas dos atendimentos. */
  estimativa?: Estimativa | null;
  transitionName?: string;
  onOpen: () => void;
}

export function VeiculoCard({ m, foto, docs, pendencias, operadores = [], litros = 0, situacao, leitura, estimativa, transitionName, onOpen }: Props) {
  const sub = subtituloItem(m);
  const sit = situacao ? situacaoInfo(situacao) : null;
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'group text-left rounded-xl border bg-card overflow-hidden shadow-sm transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        !m.is_active && 'opacity-70',
      )}
      aria-label={`Abrir ficha de ${m.name}`}
    >
      <div className="relative">
        <FotoItem m={m} foto={foto} className="h-36 w-full" transitionName={transitionName} />
        <div className="absolute top-2 left-2 flex gap-1">
          {sit ? (
            <Badge variant="outline" className={cn('bg-background/90 text-[11px]', sit.classe)}>{sit.label}</Badge>
          ) : (
            <Badge variant="outline" className={cn('bg-background/90 text-[11px]', m.is_active ? 'text-emerald-700 border-emerald-500/40' : 'text-muted-foreground')}>
              {m.is_active ? 'Ativo' : 'Inativo'}
            </Badge>
          )}
          {m.vinculo && m.vinculo !== 'proprio' && (
            <Badge variant="outline" className={cn('bg-background/90 text-[11px]', vinculoBadgeClass(m.vinculo))}>{vinculoLabel(m.vinculo)}</Badge>
          )}
        </div>
        {pendencias > 0 && (
          <span className="absolute top-2 right-2 rounded-full bg-red-600 text-white text-[11px] font-semibold px-2 py-0.5 shadow">
            ⚠ {pendencias}
          </span>
        )}
      </div>
      <div className="p-3 space-y-2">
        <div>
          <p className="font-semibold leading-tight truncate">{m.name}</p>
          <p className="text-[11px] text-muted-foreground truncate min-h-[1rem]">{sub}</p>
        </div>
        <div className="flex flex-wrap gap-1">
          {DOCS_CARTAO.map((d) => {
            const v = docs?.[d.value];
            if (!v) {
              return (
                <span key={d.value} className="text-[10px] rounded-full px-2 py-0.5 border border-dashed text-muted-foreground">
                  {d.label}: —
                </span>
              );
            }
            const st = statusVencimento(v).status;
            return (
              <span key={d.value} className={cn('text-[10px] font-medium rounded-full px-2 py-0.5', vencClasses(st))}>
                {d.label}{st === 'vencido' ? ' vencido' : st === 'proximo' ? ' a vencer' : ' em dia'}
              </span>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1 truncate">
            <User className="h-3 w-3 shrink-0" />
            <span className="truncate">{operadores.length ? operadores.join(', ') : 'Sem operador'}</span>
          </span>
          <span className="inline-flex items-center gap-2 shrink-0">
            {m.patrimony_id && <Link2 className="h-3 w-3 text-primary" aria-label="Ligado ao Patrimônio" />}
            {leitura && (
              <span className="inline-flex items-center gap-0.5 text-foreground/80"
                title={estimativa ? 'Horímetro estimado (última leitura + horas dos atendimentos)' : m.kind === 'veiculo' ? 'Hodômetro' : 'Horímetro'}>
                <Gauge className="h-3 w-3" />{estimativa ? `≈ ${formatarLeitura({ valor: estimativa.valor, unidade: 'h' })}` : formatarLeitura(leitura)}
              </span>
            )}
            {litros > 0 && (
              <span className="inline-flex items-center gap-0.5 text-blue-600">
                <Droplet className="h-3 w-3" />{litros.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} L
              </span>
            )}
          </span>
        </div>
      </div>
    </button>
  );
}
