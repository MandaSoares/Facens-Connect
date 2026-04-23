import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ImageBackground, Pressable, SafeAreaView, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { categoryColors, categoryLabels } from '@/constants/eventCategories';
import { isAdminEmail } from '@/lib/auth';
import { ensureEventExistsForRegistration, findSeedEventById } from '@/lib/events';
import { supabase } from '@/lib/supabase';

type EventRow = {
  id: string;
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  category: string;
  spots: number;
  spots_remaining: number;
  organizer?: string;
  image?: string;
  is_featured?: boolean;
  is_seed_only?: boolean;
};

type ProfileData = {
  display_name: string | null;
  course: string | null;
  ra: string | null;
  account_type: string | null;
};

export default function EventDetailsScreen() {
  const { id, confirmPresence } = useLocalSearchParams<{ id: string; confirmPresence?: string }>();
  const router = useRouter();

  const [event, setEvent] = useState<EventRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRegistered, setIsRegistered] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [profileData, setProfileData] = useState<ProfileData | null>(null);
  const [showConfirmCard, setShowConfirmCard] = useState(false);
  const [showPresenceCard, setShowPresenceCard] = useState(false);
  const [submittingRegistration, setSubmittingRegistration] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;

    setLoading(true);

    const [{ data: eventData }, { data: sessionData }] = await Promise.all([
      supabase
        .from('events')
        .select('id,title,description,date,time,location,category,image,organizer,spots,spots_remaining,is_featured')
        .eq('id', id)
        .maybeSingle(),
      supabase.auth.getSession(),
    ]);

    setEvent((eventData as EventRow | null) ?? ((findSeedEventById(id) ? { ...findSeedEventById(id), is_seed_only: true } : null) as EventRow | null));

    const user = sessionData.session?.user;
    setSessionEmail(user?.email ?? null);

    if (user && id) {
      const [{ data: regData }, { data: favData }, { data: profile }] = await Promise.all([
        supabase
          .from('event_registrations')
          .select('id')
          .eq('user_id', user.id)
          .eq('event_id', id)
          .maybeSingle(),
        supabase
          .from('event_favorites')
          .select('id')
          .eq('user_id', user.id)
          .eq('event_id', id)
          .maybeSingle(),
        supabase
          .from('profiles')
          .select('display_name,course,ra,account_type')
          .eq('user_id', user.id)
          .maybeSingle(),
      ]);

      setIsRegistered(!!regData);
      setIsFavorite(!!favData);
      setProfileData((profile as ProfileData | null) ?? null);
    } else {
      setIsRegistered(false);
      setIsFavorite(false);
      setProfileData(null);
    }

    setShowConfirmCard(false);
    setShowPresenceCard(confirmPresence === '1');
    setLoading(false);
  }, [confirmPresence, id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const toggleRegistration = async () => {
    if (!id || !sessionEmail) {
      alert('Faca login para se inscrever no evento.');
      return;
    }

    if (isAdminEmail(sessionEmail)) {
      alert('Conta admin nao pode se inscrever em eventos.');
      return;
    }

    if (!isRegistered) {
      setShowConfirmCard(true);
      return;
    }

    const { error } = await supabase.rpc('cancel_event_registration', { _event_id: id });

    if (error) {
      alert(error.message);
      return;
    }

    setShowConfirmCard(false);
    await loadData();
  };

  const confirmRegistration = async () => {
    if (!id) return;

    try {
      setSubmittingRegistration(true);
      let { error } = await supabase.rpc('register_for_event', { _event_id: id });

      if (error?.message?.includes('event_not_found') && event?.is_seed_only) {
        const ensureResult = await ensureEventExistsForRegistration(event);

        if (!ensureResult.ok) {
          alert('Nao foi possivel preparar este evento para inscricao agora.');
          return;
        }

        const retry = await supabase.rpc('register_for_event', { _event_id: id });
        error = retry.error;
      }

      if (error) {
        if (error.message?.includes('event_not_found')) {
          alert('Este evento ainda nao foi sincronizado para inscricao. Tente novamente mais tarde.');
          return;
        }

        alert(error.message || 'Nao foi possivel concluir sua inscricao.');
        return;
      }

      alert('Inscricao confirmada com sucesso!');
      setShowConfirmCard(false);
      await loadData();
    } catch {
      alert('Nao foi possivel concluir sua inscricao agora. Tente novamente em instantes.');
    } finally {
      setSubmittingRegistration(false);
    }
  };

  const toggleFavorite = async () => {
    if (!id) return;

    if (sessionEmail && isAdminEmail(sessionEmail)) {
      alert('Conta admin nao pode favoritar eventos.');
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;

    if (!userId) {
      alert('Faca login para favoritar o evento.');
      return;
    }

    if (isFavorite) {
      await supabase.from('event_favorites').delete().eq('user_id', userId).eq('event_id', id);
      setIsFavorite(false);
      return;
    }

    await supabase.from('event_favorites').insert({ user_id: userId, event_id: id });
    setIsFavorite(true);
  };

  const handleShare = async () => {
    if (!event) return;
    await Share.share({
      message: `Participe: ${event.title} em ${event.date} as ${event.time}, ${event.location}.`,
    });
  };

  const handleConfirmPresence = async () => {
    setShowPresenceCard(false);
    alert('Presenca confirmada com sucesso!');
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.containerCenter}>
        <ActivityIndicator />
      </SafeAreaView>
    );
  }

  if (!event) {
    return (
      <SafeAreaView style={styles.containerCenter}>
        <Text style={styles.notFound}>Nao encontramos esse evento.</Text>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Voltar para eventos</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const categoryColor = categoryColors[event.category] ?? '#2463eb';
  const isStaffAccount = profileData?.account_type === 'staff';
  const canManageRegistration = !isStaffAccount;

  function formatDateBR(date: string) {
    const [year, month, day] = date.split('-');
    if (!year || !month || !day) return date;
    return `${day}/${month}/${year}`;
  }

  return (
    <SafeAreaView style={styles.container}>
      <ImageBackground
        source={{ uri: event.image ?? 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?q=80&w=1200&auto=format&fit=crop' }}
        style={styles.headerImage}
        imageStyle={styles.headerImageStyle}>
        <View style={styles.headerOverlay}>
          <View style={styles.headerTopRow}>
            <Pressable style={styles.headerBackBtn} onPress={() => router.back()}>
              <Text style={styles.headerBackText}>{'←'}</Text>
            </Pressable>
            <View style={[styles.badge, { backgroundColor: categoryColor }]}>
              <Text style={styles.badgeText}>{categoryLabels[event.category] ?? event.category}</Text>
            </View>
          </View>
        </View>
      </ImageBackground>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.description}>{event.description || 'Sem descricao detalhada no momento.'}</Text>

        <View style={styles.infoGrid}>
          <View style={styles.infoCard}>
            <Text style={styles.infoLabel}>DATA</Text>
            <Text style={styles.infoValue}>{formatDateBR(event.date)}</Text>
          </View>
          <View style={styles.infoCard}>
            <Text style={styles.infoLabel}>HORARIO</Text>
            <Text style={styles.infoValue}>{event.time}</Text>
          </View>
          <View style={styles.infoCard}>
            <Text style={styles.infoLabel}>LOCAL</Text>
            <Text style={styles.infoValue}>{event.location}</Text>
          </View>
          <View style={styles.infoCard}>
            <Text style={styles.infoLabel}>ORGANIZADOR</Text>
            <Text style={styles.infoValue}>{event.organizer ?? 'FACENS Connect'}</Text>
          </View>
        </View>

        <View style={styles.vagasBox}>
          <View style={styles.vagasHeader}>
            <Text style={styles.vagasLabel}>Vagas disponiveis</Text>
            <Text style={styles.vagasValue}>{event.spots_remaining}/{event.spots}</Text>
          </View>
          <View style={styles.vagasBarTrack}>
            <View style={[styles.vagasBarFill, { width: `${Math.max(0, ((event.spots - event.spots_remaining) / Math.max(1, event.spots)) * 100)}%` }]} />
          </View>
        </View>

        {showPresenceCard ? (
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Confirme sua presença</Text>
            <Text style={styles.confirmText}>Seu evento está próximo. Confirme sua presença para seguir com o registro.</Text>
            <Text style={styles.confirmText}>Evento: {event.title}</Text>

            <View style={styles.confirmActions}>
              <Pressable style={styles.confirmCancelBtn} onPress={() => setShowPresenceCard(false)}>
                <Text style={styles.confirmCancelText}>Depois</Text>
              </Pressable>
              <Pressable style={styles.confirmSubmitBtn} onPress={handleConfirmPresence}>
                <Text style={styles.confirmSubmitText}>Confirmar presença</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {showConfirmCard ? (
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Confirme sua inscricao</Text>
            <Text style={styles.confirmText}>Nome: {profileData?.display_name ?? 'Nao informado'}</Text>
            <Text style={styles.confirmText}>Email: {sessionEmail}</Text>
            <Text style={styles.confirmText}>Curso: {profileData?.course ?? 'Nao informado'}</Text>
            <Text style={styles.confirmText}>RA: {profileData?.ra ?? 'Nao informado'}</Text>

            <View style={styles.confirmActions}>
              <Pressable style={styles.confirmCancelBtn} onPress={() => setShowConfirmCard(false)}>
                <Text style={styles.confirmCancelText}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.confirmSubmitBtn} onPress={confirmRegistration}>
                {submittingRegistration ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.confirmSubmitText}>Confirmar</Text>
                )}
              </Pressable>
            </View>
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.bottomBar}>
        {canManageRegistration ? (
          <Pressable
            style={isRegistered ? styles.cancelBtn : styles.registerBtn}
            onPress={toggleRegistration}
            disabled={!sessionEmail}>
            <Text style={isRegistered ? styles.cancelBtnText : styles.registerBtnText}>
              {isRegistered ? 'Cancelar inscricao' : 'Inscrever-se'}
            </Text>
          </Pressable>
        ) : null}
        <View style={styles.rowActions}>
          <Pressable style={styles.heartAction} onPress={toggleFavorite}>
            <Ionicons name={isFavorite ? 'heart' : 'heart-outline'} size={22} color={isFavorite ? '#ef4444' : '#667085'} />
          </Pressable>
          <Pressable style={styles.ghostAction} onPress={handleShare}>
            <Text style={styles.ghostActionText}>Compartilhar</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f7f9fe',
  },
  containerCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f7f9fe',
    gap: 10,
  },
  notFound: {
    color: '#475467',
  },
  backBtn: {
    backgroundColor: '#101828',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  backBtnText: {
    color: '#fff',
    fontWeight: '700',
  },
  headerImage: {
    height: 220,
  },
  headerImageStyle: {},
  headerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(11,18,32,0.35)',
    padding: 14,
    justifyContent: 'flex-start',
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerBackBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBackText: {
    color: '#374151',
    fontSize: 20,
    fontWeight: '700',
  },
  content: {
    padding: 16,
    gap: 12,
  },
  title: {
    fontSize: 23,
    lineHeight: 28,
    fontWeight: '800',
    color: '#1f2937',
  },
  description: {
    color: '#667085',
    fontSize: 14,
    lineHeight: 22,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  infoCard: {
    width: '48%',
    borderRadius: 14,
    backgroundColor: '#eef2f8',
    padding: 12,
  },
  infoLabel: {
    color: '#667085',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    fontWeight: '700',
  },
  infoValue: {
    color: '#1f2937',
    fontSize: 17,
    marginTop: 3,
    fontWeight: '600',
  },
  vagasBox: {
    backgroundColor: '#eef2f8',
    borderRadius: 14,
    padding: 12,
    gap: 8,
    marginTop: 2,
  },
  vagasHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  vagasLabel: {
    color: '#1f2937',
    fontSize: 14,
    fontWeight: '600',
  },
  vagasValue: {
    color: '#1f2937',
    fontSize: 14,
    fontWeight: '700',
  },
  vagasBarTrack: {
    height: 8,
    backgroundColor: '#d9dee9',
    borderRadius: 999,
    overflow: 'hidden',
  },
  vagasBarFill: {
    height: '100%',
    backgroundColor: '#10b981',
    borderRadius: 999,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  badgeText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 11,
  },
  bottomBar: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 28,
    backgroundColor: '#f7f9fe',
    gap: 10,
  },
  registerBtn: {
    borderRadius: 14,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    paddingVertical: 14,
  },
  registerBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  cancelBtn: {
    borderRadius: 14,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    alignItems: 'center',
    paddingVertical: 14,
  },
  cancelBtnText: {
    color: '#dc2626',
    fontSize: 16,
    fontWeight: '700',
  },
  rowActions: {
    flexDirection: 'row',
    gap: 8,
  },
  ghostAction: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d0d5dd',
    paddingVertical: 9,
    alignItems: 'center',
  },
  heartAction: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d0d5dd',
    paddingVertical: 9,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostActionText: {
    color: '#344054',
    fontWeight: '600',
    fontSize: 13,
  },
  confirmCard: {
    borderWidth: 1,
    borderColor: '#c6d8f8',
    borderRadius: 14,
    backgroundColor: '#eff5ff',
    padding: 14,
    gap: 5,
  },
  confirmTitle: {
    color: '#0f3b99',
    fontWeight: '800',
    fontSize: 16,
    marginBottom: 2,
  },
  confirmText: {
    color: '#284a7d',
    fontSize: 13,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  confirmCancelBtn: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#9db6e5',
    alignItems: 'center',
    paddingVertical: 11,
    backgroundColor: '#fff',
  },
  confirmCancelText: {
    color: '#31537d',
    fontWeight: '700',
  },
  confirmSubmitBtn: {
    flex: 1,
    borderRadius: 12,
    alignItems: 'center',
    paddingVertical: 11,
    backgroundColor: '#2463eb',
  },
  confirmSubmitText: {
    color: '#fff',
    fontWeight: '700',
  },
});
