import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Header from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Trash2, Plus, Shield, Loader2, Pencil, X, Upload, Users, Eye } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useAdmin } from "@/hooks/useAdmin";
import { events as seedEvents, categoryLabels, categoryColors, type EventCategory } from "@/data/events";

interface DbEvent {
  id: string;
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  category: string;
  image: string;
  organizer: string;
  spots: number;
  spots_remaining: number;
  is_featured: boolean;
}

interface Registration {
  id: string;
  user_id: string;
  registered_at: string;
  display_name?: string | null;
  email?: string | null;
  course?: string | null;
  ra?: string | null;
}

interface AdminRegistrationRpcRow {
  id: string;
  user_id: string;
  registered_at: string;
  display_name: string | null;
  email: string | null;
  course: string | null;
  ra: string | null;
}

const FAKE_FIRST_NAMES = [
  "Lucas", "Marina", "Rafael", "Beatriz", "Caio", "Aline", "Guilherme", "Fernanda",
  "Vinicius", "Natalia", "Bruno", "Isabela", "Thiago", "Camila", "Joao", "Larissa",
];

const FAKE_LAST_NAMES = [
  "Oliveira", "Santos", "Pereira", "Costa", "Almeida", "Ribeiro", "Gomes", "Carvalho",
  "Lima", "Ferreira", "Mendes", "Barbosa", "Araujo", "Teixeira", "Rocha", "Souza",
];

const FAKE_COURSES = [
  "Engenharia de Computacao", "Analise e Desenvolvimento de Sistemas", "Engenharia Mecanica",
  "Arquitetura e Urbanismo", "Design de Produto", "Administracao", "Engenharia Civil", "Engenharia de Producao",
];

function isSeedEvent(eventId: string) {
  return seedEvents.some((event) => event.id === eventId);
}

function buildFakeRegistrations(eventId: string, count: number): Registration[] {
  return Array.from({ length: count }, (_, index) => {
    const first = FAKE_FIRST_NAMES[index % FAKE_FIRST_NAMES.length];
    const last = FAKE_LAST_NAMES[(index * 3) % FAKE_LAST_NAMES.length];
    const course = FAKE_COURSES[(index * 2) % FAKE_COURSES.length];

    return {
      id: `fake-${eventId}-${index + 1}`,
      user_id: `fake-${eventId}-${index + 1}`,
      registered_at: new Date(Date.now() - index * 86_400_000).toISOString(),
      display_name: `${first} ${last}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}@facens.edu.br`,
      course,
      ra: `${20260000 + index + 1}`,
    };
  });
}

const emptyForm = {
  title: "",
  description: "",
  date: "",
  time: "08:00",
  location: "",
  category: "workshop" as EventCategory,
  image: "",
  organizer: "",
  spots: 50,
  spots_remaining: 50,
  is_featured: false,
};

const Admin = () => {
  const { user } = useAuth();
  const { isAdmin, loading: adminLoading } = useAdmin();
  const navigate = useNavigate();
  const [events, setEvents] = useState<DbEvent[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [viewingRegistrations, setViewingRegistrations] = useState<string | null>(null);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [loadingRegs, setLoadingRegs] = useState(false);
  const [activeTab, setActiveTab] = useState("list");

  useEffect(() => {
    if (!adminLoading && !isAdmin) {
      toast.error("Acesso restrito a administradores");
      navigate("/");
    }
  }, [isAdmin, adminLoading, navigate]);

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    const { data } = await supabase.from("events").select("*").order("date", { ascending: true });
    if (data) setEvents(data);
  };

  const fetchRegistrations = async (event: DbEvent) => {
    setLoadingRegs(true);
    setViewingRegistrations(event.id);

    if (isSeedEvent(event.id)) {
      const fakeCount = Math.max(0, event.spots - event.spots_remaining);
      setRegistrations(buildFakeRegistrations(event.id, fakeCount));
      setLoadingRegs(false);
      return;
    }

    const { data: adminData, error: adminError } = await supabase.rpc(
      "get_event_registrations_admin",
      { _event_id: event.id }
    );

    if (!adminError && Array.isArray(adminData)) {
      setRegistrations(
        (adminData as AdminRegistrationRpcRow[]).map((row, index: number) => ({
          id: row.id ?? `rpc-${event.id}-${index + 1}`,
          user_id: row.user_id,
          registered_at: row.registered_at ?? new Date(0).toISOString(),
          display_name: row.display_name ?? null,
          email: row.email ?? null,
          course: row.course ?? null,
          ra: row.ra ?? null,
        }))
      );
      setLoadingRegs(false);
      return;
    }

    const { data, error } = await supabase
      .from("event_registrations")
      .select("id, user_id, registered_at")
      .eq("event_id", event.id.toString())
      .order("registered_at", { ascending: true });

    if (error) {
      toast.error("Erro ao carregar inscritos: " + error.message);
      setRegistrations([]);
      setLoadingRegs(false);
      return;
    }

    const rows = (data ?? []) as { id: string; user_id: string; registered_at: string }[];

    if (rows.length === 0) {
      setRegistrations([]);
      setLoadingRegs(false);
      return;
    }

    const { data: profiles, error: profileError } = await supabase
      .from("profiles")
      .select("user_id, display_name, email, course, ra")
      .in("user_id", rows.map((row) => row.user_id));

    if (profileError) {
      toast.error("Erro ao carregar inscritos: " + profileError.message);
      setRegistrations([]);
      setLoadingRegs(false);
      return;
    }

    const profileMap = new Map((profiles ?? []).map((profile) => [profile.user_id, profile]));
    setRegistrations(
      rows.map((row) => {
        const profile = profileMap.get(row.user_id);
        return {
          ...row,
          display_name: profile?.display_name ?? null,
          email: profile?.email ?? null,
          course: profile?.course ?? null,
          ra: profile?.ra ?? null,
        };
      })
    );
    setLoadingRegs(false);
  };

  const uploadImage = async (file: File): Promise<string> => {
    const ext = file.name.split(".").pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage.from("event-images").upload(fileName, file);
    if (error) throw error;
    const { data } = supabase.storage.from("event-images").getPublicUrl(fileName);
    return data.publicUrl;
  };

  const handleEdit = (ev: DbEvent) => {
    setEditingId(ev.id);
    setImageFile(null);
    setForm({
      title: ev.title,
      description: ev.description,
      date: ev.date,
      time: ev.time,
      location: ev.location,
      category: ev.category as EventCategory,
      image: ev.image,
      organizer: ev.organizer,
      spots: ev.spots,
      spots_remaining: ev.spots_remaining,
      is_featured: ev.is_featured,
    });
    setActiveTab("form");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setImageFile(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.description || !form.organizer || !form.date) {
      toast.error("Preencha todos os campos obrigatórios: título, descrição, organizador e data");
      return;
    }
    setSaving(true);

    let imageUrl = form.image;
    if (imageFile) {
      try {
        setUploading(true);
        imageUrl = await uploadImage(imageFile);
        setUploading(false);
      } catch {
        toast.error("Erro ao fazer upload da imagem");
        setSaving(false);
        setUploading(false);
        return;
      }
    }

    const payload = {
      title: form.title,
      description: form.description,
      date: form.date,
      time: form.time,
      location: form.location,
      category: form.category,
      image: imageUrl,
      organizer: form.organizer,
      spots: form.spots,
      spots_remaining: form.spots_remaining,
      is_featured: form.is_featured,
    };

    if (editingId) {
      const { error } = await supabase.from("events").update(payload).eq("id", editingId);
      setSaving(false);
      if (error) {
        toast.error("Erro ao atualizar evento: " + error.message);
      } else {
        toast.success("Evento atualizado com sucesso!");
        handleCancelEdit();
        fetchEvents();
      }
    } else {
      const { error } = await supabase.from("events").insert({ ...payload, created_by: user?.id });
      setSaving(false);
      if (error) {
        toast.error("Erro ao criar evento: " + error.message);
      } else {
        toast.success("Evento criado com sucesso!");
        setForm(emptyForm);
        setImageFile(null);
        fetchEvents();
      }
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("events").delete().eq("id", id);
    if (error) {
      toast.error("Erro ao excluir: " + error.message);
    } else {
      toast.success("Evento excluído");
      if (editingId === id) handleCancelEdit();
      fetchEvents();
    }
  };

  if (adminLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAdmin) return null;

  const viewingEvent = events.find((e) => e.id === viewingRegistrations);

  return (
    <div className="min-h-screen bg-background">
      <Header searchQuery={searchQuery} onSearchChange={setSearchQuery} />

      <main className="container mx-auto max-w-4xl px-4 py-8 pb-24 md:pb-8">
        <div className="flex items-center gap-3 mb-8">
          <Shield className="h-6 w-6 text-primary" />
          <h1 className="font-display text-2xl font-bold text-foreground">Painel do Administrador</h1>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="form">{editingId ? "Editar Evento" : "Novo Evento"}</TabsTrigger>
            <TabsTrigger value="list">Eventos ({events.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="form">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="font-display text-lg flex items-center gap-2">
                    {editingId ? <Pencil className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
                    {editingId ? "Editar Evento" : "Adicionar Novo Evento"}
                  </CardTitle>
                  {editingId && (
                    <Button variant="ghost" size="sm" onClick={handleCancelEdit}>
                      <X className="h-4 w-4 mr-1" /> Cancelar
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="title">Título *</Label>
                      <Input id="title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Nome do evento" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="category">Categoria</Label>
                      <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v as EventCategory })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {Object.entries(categoryLabels).map(([key, label]) => (
                            <SelectItem key={key} value={key}>{label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="date">Data *</Label>
                      <Input id="date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="time">Horário</Label>
                      <Input id="time" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="location">Local</Label>
                      <Input id="location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Ex: Auditório Principal" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="organizer">Organizador</Label>
                      <Input id="organizer" value={form.organizer} onChange={(e) => setForm({ ...form, organizer: e.target.value })} placeholder="Ex: Prof. Ana Silva" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="spots">Total de Vagas</Label>
                      <Input id="spots" type="number" value={form.spots} onChange={(e) => setForm({ ...form, spots: Number(e.target.value), spots_remaining: editingId ? form.spots_remaining : Number(e.target.value) })} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="image">Imagem do Evento</Label>
                      <div className="flex items-center gap-2">
                        <label className="flex-1 cursor-pointer">
                          <div className="flex items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm text-muted-foreground hover:bg-muted/50 transition-colors">
                            <Upload className="h-4 w-4 shrink-0" />
                            <span className="truncate">{imageFile?.name || (form.image ? "Imagem atual" : "Carregar imagem...")}</span>
                          </div>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) setImageFile(file);
                            }}
                          />
                        </label>
                      </div>
                      {(imageFile || form.image) && (
                        <img
                          src={imageFile ? URL.createObjectURL(imageFile) : form.image}
                          alt="Preview"
                          className="h-24 w-full rounded-md object-cover mt-2"
                        />
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description">Descrição</Label>
                    <Textarea id="description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Descreva o evento..." rows={3} />
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={form.is_featured} onCheckedChange={(v) => setForm({ ...form, is_featured: v })} id="featured" />
                    <Label htmlFor="featured">Evento em destaque</Label>
                  </div>
                  <Button type="submit" disabled={saving || uploading} className="w-full sm:w-auto">
                    {(saving || uploading) ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : editingId ? <Pencil className="h-4 w-4 mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
                    {uploading ? "Enviando imagem..." : editingId ? "Salvar Alterações" : "Criar Evento"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="list">
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-lg">Eventos Cadastrados ({events.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {events.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">Nenhum evento cadastrado ainda.</p>
                ) : (
                  <div className="space-y-3">
                    {events.map((ev) => (
                      <div key={ev.id} className="rounded-lg border border-border overflow-hidden">
                        <div className={`flex items-center justify-between gap-3 p-3 transition-colors ${editingId === ev.id ? "border-primary bg-primary/5" : ""}`}>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-medium text-sm text-foreground truncate">{ev.title}</span>
                              <Badge className={`${categoryColors[ev.category as EventCategory]} text-[10px] shrink-0`}>
                                {categoryLabels[ev.category as EventCategory]}
                              </Badge>
                              {ev.spots_remaining <= 0 && (
                                <Badge variant="destructive" className="text-[10px] shrink-0">Esgotado</Badge>
                              )}
                              {ev.is_featured && <Badge variant="secondary" className="text-[10px] shrink-0">⭐</Badge>}
                            </div>
                            <p className="text-xs text-muted-foreground">{ev.date} • {ev.time} • {ev.location}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              variant={viewingRegistrations === ev.id ? "secondary" : "ghost"}
                              size="icon"
                              onClick={() => {
                                if (viewingRegistrations === ev.id) {
                                  setViewingRegistrations(null);
                                  setRegistrations([]);
                                } else {
                                  fetchRegistrations(ev);
                                }
                              }}
                              title="Ver inscritos"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => handleEdit(ev)} title="Editar evento">
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => handleDelete(ev.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>

                        {/* Inline registrations dropdown */}
                        {viewingRegistrations === ev.id && (
                          <div className="border-t border-border bg-muted/30 p-3">
                            <div className="flex items-center gap-2 mb-3">
                              <Users className="h-4 w-4 text-primary" />
                              <span className="text-sm font-semibold text-foreground">Inscritos ({registrations.length})</span>
                            </div>
                            {loadingRegs ? (
                              <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
                            ) : registrations.length === 0 ? (
                              <p className="text-sm text-muted-foreground text-center py-4">Nenhum inscrito neste evento.</p>
                            ) : (
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Nome</TableHead>
                                    <TableHead>E-mail</TableHead>
                                    <TableHead>Curso</TableHead>
                                    <TableHead>RA</TableHead>
                                    <TableHead>Inscrição</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {registrations.map((r) => (
                                    <TableRow key={r.id}>
                                      <TableCell className="font-medium">{r.display_name || "—"}</TableCell>
                                      <TableCell>{r.email || "—"}</TableCell>
                                      <TableCell>{r.course || "—"}</TableCell>
                                      <TableCell>{r.ra || "—"}</TableCell>
                                      <TableCell className="text-muted-foreground text-sm">
                                        {new Date(r.registered_at).toLocaleDateString("pt-BR")}
                                      </TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

        </Tabs>
      </main>
    </div>
  );
};

export default Admin;
