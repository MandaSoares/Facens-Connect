import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';

import { loadDeletedEventFingerprints, mergeWithSeedEvents, prunePastEvents } from '@/lib/events';
import { isAdminEmail } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

type ProfileRow = {
  display_name: string | null;
  course: string | null;
  ra: string | null;
  account_type: string | null;
};

type EventRow = {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
};

type TabKey = 'profile' | 'registered' | 'favorites';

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

export default function PerfilScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const [email, setEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProfileRow>({ display_name: '', course: '', ra: '', account_type: 'student' });
  const [activeTab, setActiveTab] = useState<TabKey>('profile');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [registeredIds, setRegisteredIds] = useState<Set<string>>(new Set());
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [events, setEvents] = useState<EventRow[]>([]);
  const isAdminAccount = isAdminEmail(email);
  const isStaffAccount = profile.account_type === 'staff';

  const fetchData = async () => {
    await prunePastEvents();
    const deletedFingerprints = await loadDeletedEventFingerprints();

    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user;

    setEmail(user?.email ?? null);
    setUserId(user?.id ?? null);

    if (!user) {
      return;
    }

    const [{ data: profileData }, { data: registrationData }, { data: favoriteData }] = await Promise.all([
      supabase.from('profiles').select('display_name,course,ra,account_type').eq('user_id', user.id).maybeSingle(),
      supabase.from('event_registrations').select('event_id').eq('user_id', user.id),
      supabase.from('event_favorites').select('event_id').eq('user_id', user.id),
    ]);

    const registeredEventIds = new Set((registrationData ?? []).map((item) => item.event_id));
    const favoriteEventIds = new Set((favoriteData ?? []).map((item) => item.event_id));
    const eventIds = [...new Set([...registeredEventIds, ...favoriteEventIds])];

    const { data: eventsData } = eventIds.length
      ? await supabase
          .from('events')
          .select('id,title,description,date,time,location,category,image,organizer,spots,spots_remaining,is_featured')
          .in('id', eventIds)
      : { data: [] };

    setProfile({
      display_name: profileData?.display_name ?? '',
      course: profileData?.course ?? '',
      ra: profileData?.ra ?? '',
      account_type: profileData?.account_type ?? 'student',
    });
    setRegisteredIds(registeredEventIds);
    setFavoriteIds(favoriteEventIds);
    setEvents(
      mergeWithSeedEvents((eventsData ?? []) as never[], deletedFingerprints).map((event) => ({
        id: event.id,
        title: event.title,
        date: event.date,
        time: event.time,
        location: event.location,
      }))
    );

    setIsEditingProfile(false);
  };

  useEffect(() => {
    void fetchData();

    const { data: authSubscription } = supabase.auth.onAuthStateChange(() => {
      void fetchData();
    });

    return () => {
      authSubscription.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (isFocused) {
      void fetchData();
    }
  }, [isFocused]);

  useEffect(() => {
    if (isStaffAccount && activeTab === 'registered') {
      setActiveTab('profile');
    }
  }, [activeTab, isStaffAccount]);

  useEffect(() => {
    if (isAdminAccount && activeTab !== 'profile') {
      setActiveTab('profile');
    }
  }, [activeTab, isAdminAccount]);

  const handleSaveProfile = async () => {
    if (!userId) return;
    setSaving(true);

    const { error } = await supabase
      .from('profiles')
      .update({
        display_name: profile.display_name,
        ra: profile.ra,
      })
      .eq('user_id', userId);

    setSaving(false);

    if (error) {
      alert('Erro ao salvar perfil.');
      return;
    }

    setIsEditingProfile(false);
    alert('Perfil atualizado!');
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.replace('/(tabs)');
  };

  const handleRemoveFavorite = async (eventId: string) => {
    if (!userId) return;
    await supabase.from('event_favorites').delete().eq('user_id', userId).eq('event_id', eventId);
    setFavoriteIds((current) => {
      const next = new Set(current);
      next.delete(eventId);
      return next;
    });
  };

  const handleCancelRegistration = (eventId: string, title: string) => {
    Alert.alert(
      'Cancelar inscricao',
      `Deseja cancelar sua inscricao em "${title}"?`,
      [
        { text: 'Nao', style: 'cancel' },
        {
          text: 'Sim, cancelar',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase.rpc('cancel_event_registration', { _event_id: eventId });
              if (error) {
                alert('Erro ao cancelar inscricao.');
                return;
              }
              setRegisteredIds((current) => {
                const next = new Set(current);
                next.delete(eventId);
                return next;
              });
            } catch {
              alert('Erro ao cancelar inscricao.');
            }
          },
        },
      ],
    );
  };

  const registeredEvents = useMemo(() => events.filter((event) => registeredIds.has(event.id)), [events, registeredIds]);
  const favoriteEvents = useMemo(() => events.filter((event) => favoriteIds.has(event.id)), [events, favoriteIds]);
  const upcomingRegisteredEvents = useMemo(
    () => registeredEvents.filter((event) => new Date(`${event.date}T00:00:00`) >= new Date(new Date().toDateString())),
    [registeredEvents]
  );
  const pastRegisteredEvents = useMemo(
    () => registeredEvents
      .filter((event) => new Date(`${event.date}T00:00:00`) < new Date(new Date().toDateString()))
      .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`)),
    [registeredEvents]
  );
  const accountTypeLabel = isAdminAccount ? 'Administrador Master' : profile.account_type === 'staff' ? 'Funcionario' : 'Estudante';

  if (!email) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.empty}>Faca login na aba Eventos para visualizar seu perfil.</Text>
      </SafeAreaView>
    );
  }

  const renderEventList = (items: EventRow[], emptyText: string, showCancel?: boolean) => {
    if (items.length === 0) {
      return (
        <View style={styles.sectionCard}>
          <Text style={styles.empty}>{emptyText}</Text>
        </View>
      );
    }

    return (
      <View style={styles.sectionCard}>
        {items.map((event) => (
          <View key={event.id} style={styles.eventRowCard}>
            <View style={styles.eventRowContent}>
              <Text style={styles.eventRowTitle}>{event.title}</Text>
              <Text style={styles.eventRowMeta}>{formatDateBR(event.date)} • {formatTimeHHMM(event.time)} • {event.location}</Text>
            </View>
            {showCancel ? (
              <Pressable style={styles.cancelRegBtn} onPress={() => handleCancelRegistration(event.id, event.title)}>
                <Text style={styles.cancelRegText}>Cancelar</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.pageTitle}>Minha Area</Text>
            <View style={styles.accountBadge}>
              <Text style={styles.accountBadgeText}>{accountTypeLabel}</Text>
            </View>
          </View>
        </View>

        {!isAdminAccount ? (
          <View style={styles.tabsWrap}>
            <Pressable style={activeTab === 'profile' ? styles.tabActive : styles.tabBtn} onPress={() => setActiveTab('profile')}>
              <Text style={activeTab === 'profile' ? styles.tabActiveText : styles.tabText}>Perfil</Text>
            </Pressable>
            {!isStaffAccount ? (
              <Pressable style={activeTab === 'registered' ? styles.tabActive : styles.tabBtn} onPress={() => setActiveTab('registered')}>
                <Text style={activeTab === 'registered' ? styles.tabActiveText : styles.tabText}>Inscricoes ({upcomingRegisteredEvents.length})</Text>
              </Pressable>
            ) : null}
            <Pressable style={activeTab === 'favorites' ? styles.tabActive : styles.tabBtn} onPress={() => setActiveTab('favorites')}>
              <Text style={activeTab === 'favorites' ? styles.tabActiveText : styles.tabText}>Favoritos ({favoriteEvents.length})</Text>
            </Pressable>
          </View>
        ) : null}

        {activeTab === 'profile' ? (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Meus Dados</Text>
            <Text style={styles.label}>Nome Completo</Text>
            <TextInput
              style={[styles.input, !isEditingProfile ? styles.disabledInput : null]}
              value={profile.display_name ?? ''}
              editable={isEditingProfile}
              onChangeText={(value) => setProfile((current) => ({ ...current, display_name: value }))}
            />
            <Text style={styles.label}>Curso</Text>
            <TextInput style={[styles.input, styles.disabledInput]} value={profile.course ?? ''} editable={false} />
            <Text style={styles.label}>RA</Text>
            <TextInput
              style={[styles.input, !isEditingProfile ? styles.disabledInput : null]}
              value={profile.ra ?? ''}
              editable={isEditingProfile}
              onChangeText={(value) => setProfile((current) => ({ ...current, ra: value }))}
            />
            <Text style={styles.label}>Email</Text>
            <TextInput style={[styles.input, styles.disabledInput]} value={email} editable={false} />

            <View style={styles.actionRow}>
              {!isEditingProfile ? (
                <Pressable style={styles.editBtn} onPress={() => setIsEditingProfile(true)}>
                  <Text style={styles.editBtnText}>Editar</Text>
                </Pressable>
              ) : (
                <Pressable style={styles.saveBtn} onPress={handleSaveProfile}>
                  {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Salvar</Text>}
                </Pressable>
              )}
              <Pressable style={styles.signOutBtn} onPress={handleSignOut}>
                <Text style={styles.signOutBtnText}>Sair</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {!isStaffAccount && activeTab === 'registered' ? (
          <>
            {renderEventList(upcomingRegisteredEvents, 'Voce ainda nao tem inscricoes ativas.', true)}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionSubtitle}>Historico de participacoes</Text>
              {pastRegisteredEvents.length === 0 ? (
                <Text style={styles.empty}>Nenhuma participacao passada encontrada.</Text>
              ) : (
                <View style={styles.historyWrap}>
                  {pastRegisteredEvents.map((event) => (
                    <View key={event.id} style={styles.eventRowCard}>
                      <View style={styles.eventRowContent}>
                        <Text style={styles.eventRowTitle}>{event.title}</Text>
                        <Text style={styles.eventRowMeta}>{formatDateBR(event.date)} • {formatTimeHHMM(event.time)} • {event.location}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </>
        ) : null}

        {!isAdminAccount && activeTab === 'favorites' ? (
          favoriteEvents.length === 0 ? (
            <View style={styles.sectionCard}>
              <Text style={styles.empty}>Voce ainda nao favoritou nenhum evento.</Text>
            </View>
          ) : (
            <View style={styles.sectionCard}>
              {favoriteEvents.map((event) => (
                <View key={event.id} style={styles.eventRowCard}>
                  <View style={styles.eventRowContent}>
                    <Text style={styles.eventRowTitle}>{event.title}</Text>
                    <Text style={styles.eventRowMeta}>{formatDateBR(event.date)} • {formatTimeHHMM(event.time)} • {event.location}</Text>
                  </View>
                  <Pressable style={styles.removeFavBtn} onPress={() => handleRemoveFavorite(event.id)}>
                    <Text style={styles.removeFavText}>Remover</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          )
        ) : null}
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
    paddingBottom: 30,
  },
  headerRow: {
    marginBottom: 2,
  },
  pageTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: '#1f2937',
  },
  accountBadge: {
    marginTop: 6,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#fff',
  },
  accountBadgeText: {
    color: '#374151',
    fontSize: 12,
    fontWeight: '700',
  },
  tabsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: '#e8edf5',
    borderRadius: 14,
    padding: 6,
  },
  tabBtn: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  tabActive: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: '#fff',
  },
  tabText: {
    color: '#667085',
    fontWeight: '600',
    fontSize: 13,
  },
  tabActiveText: {
    color: '#1f2937',
    fontWeight: '700',
    fontSize: 13,
  },
  sectionCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e3e8f1',
    padding: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1f2937',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#344054',
    marginTop: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d8dee9',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#fff',
    color: '#1f2937',
  },
  disabledInput: {
    backgroundColor: '#f3f4f6',
    color: '#98a2b3',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: '#2563eb',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  saveBtnText: {
    color: '#fff',
    fontWeight: '700',
  },
  editBtn: {
    flex: 1,
    backgroundColor: '#2563eb',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  editBtnText: {
    color: '#fff',
    fontWeight: '700',
  },
  signOutBtn: {
    flex: 1,
    backgroundColor: '#111827',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  signOutBtnText: {
    color: '#fff',
    fontWeight: '700',
  },
  eventRowCard: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    padding: 12,
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  eventRowContent: {
    flex: 1,
    minWidth: 0,
  },
  eventRowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1f2937',
    flexWrap: 'wrap',
  },
  eventRowMeta: {
    marginTop: 4,
    color: '#667085',
    fontSize: 12,
    lineHeight: 18,
    flexWrap: 'wrap',
  },
  empty: {
    color: '#667085',
    fontSize: 14,
    lineHeight: 20,
  },
  removeFavBtn: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  removeFavText: {
    color: '#dc2626',
    fontSize: 12,
    fontWeight: '600',
  },
  cancelRegBtn: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  cancelRegText: {
    color: '#dc2626',
    fontSize: 12,
    fontWeight: '600',
  },
  historyWrap: {
    gap: 6,
  },
});
