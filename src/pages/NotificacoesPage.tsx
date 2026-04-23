import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Bell, Sparkles } from "lucide-react";
import { toast } from "sonner";

import Header from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/contexts/AuthContext";
import { useDbEvents } from "@/hooks/useDbEvents";
import { useNotificationPreferences } from "@/hooks/useNotificationPreferences";
import { useRegistrations } from "@/hooks/useRegistrations";

const NotificacoesPage = () => {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission | "unsupported">("default");
  const { dbEvents } = useDbEvents();
  const { registeredEventIds } = useRegistrations();
  const { enabledEventIds, toggleEventNotification, enableMany } = useNotificationPreferences();

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setBrowserPermission("unsupported");
      return;
    }

    setBrowserPermission(Notification.permission);
  }, []);

  const registeredEvents = dbEvents.filter((event) => registeredEventIds.has(event.id));

  const handleEnableBrowserAlerts = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      toast.error("Este navegador não suporta notificações.");
      setBrowserPermission("unsupported");
      return;
    }

    const permission = await Notification.requestPermission();
    setBrowserPermission(permission);

    if (permission === "granted") {
      if (registeredEvents.length > 0) {
        enableMany(registeredEvents.map((event) => event.id));
      }
      toast.success("Notificações do navegador ativadas!");
    } else {
      toast.error("Permissão não concedida para notificações.");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header searchQuery={searchQuery} onSearchChange={setSearchQuery} />

      <main className="container mx-auto max-w-5xl px-4 py-6 pb-24 md:pb-6">
        <div className="space-y-6">
          <Card className="rounded-[28px] border-border/70 bg-white/90 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Sparkles className="h-5 w-5 text-primary" />
                Preferências de aviso
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm text-foreground">
                  {user
                    ? "Ative lembretes no navegador para receber avisos rápidos sobre seus eventos inscritos."
                    : "Faça login para ativar lembretes personalizados dos seus eventos."}
                </p>
                <p className="text-xs text-muted-foreground">
                  Status atual: {browserPermission === "unsupported" ? "não suportado" : browserPermission}
                </p>
              </div>
              <Button onClick={handleEnableBrowserAlerts} disabled={!user}>
                Ativar alertas no navegador
              </Button>
            </CardContent>
          </Card>

          <Card className="rounded-[28px] border-border/70 bg-white/90 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Bell className="h-5 w-5 text-primary" />
                Escolha os eventos para receber aviso
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {!user ? (
                <p className="text-sm text-muted-foreground">
                  Faça login para escolher quais eventos devem enviar notificações.
                </p>
              ) : registeredEvents.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Inscreva-se em um evento para escolher quais avisos deseja receber.
                </p>
              ) : (
                registeredEvents.map((event) => (
                  <div
                    key={event.id}
                    className="flex items-center justify-between rounded-2xl border border-border/70 px-4 py-3"
                  >
                    <div>
                      <p className="font-medium text-foreground">{event.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(parseISO(event.date), "dd/MM", { locale: ptBR })} às {event.time}
                      </p>
                    </div>
                    <Switch
                      checked={enabledEventIds.has(event.id)}
                      onCheckedChange={() => toggleEventNotification(event.id)}
                    />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default NotificacoesPage;
