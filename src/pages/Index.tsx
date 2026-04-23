import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import Header from "@/components/Header";
import CategoryFilter from "@/components/CategoryFilter";
import FeaturedEvent from "@/components/FeaturedEvent";
import EventCard from "@/components/EventCard";
import EventDetail from "@/components/EventDetail";
import { FacensEvent, EventCategory } from "@/data/events";
import { Bell, CalendarDays, Map, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useRegistrations } from "@/hooks/useRegistrations";
import { useDbEvents } from "@/hooks/useDbEvents";

const Index = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<EventCategory | "all">("all");
  const [selectedEvent, setSelectedEvent] = useState<FacensEvent | null>(null);
  const { registeredEventIds, toggleRegistration, loading: regLoading } = useRegistrations();
  const { dbEvents, refetch: refetchEvents, adjustEventSpots } = useDbEvents();

  const allEvents = dbEvents;

  useEffect(() => {
    if (!selectedEvent) return;
    const updatedEvent = allEvents.find((event) => event.id === selectedEvent.id);
    if (updatedEvent) setSelectedEvent(updatedEvent);
  }, [allEvents, selectedEvent]);

  const featuredEvents = useMemo(() => allEvents.filter((event) => event.isFeatured).slice(0, 3), [allEvents]);

  const filteredEvents = useMemo(() => {
    return allEvents.filter((event) => {
      const matchesSearch =
        event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.location.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === "all" || event.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [searchQuery, selectedCategory, allEvents]);

  const visibleEvents = useMemo(
    () => filteredEvents.filter((event) => !event.isFeatured || selectedCategory !== "all" || Boolean(searchQuery)),
    [filteredEvents, selectedCategory, searchQuery]
  );

  const greetingName = (user?.user_metadata?.display_name || user?.email?.split("@")[0] || "")
    .split(/[\s._-]+/)
    .filter(Boolean)[0] || "";
  const currentDateLabel = format(new Date(), "EEEE, dd 'de' MMMM", { locale: ptBR });

  return (
    <div className="min-h-screen bg-background">
      <Header searchQuery={searchQuery} onSearchChange={setSearchQuery} />

      <main className="container mx-auto max-w-6xl px-4 py-6 pb-24 md:pb-6">
        {!searchQuery && user && (
          <section className="mb-8 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{currentDateLabel}</p>
            <h2 className="mt-2 font-display text-2xl font-bold text-foreground sm:text-3xl">
              Olá, {greetingName}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Acompanhe seus eventos acadêmicos, culturais e esportivos em um ambiente simples e intuitivo.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button className="rounded-full" onClick={() => navigate("/calendario")}>
                <CalendarDays className="mr-2 h-4 w-4" /> Ver calendário
              </Button>
              <Button variant="outline" className="rounded-full" onClick={() => navigate("/mapa")}>
                <Map className="mr-2 h-4 w-4" /> Abrir mapa
              </Button>
              <Button variant="outline" className="rounded-full" onClick={() => navigate("/notificacoes")}>
                <Bell className="mr-2 h-4 w-4" /> Notificações
              </Button>
            </div>

          </section>
        )}

        {!searchQuery && selectedCategory === "all" && featuredEvents.length > 0 && (
          <section className="mb-8 animate-fade-in">
            <div className="mb-4 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              <h2 className="font-display text-lg font-bold text-foreground">Eventos em destaque</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featuredEvents.map((event) => (
                <FeaturedEvent key={event.id} event={event} onSelect={setSelectedEvent} />
              ))}
            </div>
          </section>
        )}

        <section className="mb-6">
          <CategoryFilter selectedCategory={selectedCategory} onCategoryChange={setSelectedCategory} />
        </section>

        <section>
          <div className="mb-4 flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            <h2 className="font-display text-lg font-bold text-foreground">
              {selectedCategory === "all" ? "Próximos eventos" : "Eventos filtrados"}
            </h2>
            <span className="text-sm text-muted-foreground">({visibleEvents.length})</span>
          </div>

          {visibleEvents.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visibleEvents.map((event, index) => (
                <EventCard key={event.id} event={event} onSelect={setSelectedEvent} index={index} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted">
                <CalendarDays className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="mb-1 font-display text-lg font-semibold text-foreground">Nenhum evento encontrado</h3>
              <p className="text-sm text-muted-foreground">Tente ajustar seus filtros ou buscar por outro termo.</p>
            </div>
          )}
        </section>
      </main>

      <footer className="mt-12 border-t border-border py-8 pb-24 md:pb-8">
        <div className="container mx-auto px-4 text-center">
          <p className="text-sm text-muted-foreground">© 2026 FACENS — Centro Universitário Facens. Todos os direitos reservados.</p>
        </div>
      </footer>

      <EventDetail
        event={selectedEvent}
        open={!!selectedEvent}
        onClose={() => setSelectedEvent(null)}
        isRegistered={selectedEvent ? registeredEventIds.has(selectedEvent.id) : false}
        onToggleRegistration={async (id) => {
          const wasRegistered = registeredEventIds.has(id);
          const success = await toggleRegistration(id);
          if (success) {
            adjustEventSpots(id, wasRegistered ? 1 : -1);
          }
        }}
        registrationLoading={regLoading}
      />
    </div>
  );
};

export default Index;
