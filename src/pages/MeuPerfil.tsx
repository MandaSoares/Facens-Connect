import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import Header from "@/components/Header";
import EventCard from "@/components/EventCard";
import EventDetail from "@/components/EventDetail";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { User, CalendarCheck, Heart, History, Loader2, Save, PencilLine } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useRegistrations } from "@/hooks/useRegistrations";
import { useDbEvents } from "@/hooks/useDbEvents";
import { FacensEvent } from "@/data/events";
import { toast } from "sonner";
import { isBefore, parseISO, startOfDay } from "date-fns";

const MeuPerfil = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { registeredEventIds, toggleRegistration, loading: regLoading } = useRegistrations();
  const { dbEvents, refetch: refetchEvents, adjustEventSpots } = useDbEvents();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<FacensEvent | null>(null);

  const [profile, setProfile] = useState({ display_name: "", course: "", ra: "" });
  const [savingProfile, setSavingProfile] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  const allEvents = dbEvents;
  const accountTypeLabel = user?.user_metadata?.account_type === "staff" ? "Funcionário" : "Estudante";

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    fetchProfile();
    fetchFavorites();
  }, [user]);

  useEffect(() => {
    if (!selectedEvent) return;
    const updatedEvent = allEvents.find((event) => event.id === selectedEvent.id);
    if (updatedEvent) setSelectedEvent(updatedEvent);
  }, [allEvents, selectedEvent]);

  const fetchProfile = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("profiles")
      .select("display_name, course, ra")
      .eq("user_id", user.id)
      .single();
    if (data) {
      setProfile({
        display_name: data.display_name || "",
        course: data.course || "",
        ra: data.ra || "",
      });
    }
  };

  const fetchFavorites = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("event_favorites")
      .select("event_id")
      .eq("user_id", user.id);
    if (data) setFavoriteIds(new Set(data.map((f) => f.event_id)));
  };

  const handleSaveProfile = async () => {
    if (!user) return;
    setSavingProfile(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        display_name: profile.display_name,
        ra: profile.ra,
      })
      .eq("user_id", user.id);
    setSavingProfile(false);
    if (error) {
      toast.error("Erro ao salvar perfil");
    } else {
      toast.success("Perfil atualizado!");
      setIsEditingProfile(false);
    }
  };

  const registeredEvents = useMemo(
    () => allEvents.filter((e) => registeredEventIds.has(e.id)),
    [allEvents, registeredEventIds]
  );

  const favoritedEvents = useMemo(
    () => allEvents.filter((e) => favoriteIds.has(e.id)),
    [allEvents, favoriteIds]
  );

  const upcomingRegisteredEvents = useMemo(
    () => registeredEvents.filter((event) => !isBefore(parseISO(event.date), startOfDay(new Date()))),
    [registeredEvents]
  );

  const participationHistory = useMemo(
    () => [...registeredEvents].sort((a, b) => b.date.localeCompare(a.date)),
    [registeredEvents]
  );

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background">
      <Header searchQuery={searchQuery} onSearchChange={setSearchQuery} />

      <main className="container mx-auto max-w-4xl px-4 py-8 pb-24 md:pb-8">
        <div className="mb-8 flex items-center gap-3">
          <User className="h-6 w-6 text-primary" />
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">Minha Área</h1>
            <Badge variant="outline" className="mt-1 rounded-full">{accountTypeLabel}</Badge>
          </div>
        </div>

        <Tabs defaultValue="profile">
          <TabsList className="mb-6 flex h-auto flex-wrap gap-2">
            <TabsTrigger value="profile" className="gap-1.5"><User className="h-4 w-4" /> Perfil</TabsTrigger>
            <TabsTrigger value="registered" className="gap-1.5"><CalendarCheck className="h-4 w-4" /> Inscrições ({upcomingRegisteredEvents.length})</TabsTrigger>
            <TabsTrigger value="history" className="gap-1.5"><History className="h-4 w-4" /> Histórico ({participationHistory.length})</TabsTrigger>
            <TabsTrigger value="favorites" className="gap-1.5"><Heart className="h-4 w-4" /> Favoritos ({favoritedEvents.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="profile">
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-lg">Meus Dados</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 max-w-md">
                  <div className="space-y-2">
                    <Label>Nome Completo</Label>
                    <Input
                      value={profile.display_name}
                      disabled={!isEditingProfile}
                      className={!isEditingProfile ? "bg-muted" : ""}
                      onChange={(e) => setProfile({ ...profile, display_name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Curso</Label>
                    <Input
                      value={profile.course}
                      disabled
                      className="bg-muted"
                      placeholder="Ex: Engenharia de Computação"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>RA</Label>
                    <Input
                      value={profile.ra}
                      disabled={!isEditingProfile}
                      className={!isEditingProfile ? "bg-muted" : ""}
                      onChange={(e) => setProfile({ ...profile, ra: e.target.value })}
                      placeholder="Ex: 123456"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input value={user.email || ""} disabled className="bg-muted" />
                  </div>
                  <div className="flex gap-2">
                    {!isEditingProfile && (
                      <Button variant="outline" onClick={() => setIsEditingProfile(true)}>
                        <PencilLine className="h-4 w-4 mr-2" />
                        Editar
                      </Button>
                    )}
                    {isEditingProfile && (
                      <Button onClick={handleSaveProfile} disabled={savingProfile}>
                        {savingProfile ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                        Salvar
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="registered">
            {upcomingRegisteredEvents.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <CalendarCheck className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground">Você ainda não tem inscrições ativas.</p>
                  <Button variant="outline" className="mt-4" onClick={() => navigate("/")}>Ver Eventos</Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {upcomingRegisteredEvents.map((event, i) => (
                  <EventCard key={event.id} event={event} onSelect={setSelectedEvent} index={i} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="history">
            {participationHistory.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <History className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground">Seu histórico aparecerá aqui após suas inscrições.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {participationHistory.map((event) => {
                  const finished = isBefore(parseISO(event.date), startOfDay(new Date()));

                  return (
                    <button
                      key={event.id}
                      onClick={() => setSelectedEvent(event)}
                      className="w-full rounded-xl border border-border bg-card p-4 text-left transition-colors hover:bg-muted/50"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="font-semibold text-foreground">{event.title}</p>
                          <p className="text-sm text-muted-foreground">{event.date} • {event.time} • {event.location}</p>
                        </div>
                        <Badge variant="outline" className="w-fit rounded-full">
                          {finished ? "Concluído" : "Presença confirmada"}
                        </Badge>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="favorites">
            {favoritedEvents.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <Heart className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground">Você ainda não favoritou nenhum evento.</p>
                  <Button variant="outline" className="mt-4" onClick={() => navigate("/")}>Ver Eventos</Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {favoritedEvents.map((event, i) => (
                  <EventCard key={event.id} event={event} onSelect={setSelectedEvent} index={i} />
                ))}
              </div>
            )}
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

export default MeuPerfil;
