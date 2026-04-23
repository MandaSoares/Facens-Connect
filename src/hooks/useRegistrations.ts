import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

const getRegistrationErrorMessage = (message?: string) => {
  const normalized = (message ?? "").toLowerCase();

  if (
    normalized.includes("only_students_can_register") ||
    normalized.includes("admins_cannot_register")
  ) {
    return "Somente estudantes podem se inscrever em eventos.";
  }

  if (normalized.includes("event_full")) {
    return "As vagas deste evento se esgotaram.";
  }

  if (normalized.includes("not_authenticated")) {
    return "Faça login para se inscrever em eventos.";
  }

  return "Erro ao processar inscrição.";
};

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

export const useRegistrations = () => {
  const { user } = useAuth();
  const [registeredEventIds, setRegisteredEventIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      setRegisteredEventIds(new Set());
      return;
    }

    const fetchRegistrations = async () => {
      const { data } = await supabase
        .from("event_registrations")
        .select("event_id")
        .eq("user_id", user.id);

      if (data) {
        setRegisteredEventIds(new Set(data.map((registration) => registration.event_id)));
      }
    };

    void fetchRegistrations();
  }, [user]);

  const toggleRegistration = async (eventId: string) => {
    if (!user) {
      toast.error("Faça login para se inscrever em eventos.");
      return false;
    }

    setLoading(true);

    try {
      if (registeredEventIds.has(eventId)) {
        const performLocalUnregister = () => {
          setRegisteredEventIds((prev) => {
            const next = new Set(prev);
            next.delete(eventId);
            return next;
          });
        };

        const tryDirectDelete = async () => {
          const { error: directDeleteError } = await supabase
            .from("event_registrations")
            .delete()
            .eq("user_id", user.id)
            .eq("event_id", eventId);

          if (directDeleteError) {
            toast.error("Erro ao cancelar inscrição.");
            return false;
          }

          performLocalUnregister();
          toast.success("Inscrição cancelada.");
          return true;
        };

        if (!isUuid(eventId)) {
          return tryDirectDelete();
        }

        const { data, error } = await supabase.rpc("cancel_event_registration", { _event_id: eventId });

        if (error) {
          return tryDirectDelete();
        }

        const status = (data as { status?: string } | null)?.status;

        if (status === "cancelled" || status === "not_registered") {
          performLocalUnregister();
          toast.success("Inscrição cancelada.");
          return true;
        }

        return tryDirectDelete();
      }

      const { error } = await supabase.rpc("register_for_event", { _event_id: eventId });

      if (error) {
        toast.error(getRegistrationErrorMessage(error.message));
        return false;
      }

      setRegisteredEventIds((prev) => new Set(prev).add(eventId));
      toast.success("Inscrição realizada com sucesso!");
      return true;
    } catch (error: any) {
      toast.error(getRegistrationErrorMessage(error?.message));
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { registeredEventIds, toggleRegistration, loading };
};
