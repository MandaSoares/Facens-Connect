import { Bell, CalendarDays, House, Map, User } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "@/contexts/AuthContext";

const items = [
  { path: "/", label: "Início", icon: House },
  { path: "/calendario", label: "Agenda", icon: CalendarDays },
  { path: "/mapa", label: "Mapa", icon: Map },
  { path: "/notificacoes", label: "Alertas", icon: Bell },
];

const MobileBottomNav = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const profileItem = user
    ? { path: "/meu-perfil", label: "Perfil", icon: User }
    : { path: "/auth", label: "Entrar", icon: User };

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-2 pb-2 backdrop-blur md:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5 gap-1 py-2">
        {[...items, profileItem].map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;

          return (
            <button
              key={item.path}
              type="button"
              onClick={() => navigate(item.path)}
              aria-label={item.label}
              className={`flex flex-col items-center justify-center rounded-xl px-2 py-2 text-[11px] transition-colors ${
                isActive ? "bg-primary/10 text-primary" : "text-muted-foreground"
              }`}
            >
              <Icon className="mb-1 h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileBottomNav;
