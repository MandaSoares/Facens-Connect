import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import EventStartNotifier from "@/components/EventStartNotifier";
import Index from "./pages/Index.tsx";
import Auth from "./pages/Auth.tsx";
import CalendarPage from "./pages/CalendarPage.tsx";
import MapaPage from "./pages/MapaPage.tsx";
import NotificacoesPage from "./pages/NotificacoesPage.tsx";
import Admin from "./pages/Admin.tsx";
import MeuPerfil from "./pages/MeuPerfil.tsx";
import NotFound from "./pages/NotFound.tsx";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <EventStartNotifier />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/calendario" element={<CalendarPage />} />
            <Route path="/mapa" element={<MapaPage />} />
            <Route path="/notificacoes" element={<NotificacoesPage />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/meu-perfil" element={<MeuPerfil />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
