import { useEffect } from "react";
import { parseISO } from "date-fns";
import { toast } from "sonner";

import { useAuth } from "@/contexts/AuthContext";
import { useDbEvents } from "@/hooks/useDbEvents";
import { useNotificationPreferences } from "@/hooks/useNotificationPreferences";
import { useRegistrations } from "@/hooks/useRegistrations";

const MAX_TIMEOUT = 2_147_483_647;

const EventStartNotifier = () => {
  const { user } = useAuth();
  const { dbEvents } = useDbEvents();
  const { registeredEventIds } = useRegistrations();
  const { enabledEventIds } = useNotificationPreferences();

  useEffect(() => {
    if (!user || registeredEventIds.size === 0 || enabledEventIds.size === 0) return;

    const timers: number[] = [];

    const notifyStart = (eventId: string, eventTitle: string, eventLocation: string) => {
      const storageKey = `facens-connect-notified:${user.id}:${eventId}`;
      if (localStorage.getItem(storageKey)) return;

      toast.success(`O evento "${eventTitle}" começou agora. Local: ${eventLocation}.`, {
        duration: 10000,
      });

      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        new Notification("FACENS Connect", {
          body: `${eventTitle} começou agora. Local: ${eventLocation}.`,
        });
      }

      localStorage.setItem(storageKey, new Date().toISOString());
    };

    dbEvents
      .filter((event) => registeredEventIds.has(event.id) && enabledEventIds.has(event.id))
      .forEach((event) => {
        const startAt = parseISO(`${event.date}T${event.time}:00`);
        const diff = startAt.getTime() - Date.now();

        if (diff <= 0 && diff > -1000 * 60 * 60 * 6) {
          notifyStart(event.id, event.title, event.location);
          return;
        }

        if (diff > 0 && diff < MAX_TIMEOUT) {
          const timer = window.setTimeout(() => {
            notifyStart(event.id, event.title, event.location);
          }, diff);
          timers.push(timer);
        }
      });

    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [dbEvents, enabledEventIds, registeredEventIds, user]);

  return null;
};

export default EventStartNotifier;
