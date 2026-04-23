import type { MobileEvent } from '@/components/event-detail-modal';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WEB_SEED_EVENTS } from '@/constants/webEvents';
import { supabase } from '@/lib/supabase';

type DbEvent = {
  id: string;
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  category: string;
  image?: string | null;
  organizer?: string | null;
  spots: number;
  spots_remaining: number;
  is_featured?: boolean | null;
};

let lastPastEventPruneAt = 0;
const LOCAL_DELETED_FINGERPRINTS_KEY = 'facens_connect_deleted_event_fingerprints';

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function isUpcomingOrToday(date: string) {
  return date.slice(0, 10) >= todayIsoDate();
}

function normalizeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function eventFingerprint(event: Pick<MobileEvent, 'title' | 'date' | 'time' | 'location'>) {
  return `${normalizeText(event.title)}|${event.date}|${event.time}|${normalizeText(event.location)}`;
}

export async function prunePastEvents() {
  const now = Date.now();

  if (now - lastPastEventPruneAt < 60_000) {
    return;
  }

  lastPastEventPruneAt = now;
  await supabase.from('events').delete().lt('date', todayIsoDate());
}

export async function loadDeletedEventFingerprints() {
  const localDeletedFingerprints = await loadLocalDeletedEventFingerprints();

  try {
    const { data } = await supabase.from('deleted_events').select('event_fingerprint');
    const remoteDeletedFingerprints = new Set((data ?? []).map((item) => item.event_fingerprint));

    return new Set([...remoteDeletedFingerprints, ...localDeletedFingerprints]);
  } catch {
    return localDeletedFingerprints;
  }
}

async function loadLocalDeletedEventFingerprints() {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_DELETED_FINGERPRINTS_KEY);
    if (!raw) return new Set<string>();

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set<string>();

    return new Set(parsed.filter((item): item is string => typeof item === 'string' && item.length > 0));
  } catch {
    return new Set<string>();
  }
}

export async function rememberDeletedEventFingerprint(fingerprint: string) {
  if (!fingerprint) return;

  const current = await loadLocalDeletedEventFingerprints();
  current.add(fingerprint);
  await AsyncStorage.setItem(LOCAL_DELETED_FINGERPRINTS_KEY, JSON.stringify([...current]));
}

export async function forgetDeletedEventFingerprint(fingerprint: string) {
  if (!fingerprint) return;

  const current = await loadLocalDeletedEventFingerprints();
  current.delete(fingerprint);
  await AsyncStorage.setItem(LOCAL_DELETED_FINGERPRINTS_KEY, JSON.stringify([...current]));
}

export function mergeWithSeedEvents(remoteEvents: DbEvent[], deletedFingerprints = new Set<string>()): MobileEvent[] {
  const seedByFingerprint = new Map(
    WEB_SEED_EVENTS.map((event) => [eventFingerprint(event), event])
  );
  const seedByTitle = new Map(
    WEB_SEED_EVENTS.map((event) => [normalizeText(event.title), event])
  );

  const mappedRemote: MobileEvent[] = remoteEvents
    .filter((event) => {
      if (!isUpcomingOrToday(event.date)) return false;

      const fingerprint = eventFingerprint({
        title: event.title,
        date: event.date,
        time: event.time,
        location: event.location,
      });

      return !deletedFingerprints.has(fingerprint);
    })
    .map((event) => {
      const key = eventFingerprint({
        title: event.title,
        date: event.date,
        time: event.time,
        location: event.location,
      });
      const seedMatch = seedByFingerprint.get(key) ?? seedByTitle.get(normalizeText(event.title));

      return {
        id: event.id,
        title: event.title,
        description: event.description || seedMatch?.description || 'Sem descricao detalhada no momento.',
        date: event.date,
        time: event.time,
        location: event.location,
        category: event.category,
        image: event.image ?? seedMatch?.image ?? undefined,
        organizer: event.organizer ?? seedMatch?.organizer ?? undefined,
        spots: event.spots,
        spots_remaining: event.spots_remaining,
        is_featured: !!event.is_featured,
        is_seed_only: false,
      };
    });

  const remoteIds = new Set(mappedRemote.map((event) => event.id));
  const remoteFingerprints = new Set(mappedRemote.map((event) => eventFingerprint(event)));
  const fallback = WEB_SEED_EVENTS.filter(
    (event) =>
      isUpcomingOrToday(event.date) &&
      !deletedFingerprints.has(eventFingerprint(event)) &&
      !remoteIds.has(event.id) &&
      !remoteFingerprints.has(eventFingerprint(event))
  );

  const fallbackTagged = fallback.map((event) => ({
    ...event,
    is_seed_only: true,
  }));

  const deduped = [...mappedRemote, ...fallbackTagged].filter((event, index, allEvents) => {
    const currentKey = eventFingerprint(event);
    return allEvents.findIndex((item) => eventFingerprint(item) === currentKey) === index;
  });

  return deduped.sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
}

export function findSeedEventById(eventId: string) {
  return WEB_SEED_EVENTS.find((event) => event.id === eventId) ?? null;
}

export async function ensureEventExistsForRegistration(event: MobileEvent) {
  const { error } = await supabase.rpc('ensure_seed_event_for_registration', {
    _event_id: event.id,
    _title: event.title,
    _description: event.description,
    _date: event.date,
    _time: event.time,
    _location: event.location,
    _category: event.category,
    _image: event.image ?? null,
    _organizer: event.organizer ?? null,
    _spots: event.spots,
    _spots_remaining: event.spots_remaining,
    _is_featured: !!event.is_featured,
  });

  return { ok: !error, error };
}
