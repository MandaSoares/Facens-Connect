import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

export function useNotificationPreferences() {
  const { user } = useAuth();
  const [enabledEventIds, setEnabledEventIds] = useState<Set<string>>(new Set());

  const fetchPreferences = async () => {
    if (!user) {
      setEnabledEventIds(new Set());
      return;
    }

    const { data, error } = await supabase
      .from("notification_preferences")
      .select("event_id")
      .eq("user_id", user.id)
      .eq("enabled", true);

    if (error) {
      setEnabledEventIds(new Set());
      return;
    }

    setEnabledEventIds(new Set(data.map((item) => item.event_id)));
  };

  useEffect(() => {
    void fetchPreferences();
  }, [user?.id]);

  const toggleEventNotification = async (eventId: string) => {
    if (!user) {
      toast.error("Faça login para configurar os avisos.");
      return;
    }

    const shouldEnable = !enabledEventIds.has(eventId);

    setEnabledEventIds((prev) => {
      const next = new Set(prev);
      if (shouldEnable) {
        next.add(eventId);
      } else {
        next.delete(eventId);
      }
      return next;
    });

    const { error } = await supabase.from("notification_preferences").upsert(
      {
        user_id: user.id,
        event_id: eventId,
        enabled: shouldEnable,
      },
      { onConflict: "user_id,event_id" }
    );

    if (error) {
      await fetchPreferences();
      toast.error("Não foi possível atualizar sua preferência de aviso.");
    }
  };

  const enableMany = async (eventIds: string[]) => {
    if (!user || eventIds.length === 0) return;

    const uniqueIds = [...new Set(eventIds)];

    setEnabledEventIds((prev) => {
      const next = new Set(prev);
      uniqueIds.forEach((id) => next.add(id));
      return next;
    });

    const { error } = await supabase.from("notification_preferences").upsert(
      uniqueIds.map((id) => ({
        user_id: user.id,
        event_id: id,
        enabled: true,
      })),
      { onConflict: "user_id,event_id" }
    );

    if (error) {
      await fetchPreferences();
    }
  };

  return {
    enabledEventIds,
    toggleEventNotification,
    enableMany,
    refetch: fetchPreferences,
  };
}
