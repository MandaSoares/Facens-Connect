import { FacensEvent, categoryLabels, categoryColors } from "@/data/events";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CalendarDays, MapPin, Clock, Users, User, Share2, Heart, Check } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import RegistrationForm from "@/components/RegistrationForm";

interface EventDetailProps {
  event: FacensEvent | null;
  open: boolean;
  onClose: () => void;
  isRegistered?: boolean;
  onToggleRegistration?: (eventId: string) => void;
  registrationLoading?: boolean;
}

const EventDetail = ({ event, open, onClose, isRegistered, onToggleRegistration, registrationLoading }: EventDetailProps) => {
  const [isLiked, setIsLiked] = useState(false);
  const [showRegForm, setShowRegForm] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();
  const accountType = user?.user_metadata?.account_type === "staff" ? "staff" : "student";
  const isAdminUser = user?.email?.toLowerCase() === "amanda_silvasoares@hotmail.com";
  const canRegister = accountType === "student" && !isAdminUser;

  // Check favorite status
  useEffect(() => {
    if (!user || !event) { setIsLiked(false); return; }
    supabase
      .from("event_favorites")
      .select("id")
      .eq("user_id", user.id)
      .eq("event_id", event.id)
      .maybeSingle()
      .then(({ data }) => setIsLiked(!!data));
  }, [user, event]);

  if (!event) return null;

  const spotsPercent = ((event.spots - event.spotsRemaining) / event.spots) * 100;
  const dateFormatted = format(parseISO(event.date), "EEEE, dd 'de' MMMM", { locale: ptBR });

  const handleSubscribe = () => {
    if (!user) {
      toast.error("Faça login para se inscrever");
      onClose();
      navigate("/auth");
      return;
    }

    if (!canRegister) {
      toast.info("Somente estudantes podem se inscrever em eventos.");
      return;
    }

    if (isRegistered) {
      setShowCancelConfirm(true);
    } else {
      setShowRegForm(true);
    }
  };

  const handleConfirmCancel = () => {
    onToggleRegistration?.(event.id);
    setShowCancelConfirm(false);
  };

  const handleToggleFavorite = async () => {
    if (!user) {
      toast.error("Faça login para favoritar");
      return;
    }
    if (isLiked) {
      await supabase.from("event_favorites").delete().eq("user_id", user.id).eq("event_id", event.id);
      setIsLiked(false);
      toast.success("Removido dos favoritos");
    } else {
      await supabase.from("event_favorites").insert({ user_id: user.id, event_id: event.id });
      setIsLiked(true);
      toast.success("Adicionado aos favoritos!");
    }
  };

  const handleShare = () => {
    navigator.clipboard.writeText(`Confira o evento "${event.title}" na FACENS!`);
    toast.info("Link copiado para a área de transferência!");
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-lg p-0 overflow-hidden max-h-[90vh]">
          <div className="relative h-48">
            <img
              src={event.image}
              alt={event.title}
              className="h-full w-full object-cover"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = "/placeholder.svg";
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-transparent" />
            <div className="absolute top-3 left-3">
              <Badge className={`${categoryColors[event.category]} border text-xs`}>
                {categoryLabels[event.category]}
              </Badge>
            </div>
          </div>

          <div className="p-6 pt-0 -mt-4 relative overflow-y-auto">
            <DialogHeader className="text-left mb-4">
              <DialogTitle className="font-display text-xl font-bold leading-tight">{event.title}</DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground mt-2 leading-relaxed">
                {event.description}
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-2 gap-3 mb-5">
              <InfoItem icon={<CalendarDays className="h-4 w-4" />} label="Data" value={dateFormatted} />
              <InfoItem icon={<Clock className="h-4 w-4" />} label="Horário" value={event.time} />
              <InfoItem icon={<MapPin className="h-4 w-4" />} label="Local" value={event.location} />
              <InfoItem icon={<User className="h-4 w-4" />} label="Organizador" value={event.organizer} />
            </div>

            <div className="rounded-xl bg-muted/50 p-4 mb-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-foreground flex items-center gap-1.5">
                  <Users className="h-4 w-4" /> Vagas disponíveis
                </span>
                <span className="text-sm font-bold text-foreground">
                  {event.spotsRemaining}/{event.spots}
                </span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full bg-secondary transition-all" style={{ width: `${spotsPercent}%` }} />
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                className={`flex-1 rounded-full font-semibold ${isRegistered ? "bg-destructive hover:bg-destructive/90 text-destructive-foreground" : ""}`}
                onClick={handleSubscribe}
                disabled={registrationLoading || (!isRegistered && (event.spotsRemaining <= 0 || !canRegister))}
              >
                {isRegistered
                  ? <><Check className="h-4 w-4 mr-1" /> Cancelar inscrição</>
                  : !canRegister
                    ? "Somente visualização"
                    : event.spotsRemaining <= 0
                      ? "Esgotado"
                      : "Inscrever-se"}
              </Button>
              <Button variant="outline" size="icon" className="rounded-full shrink-0" onClick={handleToggleFavorite}>
                <Heart className={`h-4 w-4 ${isLiked ? "fill-destructive text-destructive" : ""}`} />
              </Button>
              <Button variant="outline" size="icon" className="rounded-full shrink-0" onClick={handleShare}>
                <Share2 className="h-4 w-4" />
              </Button>
            </div>

            {isRegistered && (
              <div className="mt-3 rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
                Sua presença está confirmada. Você receberá um lembrete quando o evento começar.
              </div>
            )}

            {!isRegistered && user && !canRegister && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
                Apenas contas de estudante podem realizar inscrições. Funcionários e admin têm acesso somente à visualização.
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showCancelConfirm} onOpenChange={setShowCancelConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar inscrição?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja cancelar sua inscrição no evento "{event.title}"? Sua vaga será liberada.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Não, manter</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmCancel} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Sim, cancelar inscrição
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <RegistrationForm
        eventId={event.id}
        eventTitle={event.title}
        open={showRegForm}
        onClose={() => setShowRegForm(false)}
        onSuccess={() => {
          onToggleRegistration?.(event.id);
        }}
      />
    </>
  );
};

const InfoItem = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) => (
  <div className="flex items-start gap-2.5 rounded-lg bg-muted/40 p-3">
    <div className="text-primary mt-0.5 shrink-0">{icon}</div>
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{label}</p>
      <p className="text-sm font-medium text-foreground truncate">{value}</p>
    </div>
  </div>
);

export default EventDetail;
