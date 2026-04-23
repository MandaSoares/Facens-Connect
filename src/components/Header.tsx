import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Search, Menu, X, Calendar, LogOut, User, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import MobileBottomNav from "@/components/MobileBottomNav";
import { useAuth } from "@/contexts/AuthContext";
import { useAdmin } from "@/hooks/useAdmin";

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

const Header = ({ searchQuery, onSearchChange }: HeaderProps) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { user, signOut } = useAuth();
  const { isAdmin } = useAdmin();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const NavButton = ({ path, label }: { path: string; label: string }) => (
    <Button
      variant="ghost"
      size="sm"
      className={`text-muted-foreground hover:text-foreground ${location.pathname === path ? "text-foreground font-semibold" : ""}`}
      onClick={() => { navigate(path); setMobileMenuOpen(false); }}
    >
      {label}
    </Button>
  );

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-border bg-card/80 backdrop-blur-xl">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <button onClick={() => navigate("/")} className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary">
            <Calendar className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="text-left">
            <h1 className="font-display text-lg font-bold leading-tight tracking-tight text-foreground">FACENS Connect</h1>
            <p className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">Eventos do campus</p>
          </div>
        </button>

        <div className="hidden md:flex md:flex-1 md:max-w-md md:mx-8">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar eventos..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-10 bg-muted/50 border-none focus-visible:ring-primary/30"
            />
          </div>
        </div>

        <nav className="hidden md:flex items-center gap-2">
          <NavButton path="/" label="Eventos" />
          <NavButton path="/calendario" label="Calendário" />
          <NavButton path="/mapa" label="Mapa" />
          <NavButton path="/notificacoes" label="Notificações" />
          {isAdmin && (
            <Button
              variant="ghost"
              size="sm"
              className={`text-muted-foreground hover:text-foreground ${location.pathname === "/admin" ? "text-foreground font-semibold" : ""}`}
              onClick={() => navigate("/admin")}
            >
              <Shield className="h-4 w-4 mr-1" /> Admin
            </Button>
          )}
          {user ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                className={`text-muted-foreground hover:text-foreground ${location.pathname === "/meu-perfil" ? "text-foreground font-semibold" : ""}`}
                onClick={() => navigate("/meu-perfil")}
              >
                <User className="h-4 w-4 mr-1" /> Meu Perfil
              </Button>
              <Button variant="ghost" size="icon" onClick={handleSignOut} title="Sair">
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <Button size="sm" className="rounded-full" onClick={() => navigate("/auth")}>
              Entrar
            </Button>
          )}
        </nav>

        <div className="flex md:hidden items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => { setSearchOpen(!searchOpen); setMobileMenuOpen(false); }}>
            <Search className="h-5 w-5" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => { setMobileMenuOpen(!mobileMenuOpen); setSearchOpen(false); }}>
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {searchOpen && (
        <div className="border-t border-border p-3 md:hidden animate-fade-in">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar eventos..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-10 bg-muted/50 border-none"
              autoFocus
            />
          </div>
        </div>
      )}

        {mobileMenuOpen && (
          <div className="border-t border-border p-4 md:hidden animate-fade-in">
            <nav className="flex flex-col gap-2">
              <NavButton path="/" label="Eventos" />
              <NavButton path="/calendario" label="Calendário" />
              <NavButton path="/mapa" label="🗺️ Mapa" />
              <NavButton path="/notificacoes" label="🔔 Notificações" />
              {isAdmin && <NavButton path="/admin" label="⚙️ Admin" />}
              {user ? (
                <>
                  <NavButton path="/meu-perfil" label="👤 Meu Perfil" />
                  <Button variant="ghost" className="justify-start text-destructive" onClick={handleSignOut}>
                    <LogOut className="h-4 w-4 mr-2" /> Sair
                  </Button>
                </>
              ) : (
                <Button className="rounded-full mt-2" onClick={() => { navigate("/auth"); setMobileMenuOpen(false); }}>
                  Entrar
                </Button>
              )}
            </nav>
          </div>
        )}
      </header>

      <MobileBottomNav />
    </>
  );
};

export default Header;
