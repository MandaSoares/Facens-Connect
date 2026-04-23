import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Image, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';

import { AnimatedCard } from '@/components/animated-card';
import type { MobileEvent } from '@/components/event-detail-modal';
import { loadDeletedEventFingerprints, mergeWithSeedEvents, prunePastEvents } from '@/lib/events';
import { supabase } from '@/lib/supabase';

type Area = {
  id: string;
  title: string;
  x: `${number}%`;
  y: `${number}%`;
  keywords: string[];
};

const areas: Area[] = [
  { id: 'g', title: 'Predio G', x: '50%', y: '34%', keywords: ['predio g', 'bloco g'] },
  { id: 'f', title: 'Predio F', x: '58%', y: '41%', keywords: ['predio f', 'bloco f'] },
  { id: 'e', title: 'Predio E', x: '49%', y: '52%', keywords: ['predio e', 'bloco e'] },
  { id: 'a', title: 'Predio A', x: '41%', y: '61%', keywords: ['predio a', 'bloco a'] },
  { id: 'l', title: 'Predio L', x: '52%', y: '76%', keywords: ['predio l', 'bloco l'] },
  { id: 'j', title: 'Predio J', x: '70%', y: '76%', keywords: ['predio j', 'bloco j'] },
  { id: 'k', title: 'Predio K', x: '78%', y: '68%', keywords: ['predio k', 'bloco k'] },
  { id: 'c', title: 'Predio C', x: '74%', y: '44%', keywords: ['predio c', 'bloco c'] },
  { id: 'b', title: 'Predio B', x: '73%', y: '55%', keywords: ['predio b', 'bloco b'] },
];

function formatDateBR(date: string) {
  const [year, month, day] = date.split('-');
  if (!year || !month || !day) return date;
  return `${day}/${month}/${year}`;
}

function formatTimeHHMM(time: string) {
  if (!time) return time;
  return time.slice(0, 5);
}

export default function MapaScreen() {
  const router = useRouter();
  const [activeArea, setActiveArea] = useState<Area>(areas[0]);
  const [events, setEvents] = useState<MobileEvent[]>([]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      const fetchEvents = async () => {
        await prunePastEvents();
        const deletedFingerprints = await loadDeletedEventFingerprints();

        const { data } = await supabase
          .from('events')
          .select('id,title,description,date,time,location,category,image,organizer,spots,spots_remaining,is_featured')
          .order('date', { ascending: true })
          .limit(60);

        if (!cancelled) {
          setEvents(mergeWithSeedEvents((data ?? []) as never[], deletedFingerprints));
        }
      };

      void fetchEvents();

      return () => {
        cancelled = true;
      };
    }, [])
  );

  const filtered = useMemo(() => {
    return events.filter((event) => {
      const location = event.location.toLowerCase();
      return activeArea.keywords.some((keyword) => location.includes(keyword));
    });
  }, [activeArea, events]);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Mapa do Campus</Text>
        <Text style={styles.subtitle}>Selecione um predio e veja os eventos daquela area.</Text>
        <Text style={styles.zoomHint}>Use dois dedos para dar zoom no mapa.</Text>

        <AnimatedCard style={styles.mapWrap}>
          <View style={styles.mapViewport}>
            <ScrollView
              style={styles.mapZoomScroll}
              contentContainerStyle={styles.mapZoomContent}
              maximumZoomScale={3.5}
              minimumZoomScale={1}
              bouncesZoom
              pinchGestureEnabled={Platform.OS === 'ios'}
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
              centerContent>
              <View style={styles.mapCanvas}>
                <Image
                  source={require('@/assets/images/mapa-facens.png')}
                  style={styles.mapImage}
                  resizeMode="contain"
                />

                {areas.map((area) => {
                  const active = area.id === activeArea.id;
                  return (
                    <Pressable
                      key={area.id}
                      onPress={() => setActiveArea(area)}
                      style={
                        active
                          ? [styles.marker, styles.markerActive, { left: area.x, top: area.y }]
                          : [styles.marker, { left: area.x, top: area.y }]
                      }>
                      <Text style={styles.markerText}>{area.title}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </AnimatedCard>

        <AnimatedCard index={1} style={styles.listWrap}>
          <Text style={styles.sectionTitle}>{activeArea.title}</Text>
          <FlatList
            data={filtered}
            scrollEnabled={false}
            keyExtractor={(item) => item.id}
            ListEmptyComponent={<Text style={styles.empty}>Sem eventos para essa area no momento.</Text>}
            renderItem={({ item }) => (
              <Pressable style={styles.eventItem} onPress={() => router.push(`/event/${item.id}`)}>
                <Text style={styles.eventTitle}>{item.title}</Text>
                <Text style={styles.eventMeta}>{item.location}</Text>
                <Text style={styles.eventMeta}>
                  {formatDateBR(item.date)} as {formatTimeHHMM(item.time)}
                </Text>
              </Pressable>
            )}
          />
        </AnimatedCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#eef1f6',
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 12,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#1f2937',
  },
  subtitle: {
    marginTop: 2,
    color: '#667085',
    fontSize: 14,
    lineHeight: 20,
  },
  zoomHint: {
    marginTop: -2,
    color: '#475467',
    fontSize: 12,
  },
  mapWrap: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 8,
    position: 'relative',
    overflow: 'hidden',
  },
  mapViewport: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#f8fafc',
  },
  mapZoomScroll: {
    width: '100%',
    height: 500,
  },
  mapZoomContent: {
    minWidth: '100%',
  },
  mapCanvas: {
    position: 'relative',
    width: '100%',
    height: 500,
  },
  mapImage: {
    width: '100%',
    height: 500,
    borderRadius: 12,
  },
  marker: {
    position: 'absolute',
    transform: [{ translateX: -32 }, { translateY: -14 }],
    backgroundColor: 'rgba(16,24,40,0.85)',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
  },
  markerActive: {
    backgroundColor: '#2463eb',
  },
  markerText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  listWrap: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#101828',
    marginBottom: 8,
  },
  eventItem: {
    borderTopWidth: 1,
    borderTopColor: '#eaecf0',
    paddingVertical: 10,
  },
  eventTitle: {
    fontWeight: '600',
    color: '#101828',
  },
  eventMeta: {
    color: '#667085',
    fontSize: 12,
    marginTop: 2,
  },
  empty: {
    color: '#667085',
    textAlign: 'center',
    marginTop: 24,
  },
});
