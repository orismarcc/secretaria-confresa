import { useSearchParams } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/PageHeader';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Car, Route, Hammer, AlertTriangle, Users, FileSignature } from 'lucide-react';
import { FleetAlerts } from '@/components/FleetAlerts';
import { CondutoresTab } from '@/components/transito/CondutoresTab';
import { ViagensTab } from '@/components/transito/ViagensTab';
import { MultasTab } from '@/components/transito/MultasTab';
import { TermosTab } from '@/components/transito/TermosTab';
import { useAuth } from '@/contexts/AuthContext';
import MachineryPage from './MachineryPage';
import MaintenancePage from './MaintenancePage';

// Frota unificada: junta o que antes ficava em Frotas, Trânsito e Manutenções.
// Só reorganiza as telas; cada aba é a mesma tela de antes, com as mesmas regras.
const ABAS = [
  { value: 'veiculos', label: 'Veículos e máquinas', icon: Car },
  { value: 'viagens', label: 'Viagens', icon: Route },
  { value: 'manutencoes', label: 'Manutenções', icon: Hammer },
  { value: 'multas', label: 'Multas', icon: AlertTriangle },
  { value: 'condutores', label: 'Condutores', icon: Users },
  { value: 'termos', label: 'Termos', icon: FileSignature },
] as const;
export type AbaFrota = (typeof ABAS)[number]['value'];

export default function FrotaPage() {
  const { isAssistente } = useAuth();
  const [params, setParams] = useSearchParams();
  const pedida = params.get('aba') as AbaFrota | null;
  // Assistente de Campo continua vendo só os veículos/máquinas (e abastecendo).
  const aba: AbaFrota = !isAssistente && pedida && ABAS.some((a) => a.value === pedida) ? pedida : 'veiculos';
  const trocar = (v: string) => setParams(v === 'veiculos' ? {} : { aba: v }, { replace: true });

  return (
    <AppLayout>
      <PageHeader title="Frota" description="Veículos, máquinas, viagens, manutenções, multas, condutores e termos" />

      {/* Alertas de vencimento (documentos da frota, CNH e término de vínculo) */}
      <div className="mb-4">
        <FleetAlerts />
      </div>

      {!isAssistente && (
        <Tabs value={aba} onValueChange={trocar} className="mb-4">
          <TabsList className="flex-wrap h-auto">
            {ABAS.map(({ value, label, icon: Icon }) => (
              <TabsTrigger key={value} value={value} className="gap-2"><Icon className="h-4 w-4" /> {label}</TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}

      {aba === 'veiculos' ? <MachineryPage embedded />
        : aba === 'viagens' ? <ViagensTab />
        : aba === 'manutencoes' ? <MaintenancePage embedded />
        : aba === 'multas' ? <MultasTab />
        : aba === 'condutores' ? <CondutoresTab />
        : <TermosTab />}
    </AppLayout>
  );
}
