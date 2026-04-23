import { useCallback, useMemo, useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';

import { categoryColors, categoryLabels } from '@/constants/eventCategories';
import { loadDeletedEventFingerprints, mergeWithSeedEvents } from '@/lib/events';
import { supabase } from '@/lib/supabase';

type CalendarEvent = {
  id: string;
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  category: string;
};

const WEEKDAYS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];
const MONTHS = ['Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

function toDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function formatEventTime(time: string) {
  const [hours = '', minutes = ''] = time.split(':');
  if (!hours || !minutes) return time;

  return `${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}`;
}

function buildMonthGrid(currentMonth: Date) {
  const monthStart = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
  const monthEnd = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
  const gridStart = new Date(monthStart);
  gridStart.setDate(monthStart.getDate() - monthStart.getDay());
  const gridEnd = new Date(monthEnd);
  gridEnd.setDate(monthEnd.getDate() + (6 - monthEnd.getDay()));

  const days: Date[] = [];
  const cursor = new Date(gridStart);
  while (cursor <= gridEnd) {
    days.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

export default function CalendarioScreen() {
  const router = useRouter();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'mensal' | 'diaria'>('mensal');

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      const fetchEvents = async () => {
        const deletedFingerprints = await loadDeletedEventFingerprints();
        const { data } = await supabase
          .from('events')
          .select('id,title,description,date,time,location,category,image,organizer,spots,spots_remaining,is_featured')
          .order('date', { ascending: true })
          .limit(60);

        const merged = mergeWithSeedEvents((data ?? []) as never[], deletedFingerprints);
        if (!cancelled) {
          setEvents(
            merged.map((event) => ({
              id: event.id,
              title: event.title,
              description: event.description,
              date: event.date,
              time: event.time,
              location: event.location,
              category: event.category,
            }))
          );
        }
      };

      void fetchEvents();

      return () => {
        cancelled = true;
      };
    }, [])
  );

  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    for (const event of events) {
      map[event.date] = map[event.date] ?? [];
      map[event.date].push(event);
    }
    return map;
  }, [events]);

  const calendarDays = useMemo(() => buildMonthGrid(currentMonth), [currentMonth]);

  const selectedDateEvents = useMemo(() => {
    const key = toDateKey(selectedDate);
    return (eventsByDate[key] ?? []).sort((a, b) => a.time.localeCompare(b.time));
  }, [eventsByDate, selectedDate]);

  const todayKey = toDateKey(new Date());
  const selectedDateLabel = `${selectedDate.getDate()} de ${MONTHS[selectedDate.getMonth()].toLowerCase()}`;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View>
          <Text style={styles.pageTitle}>Calendario de eventos</Text>
          <Text style={styles.pageSubtitle}>
            Explore os eventos do campus na visualizacao mensal ou acompanhe a agenda diaria.
          </Text>
        </View>

        <View style={styles.monthHeader}>
          <Pressable style={styles.iconButton} onPress={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))}>
            <Text style={styles.iconButtonText}>{'<'}</Text>
          </Pressable>
          <Text style={styles.monthTitle}>{MONTHS[currentMonth.getMonth()]} {currentMonth.getFullYear()}</Text>
          <Pressable style={styles.iconButton} onPress={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))}>
            <Text style={styles.iconButtonText}>{'>'}</Text>
          </Pressable>
        </View>

        <View style={styles.modeTabs}>
          <Pressable style={viewMode === 'mensal' ? styles.modeTabActive : styles.modeTab} onPress={() => setViewMode('mensal')}>
            <Text style={viewMode === 'mensal' ? styles.modeTabActiveText : styles.modeTabText}>Visao mensal</Text>
          </Pressable>
          <Pressable style={viewMode === 'diaria' ? styles.modeTabActive : styles.modeTab} onPress={() => setViewMode('diaria')}>
            <Text style={viewMode === 'diaria' ? styles.modeTabActiveText : styles.modeTabText}>Agenda do dia</Text>
          </Pressable>
        </View>

        {viewMode === 'mensal' ? (
          <>
            <View style={styles.calendarShell}>
              <View style={styles.weekHeader}>
                {WEEKDAYS.map((day) => (
                  <Text key={day} style={styles.weekHeaderText}>{day}</Text>
                ))}
              </View>

              <View style={styles.grid}>
                {calendarDays.map((day) => {
                  const dateKey = toDateKey(day);
                  const dayEvents = eventsByDate[dateKey] ?? [];
                  const isCurrentMonth = day.getMonth() === currentMonth.getMonth();
                  const isSelected = dateKey === toDateKey(selectedDate);
                  const isToday = dateKey === todayKey;

                  return (
                    <Pressable key={dateKey} style={[styles.dayCell, isSelected ? styles.dayCellSelected : null]} onPress={() => setSelectedDate(day)}>
                      <View style={isToday ? styles.todayDot : undefined}>
                        <Text style={[styles.dayNumber, !isCurrentMonth ? styles.dayNumberMuted : null, isToday ? styles.dayNumberToday : null]}>
                          {day.getDate()}
                        </Text>
                      </View>
                      {dayEvents.slice(0, 2).map((event) => (
                        <View key={event.id} style={[styles.dayEventPill, { backgroundColor: categoryColors[event.category] ?? '#2563eb' }]}>
                          <Text style={styles.dayEventText} numberOfLines={1}>{event.title}</Text>
                        </View>
                      ))}
                      {dayEvents.length > 2 ? <Text style={styles.moreEvents}>+{dayEvents.length - 2} mais</Text> : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.sideCard}>
              <Text style={styles.sideTitle}>{selectedDateLabel}</Text>
              {selectedDateEvents.length === 0 ? (
                <Text style={styles.emptyText}>Nenhum evento encontrado nesta data.</Text>
              ) : (
                selectedDateEvents.map((event) => (
                  <Pressable key={event.id} style={styles.sideEventCard} onPress={() => router.push(`/event/${event.id}`)}>
                    <View style={[styles.sideBadge, { backgroundColor: categoryColors[event.category] ?? '#2563eb' }]}>
                      <Text style={styles.sideBadgeText}>{categoryLabels[event.category] ?? event.category}</Text>
                    </View>
                    <Text style={styles.sideEventTitle}>{event.title}</Text>
                    <Text style={styles.sideEventMeta}>{formatEventTime(event.time)} • {event.location}</Text>
                  </Pressable>
                ))
              )}
            </View>

            <View style={styles.sideCard}>
              <Text style={styles.sideTitle}>Categorias</Text>
              {Object.entries(categoryLabels).map(([key, label]) => (
                <View key={key} style={styles.legendRow}>
                  <View style={[styles.legendDot, { backgroundColor: categoryColors[key] ?? '#2563eb' }]} />
                  <Text style={styles.legendText}>{label}</Text>
                </View>
              ))}
            </View>
          </>
        ) : (
          <View style={styles.sideCard}>
            <Text style={styles.sideTitle}>Agenda de {selectedDateLabel}</Text>
            {selectedDateEvents.length === 0 ? (
              <Text style={styles.emptyText}>Nao ha eventos nessa data com os filtros atuais.</Text>
            ) : (
              selectedDateEvents.map((event) => (
                <Pressable key={event.id} style={styles.dailyCard} onPress={() => router.push(`/event/${event.id}`)}>
                  <View style={styles.dailyCardHeader}>
                    <Text style={styles.dailyTitle}>{event.title}</Text>
                    <View style={[styles.sideBadge, { backgroundColor: categoryColors[event.category] ?? '#2563eb' }]}>
                      <Text style={styles.sideBadgeText}>{categoryLabels[event.category] ?? event.category}</Text>
                    </View>
                  </View>
                  <Text style={styles.dailyDescription}>{event.description}</Text>
                  <Text style={styles.sideEventMeta}>{formatEventTime(event.time)} • {event.location}</Text>
                </Pressable>
              ))
            )}
          </View>
        )}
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
  pageTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: '#1f2937',
  },
  pageSubtitle: {
    marginTop: 6,
    color: '#667085',
    fontSize: 14,
    lineHeight: 20,
  },
  summaryGrid: {
    gap: 10,
  },
  summaryCard: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e3e8f1',
    borderRadius: 20,
    padding: 18,
  },
  summaryNumber: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1f2937',
  },
  summaryLabel: {
    marginTop: 4,
    color: '#667085',
    fontSize: 14,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e3e8f1',
  },
  iconButtonText: {
    fontSize: 18,
    color: '#344054',
    fontWeight: '700',
  },
  monthTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#1f2937',
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: '#e8edf5',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  modeTab: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  modeTabActive: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  modeTabText: {
    color: '#667085',
    fontWeight: '600',
  },
  modeTabActiveText: {
    color: '#1f2937',
    fontWeight: '700',
  },
  calendarShell: {
    backgroundColor: '#fff',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e3e8f1',
    overflow: 'hidden',
  },
  weekHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  weekHeaderText: {
    flex: 1,
    textAlign: 'center',
    paddingVertical: 10,
    fontSize: 11,
    fontWeight: '700',
    color: '#6b7280',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    minHeight: 88,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e5e7eb',
    padding: 4,
  },
  dayCellSelected: {
    backgroundColor: '#eef4ff',
  },
  todayDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumber: {
    fontSize: 12,
    color: '#344054',
  },
  dayNumberMuted: {
    color: '#c0c6d4',
  },
  dayNumberToday: {
    color: '#fff',
    fontWeight: '700',
  },
  dayEventPill: {
    marginTop: 4,
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  dayEventText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '700',
  },
  moreEvents: {
    marginTop: 3,
    fontSize: 9,
    color: '#667085',
  },
  sideCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e3e8f1',
    padding: 14,
    gap: 10,
  },
  sideTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1f2937',
  },
  sideEventCard: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  sideBadge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  sideBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  sideEventTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f2937',
  },
  sideEventMeta: {
    color: '#667085',
    fontSize: 12,
    lineHeight: 18,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    color: '#667085',
    fontSize: 13,
  },
  dailyCard: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  dailyCardHeader: {
    gap: 8,
  },
  dailyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1f2937',
  },
  dailyDescription: {
    color: '#667085',
    fontSize: 13,
    lineHeight: 19,
  },
  emptyText: {
    color: '#667085',
    fontSize: 13,
    lineHeight: 18,
  },
});
