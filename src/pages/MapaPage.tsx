import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarDays, Clock, MapPin, Navigation, Users, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";

import Header from "@/components/Header";
import EventDetail from "@/components/EventDetail";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FacensEvent } from "@/data/events";
import { useDbEvents } from "@/hooks/useDbEvents";
import { useRegistrations } from "@/hooks/useRegistrations";

const campusAreas = [
  {
    key: "portaria-2",
    name: "Portaria 2",
    description: "Acesso lateral próximo ao lago e à área esportiva.",
    x: "24%",
    y: "32%",
    accent: "bg-[hsl(35,90%,55%)]",
    keywords: ["portaria 2", "lago", "campo"],
  },
  {
    key: "predio-s",
    name: "Prédio S",
    description: "Prédio principal para grandes palestras e atividades institucionais.",
    x: "39%",
    y: "35%",
    accent: "bg-destructive",
    keywords: ["prédio s", "predio s", "auditório principal", "auditorio principal"],
  },
  {
    key: "predio-d",
    name: "Prédio D",
    description: "Espaço de apresentações, inovação e semanas acadêmicas.",
    x: "44%",
    y: "46%",
    accent: "bg-success",
    keywords: ["prédio d", "predio d"],
  },
  {
    key: "predio-c",
    name: "Prédio C",
    description: "Ambiente para tecnologia, experiências imersivas e oficinas.",
    x: "58%",
    y: "52%",
    accent: "bg-info",
    keywords: ["prédio c", "predio c", "arena gamer"],
  },
  {
    key: "predio-b",
    name: "Prédio B",
    description: "Salas de aula, workshops e encontros acadêmicos.",
    x: "56%",
    y: "67%",
    accent: "bg-secondary",
    keywords: ["prédio b", "predio b", "bloco b", "sala 302"],
  },
  {
    key: "predio-f",
    name: "Prédio F",
    description: "Espaço para oficinas, apoio e atividades estudantis.",
    x: "49%",
    y: "57%",
    accent: "bg-primary",
    keywords: ["prédio f", "predio f"],
  },
  {
    key: "predio-e",
    name: "Prédio E",
    description: "Área de circulação com eventos rápidos e ações de integração.",
    x: "45%",
    y: "74%",
    accent: "bg-[hsl(280,70%,50%)]",
    keywords: ["prédio e", "predio e"],
  },
  {
    key: "predio-a",
    name: "Prédio A",
    description: "Laboratórios e encontros de inovação próximos à portaria principal.",
    x: "31%",
    y: "72%",
    accent: "bg-primary",
    keywords: ["prédio a", "predio a", "bloco a", "laboratório de inovação", "laboratório de robótica"],
  },
  {
    key: "predio-h",
    name: "Prédio H",
    description: "Atividades acadêmicas e eventos de integração entre cursos.",
    x: "23%",
    y: "60%",
    accent: "bg-[hsl(200,85%,48%)]",
    keywords: ["prédio h", "predio h"],
  },
  {
    key: "portaria-1",
    name: "Portaria 1",
    description: "Entrada principal do campus e ponto de encontro dos eventos centrais.",
    x: "56%",
    y: "88%",
    accent: "bg-[hsl(190,90%,45%)]",
    keywords: ["portaria 1", "entrada principal"],
  },
  {
    key: "predio-k",
    name: "Prédio K",
    description: "Área de apoio e atividades complementares do campus.",
    x: "73%",
    y: "43%",
    accent: "bg-[hsl(10,70%,55%)]",
    keywords: ["prédio k", "predio k"],
  },
  {
    key: "predio-j",
    name: "Prédio J",
    description: "Espaço voltado a serviços e encontros rápidos.",
    x: "77%",
    y: "69%",
    accent: "bg-[hsl(10,70%,55%)]",
    keywords: ["prédio j", "predio j"],
  },
  {
    key: "predio-i",
    name: "Prédio I",
    description: "Prédio FACENS para grandes eventos, palestras e recepção institucional.",
    x: "84%",
    y: "62%",
    accent: "bg-[hsl(210,70%,45%)]",
    keywords: ["prédio i", "predio i", "facens"],
  },
  {
    key: "predio-l",
    name: "Prédio L",
    description: "Bloco de apoio próximo à área externa inferior do campus.",
    x: "90%",
    y: "87%",
    accent: "bg-[hsl(210,70%,45%)]",
    keywords: ["prédio l", "predio l"],
  },
];

const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const resolveCampusArea = (location: string) => {
  const normalizedLocation = normalize(location);
  return (
    campusAreas.find((area) =>
      area.keywords.some((keyword) => normalizedLocation.includes(normalize(keyword)))
    ) ?? campusAreas[0]
  );
};

const MapaPage = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<FacensEvent | null>(null);
  const [activeAreaKey, setActiveAreaKey] = useState<string>(campusAreas[0].key);
  const [zoom, setZoom] = useState(1);
  const { dbEvents, adjustEventSpots } = useDbEvents();
  const { registeredEventIds, toggleRegistration, loading: regLoading } = useRegistrations();

  const clampZoom = (value: number) => Math.max(1, Math.min(2.5, value));

  const handleZoomIn = () => setZoom((current) => clampZoom(current + 0.2));
  const handleZoomOut = () => setZoom((current) => clampZoom(current - 0.2));
  const handleZoomReset = () => setZoom(1);

  useEffect(() => {
    if (!selectedEvent) return;
    const updatedEvent = dbEvents.find((event) => event.id === selectedEvent.id);
    if (updatedEvent) setSelectedEvent(updatedEvent);
  }, [dbEvents, selectedEvent]);

  const filteredEvents = useMemo(() => {
    const normalizedQuery = searchQuery.toLowerCase();

    return dbEvents.filter((event) => {
      if (!normalizedQuery) return true;
      return (
        event.title.toLowerCase().includes(normalizedQuery) ||
        event.description.toLowerCase().includes(normalizedQuery) ||
        event.location.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [dbEvents, searchQuery]);

  const areasWithEvents = useMemo(() => {
    return campusAreas.map((area) => ({
      ...area,
      events: filteredEvents.filter((event) => resolveCampusArea(event.location).key === area.key),
    }));
  }, [filteredEvents]);

  const activeArea =
    areasWithEvents.find((area) => area.key === activeAreaKey) ?? areasWithEvents[0] ?? null;

  return (
    <div className="min-h-screen bg-background">
      <Header searchQuery={searchQuery} onSearchChange={setSearchQuery} />

      <main className="container mx-auto max-w-6xl px-4 py-6 pb-24 md:pb-6">
        <section className="mb-6">
          <h1 className="font-display text-2xl font-bold text-foreground">Mapa interativo do campus</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Visualize o campus com o mesmo estilo do mapa institucional e confira os eventos por prédio e portaria.
          </p>
        </section>

        <div className="grid gap-6 lg:grid-cols-[1.5fr_0.9fr]">
          <Card className="overflow-hidden">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Navigation className="h-5 w-5 text-primary" />
                  Visualização do campus
                </CardTitle>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground hover:bg-muted"
                    onClick={handleZoomOut}
                    aria-label="Diminuir zoom"
                    title="Diminuir zoom"
                  >
                    <ZoomOut className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground hover:bg-muted"
                    onClick={handleZoomReset}
                    aria-label="Resetar zoom"
                    title="Resetar zoom"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground hover:bg-muted"
                    onClick={handleZoomIn}
                    aria-label="Aumentar zoom"
                    title="Aumentar zoom"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="mb-3 flex items-center gap-3">
                <input
                  type="range"
                  min={1}
                  max={2.5}
                  step={0.1}
                  value={zoom}
                  onChange={(event) => setZoom(clampZoom(Number(event.target.value)))}
                  className="h-2 w-full cursor-pointer rounded-lg"
                  aria-label="Controle de zoom do mapa"
                />
                <span className="min-w-[52px] text-right text-xs text-muted-foreground">
                  {Math.round(zoom * 100)}%
                </span>
              </div>

              <div className="relative overflow-auto rounded-[32px] border border-border/60 bg-[#4f7b54] p-3 shadow-inner">
                <div
                  className="relative mx-auto w-full origin-center transition-transform duration-200"
                  style={{ transform: `scale(${zoom})` }}
                >
                  <img
                    src="/mapa-facens.svg"
                    alt="Mapa do campus da FACENS"
                    className="w-full rounded-[24px] object-cover"
                  />

                  {areasWithEvents.map((area) => {
                    const isActive = area.key === activeArea?.key;

                    return (
                      <button
                        key={area.key}
                        type="button"
                        onClick={() => setActiveAreaKey(area.key)}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold shadow-lg transition-all ${
                          isActive
                            ? "bg-black text-white ring-2 ring-white/70"
                            : "bg-black/80 text-white hover:bg-black"
                        }`}
                        style={{ left: area.x, top: area.y }}
                      >
                        {area.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Use os controles de zoom e clique nos botões sobre o mapa para ver os eventos de cada prédio.
              </p>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <MapPin className="h-5 w-5 text-primary" />
                  {activeArea?.name ?? "Locais do campus"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {activeArea ? (
                  <>
                    <p className="mb-4 text-sm text-muted-foreground">{activeArea.description}</p>
                    <div className="space-y-3">
                      {activeArea.events.length > 0 ? (
                        activeArea.events.map((event) => (
                          <button
                            key={event.id}
                            type="button"
                            onClick={() => setSelectedEvent(event)}
                            className="w-full rounded-xl border border-border p-3 text-left transition-colors hover:bg-muted/50"
                          >
                            <p className="font-semibold text-foreground">{event.title}</p>
                            <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <CalendarDays className="h-3.5 w-3.5" />
                                {format(parseISO(event.date), "dd 'de' MMM", { locale: ptBR })}
                              </span>
                              <span className="flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5" />
                                {event.time}
                              </span>
                              <span className="flex items-center gap-1">
                                <Users className="h-3.5 w-3.5" />
                                {event.spotsRemaining}/{event.spots} vagas
                              </span>
                            </div>
                          </button>
                        ))
                      ) : (
                        <div className="rounded-xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
                          Nenhum evento disponível neste prédio no momento.
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Nenhum local encontrado para a busca atual.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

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

export default MapaPage;
