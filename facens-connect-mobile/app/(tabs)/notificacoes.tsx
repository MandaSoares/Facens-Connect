import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, SafeAreaView, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { loadDeletedEventFingerprints, mergeWithSeedEvents, prunePastEvents } from '@/lib/events';
import { supabase } from '@/lib/supabase';
import { syncPresenceReminder } from '@/lib/presence-notifications';

type PrefRow = {
  event_id: string;
  enabled: boolean;
  events: {
    title: string;
    date: string;
    time: string;
    location: string;
  } | null;
};

export default function NotificacoesScreen() {
  const [prefs, setPrefs] = useState<PrefRow[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [newEventNotif, setNewEventNotif] = useState(true);
  const fetchSeqRef = useRef(0);

  function formatDateBR(date: string) {
    const [year, month, day] = date.split('-');
    if (!year || !month || !day) return date;
    return `${day}/${month}/${year}`;
  }

  function formatTimeHHMM(time: string) {
    const match = time.match(/^(\d{1,2}):(\d{2})/);
    if (!match) return time;

    const hour = match[1].padStart(2, '0');
    const minute = match[2];
    return `${hour}:${minute}`;
  }

  const fetchData = async () => {
    const requestSeq = ++fetchSeqRef.current;

    try {
      await prunePastEvents();
      const deletedFingerprints = await loadDeletedEventFingerprints();

      if (requestSeq !== fetchSeqRef.current) return;

      const { data: sessionData } = await supabase.auth.getSession();
      const currentUserId = sessionData.session?.user?.id ?? null;

      if (requestSeq !== fetchSeqRef.current) return;

      setUserId(currentUserId);

      if (!currentUserId) {
        setPrefs([]);
        return;
      }

      const { data: regData } = await supabase
        .from('event_registrations')
        .select('event_id')
        .eq('user_id', currentUserId);

      const registeredIds = (regData ?? []).map((r) => r.event_id);

      if (requestSeq !== fetchSeqRef.current) return;

      if (registeredIds.length === 0) {
        setPrefs([]);
      } else {
        const [{ data: eventsData }, { data: prefData }] = await Promise.all([
          supabase
            .from('events')
            .select('id,title,description,date,time,location,category,image,organizer,spots,spots_remaining,is_featured')
            .in('id', registeredIds),
          supabase.from('notification_preferences').select('event_id,enabled').eq('user_id', currentUserId).in('event_id', registeredIds),
        ]);

        const prefMap = new Map((prefData ?? []).map((p) => [p.event_id, p.enabled]));
        const mergedEvents = mergeWithSeedEvents((eventsData ?? []) as never[], deletedFingerprints);

        if (requestSeq !== fetchSeqRef.current) return;

        const merged: PrefRow[] = mergedEvents
          .filter((event) => registeredIds.includes(event.id))
          .map((event) => ({
          event_id: event.id,
          enabled: prefMap.get(event.id) ?? true,
          events: { title: event.title, date: event.date, time: event.time, location: event.location },
        }));

        merged.sort((a, b) => (a.events?.date ?? '').localeCompare(b.events?.date ?? ''));
        setPrefs(merged);

        await Promise.allSettled(
          merged.map((item) => {
            if (!item.events) return Promise.resolve();
            return syncPresenceReminder(
              {
                id: item.event_id,
                title: item.events.title,
                date: item.events.date,
                time: item.events.time,
                location: item.events.location,
              },
              item.enabled
            );
          })
        );
      }

    } catch {
      if (requestSeq === fetchSeqRef.current) {
        setPrefs([]);
      }
    }
  };

  useEffect(() => {
    void fetchData();
  }, []);

  useEffect(() => {
    const { data: authSubscription } = supabase.auth.onAuthStateChange(() => {
      void fetchData();
    });

    return () => {
      authSubscription.subscription.unsubscribe();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      void fetchData();
    }, [])
  );

  const handleToggle = async (eventId: string, enabled: boolean) => {
    if (!userId) return;

    const event = prefs.find((item) => item.event_id === eventId)?.events;
    if (!event) return;

    setPrefs((current) =>
      current.map((item) => (item.event_id === eventId ? { ...item, enabled: !enabled } : item))
    );

    try {
      const { error } = await supabase
        .from('notification_preferences')
        .upsert({ user_id: userId, event_id: eventId, enabled: !enabled }, { onConflict: 'user_id,event_id' });

      if (error) {
        await fetchData();
        alert('Nao foi possivel atualizar a preferencia.');
        return;
      }

      await syncPresenceReminder(
        {
          id: eventId,
          title: event.title,
          date: event.date,
          time: event.time,
          location: event.location,
        },
        !enabled
      );
    } catch {
      await fetchData();
      alert('Nao foi possivel atualizar a preferencia.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.panelCard}>
          <Text style={styles.panelTitle}>Preferencias de aviso</Text>
          <Text style={styles.panelText}>
            {userId
              ? 'Receba lembretes 1 hora antes dos eventos em que voce esta inscrito. Ative as notificacoes abaixo para nao perder nada.'
              : 'Faca login para ativar lembretes personalizados dos seus eventos.'}
          </Text>
        </View>

        <View style={styles.panelCard}>
          <Text style={styles.panelTitle}>Confirmação de presença</Text>
          <Text style={styles.panelText}>
            Ative um lembrete para o celular avisar perto do horario do evento e abrir a confirmação de presença.
          </Text>
          <View style={styles.item}>
            <View style={styles.infoWrap}>
              <Text style={styles.itemTitle}>Aviso por evento</Text>
              <Text style={styles.itemMeta}>Notificação 1 hora antes para confirmar presença</Text>
            </View>
            <Switch value={newEventNotif} onValueChange={setNewEventNotif} />
          </View>
        </View>

        <View style={styles.panelCard}>
          <Text style={styles.panelTitle}>Eventos com lembrete</Text>

          {!userId ? <Text style={styles.empty}>Faca login para ativar lembretes de presença nos seus eventos.</Text> : null}

          {userId ? (
            <FlatList
              data={prefs}
              keyExtractor={(item) => item.event_id}
              scrollEnabled={false}
              ListEmptyComponent={<Text style={styles.empty}>Inscreva-se em um evento para receber o lembrete de presença.</Text>}
              renderItem={({ item }) => (
                <View style={styles.item}>
                  <View style={styles.infoWrap}>
                    <Text style={styles.itemTitle}>{item.events?.title ?? 'Evento'}</Text>
                    <Text style={styles.itemMeta}>
                      {formatDateBR(item.events?.date ?? '')} as {formatTimeHHMM(item.events?.time ?? '')}
                    </Text>
                    <Text style={styles.itemMeta}>{item.events?.location ?? ''}</Text>
                  </View>
                  <Switch value={item.enabled} onValueChange={() => handleToggle(item.event_id, item.enabled)} />
                </View>
              )}
            />
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fb',
  },
  content: {
    padding: 14,
    gap: 14,
    paddingBottom: 28,
  },
  panelCard: {
    backgroundColor: '#fff',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#e3e8f1',
    padding: 16,
    gap: 8,
  },
  panelTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1f2937',
  },
  panelText: {
    color: '#344054',
    fontSize: 14,
    lineHeight: 20,
  },
  statusText: {
    color: '#667085',
    fontSize: 12,
  },
  tokenText: {
    color: '#667085',
    fontSize: 12,
    marginBottom: 6,
  },
  item: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  infoWrap: {
    flex: 1,
  },
  itemTitle: {
    color: '#1f2937',
    fontWeight: '600',
    fontSize: 17,
  },
  itemMeta: {
    color: '#667085',
    fontSize: 12,
    marginTop: 2,
  },
  empty: {
    textAlign: 'left',
    color: '#667085',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 2,
  },
});
