// App entry point
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { lazy, Suspense } from "react";

import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import ServicesPage from "./pages/ServicesPage";
import ProducersPage from "./pages/ProducersPage";
import OperatorsPage from "./pages/OperatorsPage";
import DemandTypesPage from "./pages/DemandTypesPage";
import SettlementsPage from "./pages/SettlementsPage";
import FrotaPage from "./pages/FrotaPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import CalendarPage from "./pages/CalendarPage";
import DeliveriesPage from "./pages/DeliveriesPage";
import ImportServicesPage from "./pages/ImportServicesPage";
import SettingsPage from "./pages/SettingsPage";
import OperatorPage from "./pages/OperatorPage";
import FieldServicesPage from "./pages/FieldServicesPage";
import DAMPage from "./pages/DAMPage";
import PatrimonyPage from "./pages/PatrimonyPage";
import SEFAZPage from "./pages/SEFAZPage";
import AuditPage from "./pages/AuditPage";
import NotFound from "./pages/NotFound";

// Conecta Confresa (Vitrine da Agricultura Familiar): módulo independente,
// carregado só quando a página é aberta (não pesa no restante do sistema).
const TransparenciaPage = lazy(() => import("./pages/TransparenciaPage"));
// EcoAção: demonstração pública de denúncia ambiental (dados só no aparelho)
const EcoAcaoPage = lazy(() => import("./pages/EcoAcaoPage"));
const VitrinePage = lazy(() => import("./modules/vitrine/VitrinePage"));
import { OFICIOS_HABILITADO, CONECTA_CONFRESA_HABILITADO } from "@/lib/funcionalidades";
const OficiosPage = lazy(() => import("./pages/OficiosPage"));
const OficioEditorPage = lazy(() => import("./pages/OficioEditorPage"));
const AssociacoesPage = lazy(() => import("./pages/AssociacoesPage"));
const MinhasViagensPage = lazy(() => import("./pages/MinhasViagensPage"));
const AssociacaoPage = lazy(() => import("./pages/AssociacaoPage"));

const queryClient = new QueryClient();

const Loading = () => <div className="min-h-screen flex items-center justify-center">Carregando...</div>;

// Página inicial por perfil: equipe interna → Dashboard; Assistente de Campo →
// Atendimentos; operador → Meus Atendimentos.
// Motorista (só dirige) → Minhas viagens.
function homeFor(isAdmin: boolean, isAssistente: boolean, isMotorista = false) {
  if (isMotorista) return '/minhas-viagens';
  if (!isAdmin) return '/operator';
  return isAssistente ? '/field-services' : '/dashboard';
}

// Só decide o destino DEPOIS de carregar o papel do usuário — antes, com o papel
// ainda nulo, a equipe interna caía em /operator.
function HomeRedirect() {
  const { isAuthenticated, isLoading, hasRole, isAssistente } = useAuth();
  if (isLoading) return <Loading />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={homeFor(hasRole('admin'), isAssistente, hasRole('motorista'))} replace />;
}

function ProtectedRoute({ children, adminOnly = false, fullAdminOnly = false, assistenteOk = false, operatorOnly = false, motoristaOk = false }: { children: React.ReactNode; adminOnly?: boolean; fullAdminOnly?: boolean; assistenteOk?: boolean; operatorOnly?: boolean; motoristaOk?: boolean }) {
  const { isAuthenticated, isLoading, hasRole, isFullAdmin, isAssistente } = useAuth();

  if (isLoading) return <Loading />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  // Motorista: só Minhas viagens (e o próprio perfil).
  if (hasRole('motorista') && !motoristaOk) return <Navigate to="/minhas-viagens" replace />;
  // Área do operador: equipe interna é levada à sua página inicial.
  if (operatorOnly && hasRole('admin')) return <Navigate to={homeFor(true, isAssistente)} replace />;
  if ((adminOnly || fullAdminOnly) && !hasRole('admin')) return <Navigate to="/operator" replace />;
  // Assistente de Campo: só acessa as áreas liberadas (Maquinários e Atendimentos por operador).
  if (isAssistente && !assistenteOk) return <Navigate to="/field-services" replace />;
  // DAM e afins: só admin pleno (Secretário/Diretor/Supervisor), não Coordenador.
  if (fullAdminOnly && !isFullAdmin) return <Navigate to="/dashboard" replace />;

  return <>{children}</>;
}

function AppRoutes() {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      {/* Não autenticado: LoginPage permanece montada mesmo durante a tentativa de login. */}
      <Route path="/login" element={isAuthenticated ? <HomeRedirect /> : <LoginPage />} />
      <Route path="/" element={<HomeRedirect />} />
      {/* Público (sem login): só números agregados */}
      <Route path="/transparencia" element={<Suspense fallback={<Loading />}><TransparenciaPage /></Suspense>} />
      <Route path="/ecoacao" element={<Suspense fallback={<Loading />}><EcoAcaoPage /></Suspense>} />

      {/* Admin Routes */}
      <Route path="/dashboard" element={<ProtectedRoute adminOnly><DashboardPage /></ProtectedRoute>} />
      <Route path="/services" element={<ProtectedRoute adminOnly><ServicesPage /></ProtectedRoute>} />
      <Route path="/producers" element={<ProtectedRoute adminOnly><ProducersPage /></ProtectedRoute>} />
      <Route path="/operators" element={<ProtectedRoute adminOnly><OperatorsPage /></ProtectedRoute>} />
      <Route path="/demand-types" element={<ProtectedRoute adminOnly><DemandTypesPage /></ProtectedRoute>} />
      <Route path="/settlements" element={<ProtectedRoute adminOnly><SettlementsPage /></ProtectedRoute>} />
      <Route path="/frota" element={<ProtectedRoute adminOnly assistenteOk><FrotaPage /></ProtectedRoute>} />
      {/* Endereços antigos da frota (Frotas, Trânsito, Manutenções) → Frota unificada */}
      <Route path="/machinery" element={<Navigate to="/frota" replace />} />
      <Route path="/transito" element={<Navigate to="/frota?aba=multas" replace />} />
      {/* Conecta Confresa: guardado para lançar depois (lib/funcionalidades.ts). */}
      {CONECTA_CONFRESA_HABILITADO && <Route path="/conecta-confresa" element={<ProtectedRoute adminOnly><Suspense fallback={<Loading />}><VitrinePage /></Suspense></ProtectedRoute>} />}
      {/* Endereço antigo (Fase 1) → novo nome */}
      {CONECTA_CONFRESA_HABILITADO && <Route path="/agricultura-familiar" element={<Navigate to="/conecta-confresa" replace />} />}
      <Route path="/field-services" element={<ProtectedRoute adminOnly assistenteOk><FieldServicesPage /></ProtectedRoute>} />
      <Route path="/maintenance" element={<Navigate to="/frota?aba=manutencoes" replace />} />
      <Route path="/analytics" element={<ProtectedRoute adminOnly><AnalyticsPage /></ProtectedRoute>} />
      <Route path="/calendar" element={<ProtectedRoute adminOnly><CalendarPage /></ProtectedRoute>} />
      <Route path="/deliveries" element={<ProtectedRoute adminOnly><DeliveriesPage /></ProtectedRoute>} />
      <Route path="/import" element={<ProtectedRoute adminOnly><ImportServicesPage /></ProtectedRoute>} />
      <Route path="/dam" element={<ProtectedRoute fullAdminOnly><DAMPage /></ProtectedRoute>} />
      {/* Ofícios: guardado para lançar depois (lib/funcionalidades.ts). */}
      {OFICIOS_HABILITADO && <Route path="/oficios" element={<ProtectedRoute adminOnly><Suspense fallback={<Loading />}><OficiosPage /></Suspense></ProtectedRoute>} />}
      {OFICIOS_HABILITADO && <Route path="/oficios/editor/:tipo/:id" element={<ProtectedRoute adminOnly><Suspense fallback={<Loading />}><OficioEditorPage /></Suspense></ProtectedRoute>} />}
      <Route path="/associacoes" element={<ProtectedRoute adminOnly><Suspense fallback={<Loading />}><AssociacoesPage /></Suspense></ProtectedRoute>} />
      <Route path="/associacoes/:id" element={<ProtectedRoute adminOnly><Suspense fallback={<Loading />}><AssociacaoPage /></Suspense></ProtectedRoute>} />
      <Route path="/patrimony" element={<ProtectedRoute adminOnly><PatrimonyPage /></ProtectedRoute>} />
      <Route path="/sefaz" element={<ProtectedRoute adminOnly><SEFAZPage /></ProtectedRoute>} />
      <Route path="/audit" element={<ProtectedRoute adminOnly><AuditPage /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute assistenteOk motoristaOk><SettingsPage /></ProtectedRoute>} />
      {/* Minhas viagens: qualquer pessoa ligada a um condutor (motorista, operador ou equipe interna) */}
      <Route path="/minhas-viagens" element={<ProtectedRoute assistenteOk motoristaOk><Suspense fallback={<Loading />}><MinhasViagensPage /></Suspense></ProtectedRoute>} />

      {/* Operator Route */}
      <Route path="/operator" element={<ProtectedRoute operatorOnly><OperatorPage /></ProtectedRoute>} />

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <BrowserRouter>
        <AuthProvider>
          <Toaster />
          <Sonner />
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
