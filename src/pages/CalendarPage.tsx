import { useEffect, useMemo, useState } from "react";
import Header from "@/components/Header";
import EventDetail from "@/components/EventDetail";
import { FacensEvent, categoryLabels, categoryColors } from "@/data/events";
import { useDbEvents } from "@/hooks/useDbEvents";
import { useRegistrations } from "@/hooks/useRegistrations";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { ptBR } from "date-fns/locale";

const CalendarPage = () => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<FacensEvent | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const { dbEvents, refetch: refetchEvents, adjustEventSpots } = useDbEvents();
  const { registeredEventIds, toggleRegistration, loading: regLoading } = useRegistrations();

  useEffect(() => {
    if (!selectedEvent) return;
    const updatedEvent = dbEvents.find((event) => event.id === selectedEvent.id);
    if (updatedEvent) setSelectedEvent(updatedEvent);
  }, [dbEvents, selectedEvent]);

  const filteredEvents = useMemo(() => {
    const query = searchQuery.toLowerCase();

    return dbEvents.filter((event) => {
      if (!query) return true;
      return (
        event.title.toLowerCase().includes(query) ||
        event.description.toLowerCase().includes(query) ||
        event.location.toLowerCase().includes(query)
      );
    });
  }, [dbEvents, searchQuery]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, FacensEvent[]> = {};
    filteredEvents.forEach((event) => {
      const key = event.date;
      if (!map[key]) map[key] = [];
      map[key].push(event);
    });
    return map;
  }, [filteredEvents]);

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const startDate = startOfWeek(monthStart, { locale: ptBR });
    const endDate = endOfWeek(monthEnd, { locale: ptBR });

    const days: Date[] = [];
    let day = startDate;
    while (day <= endDate) {
      days.push(day);
      day = addDays(day, 1);
    }
    return days;
  }, [currentMonth]);

  const selectedDateEvents = useMemo(() => {
    const key = format(selectedDate, "yyyy-MM-dd");
    return (eventsByDate[key] || []).sort((a, b) => a.time.localeCompare(b.time));
  }, [selectedDate, eventsByDate]);

  const monthEventsCount = useMemo(
    () => filteredEvents.filter((event) => isSameMonth(parseISO(event.date), currentMonth)).length,
    [filteredEvents, currentMonth]
  );

  const todayEventsCount = useMemo(
    () => filteredEvents.filter((event) => isSameDay(parseISO(event.date), new Date())).length,
    [filteredEvents]
  );

  const weekDays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  return (
    <div className="min-h-screen bg-background">
      <Header searchQuery={searchQuery} onSearchChange={setSearchQuery} />

      <main className="container mx-auto max-w-6xl px-4 py-6 pb-24 md:pb-6">
        <section className="mb-6">
          <h1 className="font-display text-2xl font-bold text-foreground">Calendário de eventos</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Explore os eventos do campus na visualização mensal ou acompanhe a agenda diária com filtros por busca.
          </p>
        </section>

        <div className="mb-6 grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="pt-6">
              <p className="text-2xl font-bold text-foreground">{monthEventsCount}</p>
              <p className="text-sm text-muted-foreground">eventos neste mês</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-2xl font-bold text-foreground">{todayEventsCount}</p>
              <p className="text-sm text-muted-foreground">eventos hoje</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-2xl font-bold text-foreground">{selectedDateEvents.length}</p>
              <p className="text-sm text-muted-foreground">na data selecionada</p>
            </CardContent>
          </Card>
        </div>

        <div className="mb-6 flex items-center justify-between">
          <Button variant="ghost" size="icon" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <h2 className="font-display text-xl font-bold capitalize text-foreground">
            {format(currentMonth, "MMMM yyyy", { locale: ptBR })}
          </h2>
          <Button variant="ghost" size="icon" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>

        <Tabs defaultValue="mensal" className="space-y-4">
          <TabsList className="grid w-full grid-cols-2 md:w-[320px]">
            <TabsTrigger value="mensal">Visão mensal</TabsTrigger>
            <TabsTrigger value="diaria">Agenda do dia</TabsTrigger>
          </TabsList>

          <TabsContent value="mensal">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <div className="overflow-hidden rounded-xl border border-border bg-card">
                  <div className="grid grid-cols-7 border-b border-border">
                    {weekDays.map((day) => (
                      <div key={day} className="p-3 text-center text-xs font-semibold uppercase text-muted-foreground">
                        {day}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7">
                    {calendarDays.map((day, i) => {
                      const dateKey = format(day, "yyyy-MM-dd");
                      const dayEvents = eventsByDate[dateKey] || [];
                      const isCurrentMonth = isSameMonth(day, currentMonth);
                      const isSelected = isSameDay(day, selectedDate);
                      const today = isToday(day);

                      return (
                        <button
                          key={i}
                          onClick={() => setSelectedDate(day)}
                          className={`min-h-[80px] border-b border-r border-border p-1.5 text-left transition-colors hover:bg-muted/50 sm:min-h-[100px]
                            ${!isCurrentMonth ? "opacity-30" : ""}
                            ${isSelected ? "bg-primary/5 ring-2 ring-inset ring-primary" : ""}`}
                        >
                          <span
                            className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-medium ${
                              today ? "bg-primary text-primary-foreground" : "text-foreground"
                            }`}
                          >
                            {format(day, "d")}
                          </span>
                          <div className="mt-1 space-y-0.5">
                            {dayEvents.slice(0, 2).map((evt) => (
                              <div
                                key={evt.id}
                                className={`cursor-pointer truncate rounded px-1 py-0.5 text-[10px] font-medium sm:text-xs ${categoryColors[evt.category]}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedEvent(evt);
                                }}
                              >
                                {evt.title}
                              </div>
                            ))}
                            {dayEvents.length > 2 && (
                              <span className="pl-1 text-[10px] text-muted-foreground">
                                +{dayEvents.length - 2} mais
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-border bg-card p-4">
                  <h3 className="mb-3 font-display text-base font-bold text-foreground">
                    {format(selectedDate, "dd 'de' MMMM", { locale: ptBR })}
                  </h3>

                  {selectedDateEvents.length === 0 && (
                    <p className="text-sm text-muted-foreground">Nenhum evento encontrado nesta data.</p>
                  )}

                  <div className="space-y-3">
                    {selectedDateEvents.map((evt) => (
                      <button
                        key={evt.id}
                        onClick={() => setSelectedEvent(evt)}
                        className="w-full rounded-lg border border-border p-3 text-left transition-colors hover:bg-muted/50"
                      >
                        <span className={`mb-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${categoryColors[evt.category]}`}>
                          {categoryLabels[evt.category]}
                        </span>
                        <h4 className="font-display text-sm font-semibold text-foreground">{evt.title}</h4>
                        <div className="mt-1.5 flex items-center gap-3 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{evt.time}</span>
                          <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{evt.location}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-4">
                  <h3 className="mb-2 font-display text-sm font-bold text-foreground">Categorias</h3>
                  <div className="space-y-1.5">
                    {Object.entries(categoryLabels).map(([key, label]) => (
                      <div key={key} className="flex items-center gap-2">
                        <span className={`h-3 w-3 rounded-full ${categoryColors[key as keyof typeof categoryColors].split(" ")[0]}`} />
                        <span className="text-xs text-muted-foreground">{label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="diaria">
            <div className="rounded-xl border border-border bg-card p-4 md:p-6">
              <div className="mb-4 flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-primary" />
                <h3 className="font-display text-lg font-bold text-foreground">
                  Agenda de {format(selectedDate, "dd 'de' MMMM", { locale: ptBR })}
                </h3>
              </div>

              {selectedDateEvents.length > 0 ? (
                <div className="space-y-3">
                  {selectedDateEvents.map((evt) => (
                    <button
                      key={evt.id}
                      onClick={() => setSelectedEvent(evt)}
                      className="w-full rounded-xl border border-border p-4 text-left transition-colors hover:bg-muted/50"
                    >
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <h4 className="font-semibold text-foreground">{evt.title}</h4>
                        <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${categoryColors[evt.category]}`}>
                          {categoryLabels[evt.category]}
                        </span>
                      </div>
                      <p className="mb-2 text-sm text-muted-foreground">{evt.description}</p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{evt.time}</span>
                        <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{evt.location}</span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl bg-muted/50 p-6 text-center">
                  <p className="text-sm text-muted-foreground">
                    Não há eventos nessa data com os filtros atuais. Selecione outro dia na visão mensal.
                  </p>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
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

export default CalendarPage;
