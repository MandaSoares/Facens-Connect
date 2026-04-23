import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { events as sampleEvents, type FacensEvent, type EventCategory } from "@/data/events";

const getTodayDate = () => new Date().toISOString().slice(0, 10);

const isUpcomingOrToday = (date: string) => {
  const normalized = date.slice(0, 10);
  return normalized >= getTodayDate();
};

const normalizeText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const eventFingerprint = (event: Pick<FacensEvent, "title" | "date" | "time" | "location">) =>
  `${normalizeText(event.title)}|${event.date}|${event.time}|${normalizeText(event.location)}`;

const mergeEvents = (remoteEvents: FacensEvent[]) => {
  const upcomingRemoteEvents = remoteEvents.filter((event) => isUpcomingOrToday(event.date));
  const remoteFingerprints = new Set(upcomingRemoteEvents.map((event) => eventFingerprint(event)));
  const fallbackEvents = sampleEvents.filter(
    (event) => isUpcomingOrToday(event.date) && !remoteFingerprints.has(eventFingerprint(event))
  );

  const deduped = [...upcomingRemoteEvents, ...fallbackEvents].filter((event, index, allEvents) => {
    const key = eventFingerprint(event);
    return allEvents.findIndex((item) => eventFingerprint(item) === key) === index;
  });

  return deduped.sort((a, b) => {
    const first = `${a.date}T${a.time}`;
    const second = `${b.date}T${b.time}`;
    return first.localeCompare(second);
  });
};

export function useDbEvents() {
  const [dbEvents, setDbEvents] = useState<FacensEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchEvents = async () => {
    const today = getTodayDate();

    // Mantém a tabela sem eventos vencidos para que eles não reapareçam em outras consultas.
    await supabase.from("events").delete().lt("date", today);

    const { data, error } = await supabase
      .from("events")
      .select("*")
      .order("date", { ascending: true });

    if (!error && data) {
      const mappedEvents = data.map((e) => ({
        id: e.id,
        title: e.title,
        description: e.description,
        date: e.date,
        time: e.time,
        location: e.location,
        category: e.category as EventCategory,
        image: e.image,
        organizer: e.organizer,
        spots: e.spots,
        spotsRemaining: e.spots_remaining,
        isFeatured: e.is_featured,
      }));

      setDbEvents(mergeEvents(mappedEvents));
    } else {
      setDbEvents(mergeEvents([]));
    }

    setLoading(false);
  };

  const adjustEventSpots = (eventId: string, delta: number) => {
    setDbEvents((current) =>
      current.map((event) => {
        if (event.id !== eventId) return event;

        const nextRemaining = Math.max(0, Math.min(event.spots, event.spotsRemaining + delta));
        return {
          ...event,
          spotsRemaining: nextRemaining,
        };
      })
    );
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  return { dbEvents, loading, refetch: fetchEvents, adjustEventSpots };
}
