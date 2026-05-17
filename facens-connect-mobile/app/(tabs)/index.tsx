import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ImageBackground,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  Platform,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { AnimatedCard } from '@/components/animated-card';
import type { MobileEvent } from '@/components/event-detail-modal';
import { FACENS_COURSES } from '@/constants/facensCourses';
import { categoryColors, categoryLabels } from '@/constants/eventCategories';
import { isAdminEmail } from '@/lib/auth';
import { ensureEventExistsForRegistration, loadDeletedEventFingerprints, mergeWithSeedEvents, prunePastEvents } from '@/lib/events';
import { supabase } from '@/lib/supabase';

type AccountType = 'student' | 'staff';

const MONTH_LABELS_UPPER = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

function parseEventDateParts(date: string) {
  const parsed = new Date(`${date}T12:00:00`);
  return {
    month: MONTH_LABELS_UPPER[parsed.getMonth()] ?? '',
    day: String(parsed.getDate()).padStart(2, '0'),
  };
}

function formatDateBR(date: string) {
  const [year, month, day] = date.split('-');
  if (!year || !month || !day) return date;
  return `${day}/${month}/${year}`;
}

function formatTimeHHMM(time: string) {
  if (!time) return time;
  return time.slice(0, 5);
}

function BrandMark() {
  return (
    <LinearGradient colors={['#0f3b99', '#2463eb', '#06b6d4']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.brandBadge}>
      <Text style={styles.brandBadgeText}>FC</Text>
      <View style={styles.brandAccent} />
    </LinearGradient>
  );
}

export default function HomeScreen() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [course, setCourse] = useState('');
  const [ra, setRa] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('student');
  const [coursePickerOpen, setCoursePickerOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [events, setEvents] = useState<MobileEvent[]>([]);
  const [registeredIds, setRegisteredIds] = useState<Set<string>>(new Set());
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedEvent, setSelectedEvent] = useState<MobileEvent | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [registrationLoading, setRegistrationLoading] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [profileFullName, setProfileFullName] = useState('');
  const [profileCourse, setProfileCourse] = useState('');
  const [profileRa, setProfileRa] = useState('');
  const [sessionAccountType, setSessionAccountType] = useState<AccountType>('student');

  const fetchEvents = useCallback(async () => {
    try {
      await prunePastEvents();
      const deletedFingerprints = await loadDeletedEventFingerprints();

      const { data } = await supabase
        .from('events')
        .select('id,title,description,date,time,location,category,image,organizer,spots,spots_remaining,is_featured')
        .order('date', { ascending: true })
        .limit(60);

      setEvents(mergeWithSeedEvents((data ?? []) as never[], deletedFingerprints));
    } catch {
      const deletedFingerprints = await loadDeletedEventFingerprints();
      setEvents(mergeWithSeedEvents([], deletedFingerprints));
    }
  }, []);

  const fetchRegistrations = useCallback(async () => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user?.id;

      if (!userId) {
        setRegisteredIds(new Set());
        setFavoriteIds(new Set());
        return;
      }

      const [{ data }, { data: favData }] = await Promise.all([
        supabase.from('event_registrations').select('event_id').eq('user_id', userId),
        supabase.from('event_favorites').select('event_id').eq('user_id', userId),
      ]);

      setRegisteredIds(new Set((data ?? []).map((item) => item.event_id)));
      setFavoriteIds(new Set((favData ?? []).map((item) => item.event_id)));
    } catch {
      setRegisteredIds(new Set());
      setFavoriteIds(new Set());
    }
  }, []);

  const loadSession = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession();
      setSessionEmail(data.session?.user?.email ?? null);
    } catch {
      setSessionEmail(null);
    }
  }, []);

  const loadProfile = useCallback(async () => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user?.id;
      const userEmail = sessionData.session?.user?.email;

      if (!userId) {
        setProfileFullName('');
        setProfileCourse('');
        setProfileRa('');
        setSessionAccountType('student');
        return;
      }

      const { data } = await supabase
        .from('profiles')
        .select('display_name,course,ra,account_type')
        .eq('user_id', userId)
        .maybeSingle();

      const fallbackName = (userEmail ?? '').split('@')[0];
      setProfileFullName(data?.display_name ?? fallbackName);
      setProfileCourse(data?.course ?? '');
      setProfileRa(data?.ra ?? '');
      setSessionAccountType(data?.account_type === 'staff' ? 'staff' : 'student');
    } catch {
      setProfileFullName('');
      setProfileCourse('');
      setProfileRa('');
      setSessionAccountType('student');
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([fetchEvents(), fetchRegistrations(), loadSession(), loadProfile()]);
    setRefreshing(false);
  }, [fetchEvents, fetchRegistrations, loadProfile, loadSession]);

  useEffect(() => {
    void refreshAll();

    const { data: authSubscription } = supabase.auth.onAuthStateChange(() => {
      void refreshAll();
    });

    return () => {
      authSubscription.subscription.unsubscribe();
    };
  }, [refreshAll]);

  useFocusEffect(
    useCallback(() => {
      void fetchEvents();
      void fetchRegistrations();
    }, [fetchEvents, fetchRegistrations])
  );

  const handleAuthSubmit = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      alert('Digite seu email.');
      return;
    }

    if (!password) {
      alert('Digite sua senha.');
      return;
    }

    setLoading(true);

    if (!isLogin && !firstName.trim()) {
      setLoading(false);
      alert('Preencha seu nome.');
      return;
    }

    if (!isLogin && !lastName.trim()) {
      setLoading(false);
      alert('Preencha seu sobrenome.');
      return;
    }

    if (!isLogin && accountType === 'student' && !course) {
      setLoading(false);
      alert('Selecione seu curso para concluir o cadastro.');
      return;
    }

    if (isLogin) {
      const { error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
      setLoading(false);
      if (error) {
        if (error.message.toLowerCase().includes('invalid login credentials')) {
          alert('Email ou senha invalidos. Se precisar, use "Esqueci minha senha".');
          return;
        }

        alert(error.message);
      }
      return;
    }

    const fullName = `${firstName.trim()} ${lastName.trim()}`;

    const { error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: {
          display_name: fullName,
          course: accountType === 'student' ? course : 'Administrativo',
          ra: accountType === 'student' ? ra : 'FUNC',
          account_type: accountType,
        },
      },
    });

    setLoading(false);

    if (error) {
      alert(error.message);
      return;
    }

    alert('Conta criada com sucesso! Agora voce pode entrar.');
    setIsLogin(true);
  };

  const handleForgotPassword = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      alert('Digite seu email para redefinir a senha.');
      return;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo: 'facensconnectmobile://',
    });

    if (error) {
      alert('Nao foi possivel enviar o link de recuperacao.');
      return;
    }

    alert('Enviamos as instrucoes para redefinir sua senha no email informado.');
  };

  const categories = useMemo(() => {
    const set = new Set(events.map((event) => event.category));
    return ['all', ...Array.from(set)];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const ordered = [...events].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
    if (categoryFilter === 'all') return ordered;
    return ordered.filter((event) => event.category === categoryFilter);
  }, [categoryFilter, events]);

  const featuredEvents = useMemo(() => events.filter((event) => event.is_featured).slice(0, 3), [events]);

  const upcomingRegisteredCount = useMemo(
    () =>
      events.filter(
        (event) =>
          registeredIds.has(event.id) && new Date(`${event.date}T00:00:00`) >= new Date(new Date().toDateString())
      ).length,
    [events, registeredIds]
  );

  const visibleEvents = useMemo(() => {
    if (categoryFilter !== 'all') return filteredEvents;
    const featuredIds = new Set(featuredEvents.map((event) => event.id));
    return filteredEvents.filter((event) => !featuredIds.has(event.id));
  }, [categoryFilter, featuredEvents, filteredEvents]);

  const greetingName = useMemo(() => {
    const preferred = profileFullName.trim();
    const fromProfile = preferred ? preferred.split(/\s+/)[0] : '';
    if (fromProfile) return fromProfile;

    const base = (sessionEmail ?? '').split('@')[0];
    const sanitized = base.replace(/[._-]+/g, ' ').trim();
    return sanitized ? sanitized.charAt(0).toUpperCase() + sanitized.slice(1) : 'Aluno';
  }, [profileFullName, sessionEmail]);

  const currentDateLabel = useMemo(() => {
    const today = new Date();
    const weekday = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'][today.getDay()] ?? '';
    const month = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'][today.getMonth()] ?? '';
    return `${weekday}, ${String(today.getDate()).padStart(2, '0')} de ${month}`;
  }, []);

  const openEventModal = (event: MobileEvent) => {
    setSelectedEvent(event);
    setConfirmOpen(false);
  };

  const closeEventModal = () => {
    setSelectedEvent(null);
    setConfirmOpen(false);
  };

  const isAdminUser = !!sessionEmail && isAdminEmail(sessionEmail);

  const startRegistration = () => {
    if (!selectedEvent || !sessionEmail) {
      alert('Faca login para se inscrever.');
      return;
    }

    if (sessionAccountType === 'staff') {
      alert('Conta de funcionario pode visualizar e favoritar eventos, mas nao realizar inscricoes.');
      return;
    }

    if (isAdminEmail(sessionEmail)) {
      alert('Conta admin nao pode se inscrever em eventos.');
      return;
    }

    if (registeredIds.has(selectedEvent.id)) {
      alert('Voce ja esta inscrito neste evento.');
      return;
    }

    setConfirmOpen(true);
  };

  const toggleModalFavorite = async () => {
    if (!selectedEvent) return;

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

    if (favoriteIds.has(selectedEvent.id)) {
      await supabase.from('event_favorites').delete().eq('user_id', userId).eq('event_id', selectedEvent.id);
      setFavoriteIds((prev) => { const next = new Set(prev); next.delete(selectedEvent.id); return next; });
      return;
    }

    await supabase.from('event_favorites').insert({ user_id: userId, event_id: selectedEvent.id });
    setFavoriteIds((prev) => new Set(prev).add(selectedEvent.id));
  };

  const handleModalShare = async () => {
    if (!selectedEvent) return;
    await Share.share({
      message: `Participe: ${selectedEvent.title} em ${formatDateBR(selectedEvent.date)} as ${selectedEvent.time}, ${selectedEvent.location}.`,
    });
  };

  const confirmRegistration = async () => {
    if (!selectedEvent) return;

    try {
      setRegistrationLoading(true);
      let { error } = await supabase.rpc('register_for_event', { _event_id: selectedEvent.id });

      if (error?.message?.includes('event_not_found') && selectedEvent.is_seed_only) {
        const ensureResult = await ensureEventExistsForRegistration(selectedEvent);

        if (!ensureResult.ok) {
          alert('Nao foi possivel preparar este evento para inscricao agora.');
          return;
        }

        const retry = await supabase.rpc('register_for_event', { _event_id: selectedEvent.id });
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

      alert('Inscricao concluida com sucesso!');
      setConfirmOpen(false);
      setSelectedEvent(null);
      await refreshAll();
    } catch {
      alert('Nao foi possivel concluir sua inscricao agora. Tente novamente em instantes.');
    } finally {
      setRegistrationLoading(false);
    }
  };

  const cancelRegistration = async () => {
    if (!selectedEvent) return;

    const { error } = await supabase.rpc('cancel_event_registration', { _event_id: selectedEvent.id });

    if (error) {
      alert(error.message);
      return;
    }

    alert('Inscricao cancelada.');
    setSelectedEvent(null);
    await refreshAll();
  };

  if (!sessionEmail) {
    return (
      <SafeAreaView style={styles.authContainer}>
        <LinearGradient colors={['#edf4ff', '#f8fbff', '#f3fbff']} style={styles.authBg} />
        <View style={styles.authOrbPrimary} />
        <View style={styles.authOrbSecondary} />

        <KeyboardAvoidingView
          style={styles.authKeyboardWrap}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 24 : 0}>
          <ScrollView
            contentContainerStyle={styles.authScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.authContent}>
              <AnimatedCard index={0} style={styles.heroWrap}>
                <View style={styles.brandRow}>
                  <BrandMark />
                  <View>
                    <Text style={styles.brandTitle}>FACENS Connect</Text>
                    <Text style={styles.brandKicker}>ACESSO AO CAMPUS</Text>
                  </View>
                </View>
                <Text style={styles.heroTitle}>Seu campus mais vivo no celular</Text>
                <Text style={styles.heroSubtitle}>Agenda, eventos e comunicados com uma experiencia moderna.</Text>
              </AnimatedCard>

              <AnimatedCard index={1} style={styles.authCard}>
                <View style={styles.authTabs}>
                  <Pressable style={isLogin ? styles.authTabActive : styles.authTab} onPress={() => setIsLogin(true)}>
                    <Text style={isLogin ? styles.authTabActiveText : styles.authTabText}>Entrar</Text>
                  </Pressable>
                  <Pressable style={!isLogin ? styles.authTabActive : styles.authTab} onPress={() => setIsLogin(false)}>
                    <Text style={!isLogin ? styles.authTabActiveText : styles.authTabText}>Cadastrar</Text>
                  </Pressable>
                </View>

                <Text style={styles.authTitle}>{isLogin ? 'Acesse sua conta' : 'Crie sua conta'}</Text>
                {isLogin ? (
                  <Text style={styles.authSubtitle}>Entre para acompanhar os eventos do campus.</Text>
                ) : null}

                {!isLogin ? (
                  <>
                    <View style={styles.row}>
                      <Pressable
                        style={accountType === 'student' ? styles.accountTypeActive : styles.accountTypeBtn}
                        onPress={() => {
                          setAccountType('student');
                          if (course === 'Administrativo') setCourse('');
                        }}>
                        <Text style={accountType === 'student' ? styles.accountTypeActiveText : styles.accountTypeText}>
                          Estudante
                        </Text>
                      </Pressable>
                      <Pressable
                        style={accountType === 'staff' ? styles.accountTypeActive : styles.accountTypeBtn}
                        onPress={() => {
                          setAccountType('staff');
                          setCourse('Administrativo');
                        }}>
                        <Text style={accountType === 'staff' ? styles.accountTypeActiveText : styles.accountTypeText}>
                          Funcionario
                        </Text>
                      </Pressable>
                    </View>
                    <Text style={styles.authHelperText}>
                      Funcionarios podem visualizar eventos, locais e horarios, mas nao realizar inscricoes.
                    </Text>

                    <TextInput
                      placeholder="Nome"
                      placeholderTextColor="#98a2b3"
                      value={firstName}
                      onChangeText={setFirstName}
                      style={styles.input}
                    />
                    <TextInput
                      placeholder="Sobrenome"
                      placeholderTextColor="#98a2b3"
                      value={lastName}
                      onChangeText={setLastName}
                      style={styles.input}
                    />
                    {accountType === 'student' ? (
                      <View style={styles.courseBlock}>
                        <Text style={styles.courseLabel}>Curso</Text>
                        <Pressable style={styles.courseDropdown} onPress={() => setCoursePickerOpen(true)}>
                          <Text style={course ? styles.courseDropdownText : styles.courseDropdownPlaceholder}>
                            {course || 'Selecione seu curso'}
                          </Text>
                          <Text style={styles.courseDropdownArrow}>▼</Text>
                        </Pressable>
                        <Modal visible={coursePickerOpen} animationType="slide" transparent onRequestClose={() => setCoursePickerOpen(false)}>
                          <View style={styles.coursePickerOverlay}>
                            <View style={styles.coursePickerSheet}>
                              <View style={styles.coursePickerHeader}>
                                <Text style={styles.coursePickerTitle}>Selecione seu curso</Text>
                                <Pressable onPress={() => setCoursePickerOpen(false)}>
                                  <Text style={styles.coursePickerClose}>Fechar</Text>
                                </Pressable>
                              </View>
                              <ScrollView style={styles.coursePickerList}>
                                {FACENS_COURSES.map((courseOption) => {
                                  const active = course === courseOption;
                                  return (
                                    <Pressable
                                      key={courseOption}
                                      style={[styles.coursePickerItem, active && styles.coursePickerItemActive]}
                                      onPress={() => { setCourse(courseOption); setCoursePickerOpen(false); }}>
                                      <Text style={active ? styles.coursePickerItemActiveText : styles.coursePickerItemText}>{courseOption}</Text>
                                      {active ? <Text style={styles.coursePickerCheck}>✓</Text> : null}
                                    </Pressable>
                                  );
                                })}
                              </ScrollView>
                            </View>
                          </View>
                        </Modal>
                      </View>
                    ) : (
                      <View style={styles.staffPill}>
                        <Text style={styles.staffPillText}>Funcionario FACENS (perfil administrativo)</Text>
                      </View>
                    )}
                    {accountType === 'student' ? (
                      <TextInput placeholder="RA" placeholderTextColor="#98a2b3" value={ra} onChangeText={setRa} style={styles.input} />
                    ) : null}
                  </>
                ) : null}

                <TextInput
                  placeholder="Email"
                  placeholderTextColor="#98a2b3"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  autoComplete="email"
                  textContentType="emailAddress"
                  value={email}
                  onChangeText={setEmail}
                  style={styles.input}
                />
                <View style={styles.passwordWrap}>
                  <TextInput
                    placeholder="Senha"
                    placeholderTextColor="#98a2b3"
                    autoCapitalize="none"
                    autoCorrect={false}
                    secureTextEntry={!showPassword}
                    textContentType="password"
                    value={password}
                    onChangeText={setPassword}
                    style={[styles.input, styles.passwordInput]}
                  />
                  <Pressable
                    onPress={() => setShowPassword((current) => !current)}
                    style={styles.passwordToggle}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Ocultar senha' : 'Mostrar senha'}>
                    <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color="#667085" />
                  </Pressable>
                </View>

                <Pressable style={styles.primaryBtn} onPress={handleAuthSubmit}>
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryBtnText}>{isLogin ? 'Entrar' : 'Cadastrar'}</Text>
                  )}
                </Pressable>

                {isLogin ? (
                  <Pressable style={styles.ghostAction} onPress={handleForgotPassword}>
                    <Text style={styles.ghostActionText}>Esqueci minha senha</Text>
                  </Pressable>
                ) : null}
              </AnimatedCard>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={visibleEvents}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshAll} />}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <>
            <AnimatedCard index={0} style={styles.card}>
              <Text style={styles.dateKicker}>{currentDateLabel}</Text>
              <Text style={styles.greetingTitle}>Olá, {greetingName}</Text>
              <Text style={styles.info}>
                {isAdminUser
                  ? 'Acesse a aba de gestão para criar e manter eventos.'
                  : 'Acompanhe os eventos do campus.'}
              </Text>
            </AnimatedCard>

            {featuredEvents.length > 0 ? (
              <AnimatedCard index={1}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Eventos em destaque</Text>
                </View>
                <FlatList
                  horizontal
                  data={featuredEvents}
                  keyExtractor={(item) => item.id}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.featuredList}
                  renderItem={({ item }) => {
                    const categoryColor = categoryColors[item.category] ?? '#2463eb';
                    const soldOut = item.spots_remaining <= 0;
                    return (
                      <Pressable style={styles.featuredCard} onPress={() => openEventModal(item)}>
                        <ImageBackground source={{ uri: item.image ?? 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?q=80&w=1200&auto=format&fit=crop' }} imageStyle={styles.featuredImage} style={styles.featuredImageWrap}>
                          <View style={styles.featuredOverlay}>
                            <View style={styles.featuredBadgeRow}>
                              <View style={[styles.badge, { backgroundColor: categoryColor }]}>
                                <Text style={styles.badgeText}>{categoryLabels[item.category] ?? item.category}</Text>
                              </View>
                              <View style={styles.featuredStarBadge}>
                                <Text style={styles.featuredStarText}>Destaque</Text>
                              </View>
                              {soldOut ? (
                                <View style={styles.soldOutBadge}>
                                  <Text style={styles.soldOutBadgeText}>Esgotado</Text>
                                </View>
                              ) : null}
                            </View>
                            <Text style={styles.featuredTitle} numberOfLines={2}>{item.title}</Text>
                            <Text style={styles.featuredMeta}>{formatDateBR(item.date)} as {formatTimeHHMM(item.time)}</Text>
                            <Text style={styles.featuredMeta}>{item.location}</Text>
                            <View style={styles.featuredFooter}>
                              <Text style={styles.featuredSpots}>{soldOut ? 'Sem vagas' : `${item.spots_remaining} vagas disponiveis`}</Text>
                              <View style={styles.featuredCta}>
                                <Text style={styles.featuredCtaText}>Ver evento</Text>
                              </View>
                            </View>
                          </View>
                        </ImageBackground>
                      </Pressable>
                    );
                  }}
                />
              </AnimatedCard>
            ) : null}

            <AnimatedCard index={2} style={styles.cardShell}>
              <FlatList
                horizontal
                data={categories}
                keyExtractor={(item) => item}
                showsHorizontalScrollIndicator={false}
                renderItem={({ item }) => {
                  const active = categoryFilter === item;
                  const label = item === 'all' ? 'Todos' : (categoryLabels[item] ?? item);
                  const chipColor = item === 'all' ? '#101828' : (categoryColors[item] ?? '#101828');
                  return (
                    <Pressable
                      onPress={() => setCategoryFilter(item)}
                      style={[
                        styles.categoryChip,
                        active && { backgroundColor: chipColor },
                      ]}>
                      <Text style={active ? styles.categoryChipActiveText : styles.categoryChipText}>{label}</Text>
                    </Pressable>
                  );
                }}
                contentContainerStyle={styles.categoriesWrap}
              />
            </AnimatedCard>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Proximos eventos</Text>
              <Text style={styles.sectionCount}>({visibleEvents.length})</Text>
            </View>
          </>
        }
        renderItem={({ item, index }) => {
          const categoryColor = categoryColors[item.category] ?? '#2463eb';
          const dateParts = parseEventDateParts(item.date);
          const soldOut = item.spots_remaining <= 0;
          const almostFull = !soldOut && item.spots_remaining <= 5;

          return (
            <AnimatedCard index={index + 3} style={styles.listEventCard}>
              <Pressable onPress={() => openEventModal(item)}>
                <View style={styles.listImageWrap}>
                  <ImageBackground
                    source={{ uri: item.image ?? 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?q=80&w=1200&auto=format&fit=crop' }}
                    imageStyle={styles.listImage}
                    style={styles.listImageBg}>
                    <View style={styles.listImageOverlay}>
                      <View style={[styles.badge, { backgroundColor: categoryColor }]}>
                        <Text style={styles.badgeText}>{categoryLabels[item.category] ?? item.category}</Text>
                      </View>
                      {soldOut || almostFull ? (
                        <View style={soldOut ? styles.capacityBadgeSoldOut : styles.capacityBadge}>
                          <Text style={soldOut ? styles.capacityBadgeSoldOutText : styles.capacityBadgeText}>{soldOut ? 'Esgotado' : 'Ultimas vagas'}</Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={styles.dateBadgeCard}>
                      <Text style={styles.dateBadgeWeekday}>{dateParts.month}</Text>
                      <Text style={styles.dateBadgeDay}>{dateParts.day}</Text>
                    </View>
                  </ImageBackground>
                </View>

                <View style={styles.listCardBody}>
                  <Text style={styles.listCardTitle}>{item.title}</Text>
                  <Text style={styles.listCardMeta}>{formatTimeHHMM(item.time)}</Text>
                  <Text style={styles.listCardMeta}>{item.location}</Text>
                  <View style={styles.listCardFooter}>
                    <Text style={styles.listCardSpots}>{soldOut ? 'Sem vagas' : `${item.spots_remaining} vagas`}</Text>
                    <Text style={styles.listCardLink}>Ver detalhes</Text>
                  </View>
                </View>
              </Pressable>
            </AnimatedCard>
          );
        }}
        ListEmptyComponent={<Text style={styles.emptyState}>Nenhum evento encontrado.</Text>}
        initialNumToRender={5}
        maxToRenderPerBatch={5}
        windowSize={7}
        removeClippedSubviews
      />

      <Modal visible={!!selectedEvent} animationType="slide" transparent onRequestClose={closeEventModal}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            {selectedEvent ? (
              <>
                <ImageBackground source={{ uri: selectedEvent.image ?? 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?q=80&w=1200&auto=format&fit=crop' }} style={styles.modalImage} imageStyle={styles.modalImageStyle}>
                  <View style={styles.modalTopRow}>
                    <View style={[styles.badge, { backgroundColor: categoryColors[selectedEvent.category] ?? '#2463eb' }]}>
                      <Text style={styles.badgeText}>{categoryLabels[selectedEvent.category] ?? selectedEvent.category}</Text>
                    </View>
                    <Pressable style={styles.modalCloseBtn} onPress={closeEventModal}>
                      <Text style={styles.modalCloseText}>x</Text>
                    </Pressable>
                  </View>
                </ImageBackground>

                <ScrollView contentContainerStyle={styles.modalBody}>
                  <Text style={styles.modalTitle}>{selectedEvent.title}</Text>
                  <Text style={styles.modalDescription}>{selectedEvent.description}</Text>

                  <View style={styles.modalInfoGrid}>
                    <View style={styles.modalInfoCard}>
                      <Text style={styles.modalInfoLabel}>DATA</Text>
                      <Text style={styles.modalInfoValue}>{formatDateBR(selectedEvent.date)}</Text>
                    </View>
                    <View style={styles.modalInfoCard}>
                      <Text style={styles.modalInfoLabel}>HORARIO</Text>
                      <Text style={styles.modalInfoValue}>{formatTimeHHMM(selectedEvent.time)}</Text>
                    </View>
                    <View style={styles.modalInfoCard}>
                      <Text style={styles.modalInfoLabel}>LOCAL</Text>
                      <Text style={styles.modalInfoValue}>{selectedEvent.location}</Text>
                    </View>
                    <View style={styles.modalInfoCard}>
                      <Text style={styles.modalInfoLabel}>ORGANIZADOR</Text>
                      <Text style={styles.modalInfoValue}>{selectedEvent.organizer ?? 'FACENS Connect'}</Text>
                    </View>
                  </View>

                  <View style={styles.vagasBox}>
                    <View style={styles.vagasHeader}>
                      <Text style={styles.vagasLabel}>Vagas disponiveis</Text>
                      <Text style={styles.vagasValue}>{selectedEvent.spots_remaining}/{selectedEvent.spots}</Text>
                    </View>
                    <View style={styles.vagasBarTrack}>
                      <View style={[styles.vagasBarFill, { width: `${Math.max(0, ((selectedEvent.spots - selectedEvent.spots_remaining) / Math.max(1, selectedEvent.spots)) * 100)}%` }]} />
                    </View>
                  </View>

                  {confirmOpen ? (
                    <View style={styles.modalConfirmCard}>
                      <Text style={styles.modalConfirmHeading}>Confirmar inscricao</Text>
                      <Text style={styles.modalConfirmSubtext}>Revise seus dados antes de concluir.</Text>
                      <Text style={styles.modalConfirmLabel}>Nome completo</Text>
                      <TextInput style={styles.modalConfirmInput} value={profileFullName} onChangeText={setProfileFullName} />
                      <Text style={styles.modalConfirmLabel}>Curso</Text>
                      <TextInput style={styles.modalConfirmInput} value={profileCourse} onChangeText={setProfileCourse} />
                      <Text style={styles.modalConfirmLabel}>RA</Text>
                      <TextInput style={styles.modalConfirmInput} value={profileRa} onChangeText={setProfileRa} />
                      <View style={styles.modalConfirmButtons}>
                        <Pressable style={styles.modalConfirmCancelBtn} onPress={() => setConfirmOpen(false)}>
                          <Text style={styles.modalConfirmCancelText}>Cancelar</Text>
                        </Pressable>
                        <Pressable style={styles.modalConfirmDoneBtn} onPress={confirmRegistration}>
                          {registrationLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalConfirmDoneText}>Concluir</Text>}
                        </Pressable>
                      </View>
                    </View>
                  ) : null}

                </ScrollView>

                <View style={styles.modalButtonWrap}>
                  {!isAdminUser && sessionAccountType !== 'staff' ? (
                    <Pressable
                      style={[
                        styles.modalRegisterBtn,
                        registeredIds.has(selectedEvent.id) && styles.modalCancelBtn,
                      ]}
                      onPress={registeredIds.has(selectedEvent.id) ? cancelRegistration : startRegistration}>
                      <Text style={[
                        styles.modalRegisterText,
                        registeredIds.has(selectedEvent.id) && styles.modalCancelText,
                      ]}>
                        {registeredIds.has(selectedEvent.id) ? 'Cancelar inscricao' : 'Inscrever-se'}
                      </Text>
                    </Pressable>
                  ) : null}
                  {!isAdminUser ? (
                    <View style={styles.modalRowActions}>
                      <Pressable style={styles.modalHeartAction} onPress={toggleModalFavorite}>
                        <Ionicons
                          name={favoriteIds.has(selectedEvent.id) ? 'heart' : 'heart-outline'}
                          size={22}
                          color={favoriteIds.has(selectedEvent.id) ? '#ef4444' : '#667085'}
                        />
                      </Pressable>
                      <Pressable style={styles.modalGhostAction} onPress={handleModalShare}>
                        <Text style={styles.modalGhostActionText}>Compartilhar</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  authContainer: {
    flex: 1,
    backgroundColor: '#f2f7ff',
  },
  authBg: {
    ...StyleSheet.absoluteFillObject,
  },
  authOrbPrimary: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 120,
    backgroundColor: 'rgba(36,99,235,0.12)',
    top: -80,
    right: -60,
  },
  authOrbSecondary: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 100,
    backgroundColor: 'rgba(6,182,212,0.12)',
    bottom: 70,
    left: -60,
  },
  authContent: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 16,
  },
  authKeyboardWrap: {
    flex: 1,
  },
  authScrollContent: {
    flexGrow: 1,
    paddingBottom: 28,
  },
  heroWrap: {
    backgroundColor: '#fff',
    borderRadius: 22,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#d7e6ff',
    shadowColor: '#2463eb',
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 2,
  },
  brandBadge: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  brandBadgeText: {
    color: '#fff',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  brandAccent: {
    position: 'absolute',
    right: -9,
    bottom: -10,
    width: 26,
    height: 26,
    borderRadius: 16,
    backgroundColor: 'rgba(245,158,11,0.95)',
  },
  brandTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: '#0f2e6e',
  },
  brandKicker: {
    color: '#2b4f95',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginTop: 3,
  },
  heroTitle: {
    color: '#102a5c',
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 27,
  },
  heroSubtitle: {
    color: '#47608f',
    fontSize: 15,
    marginTop: 5,
    lineHeight: 22,
  },
  authCard: {
    backgroundColor: '#fff',
    borderRadius: 22,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#d7e6ff',
    shadowColor: '#0f2e6e',
    shadowOpacity: 0.09,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 7,
  },
  authTitle: {
    fontSize: 31,
    fontWeight: '800',
    color: '#0f2e6e',
  },
  authSubtitle: {
    color: '#47608f',
    fontSize: 16,
    lineHeight: 24,
  },
  authHelperText: {
    color: '#3b66a8',
    fontSize: 14,
    lineHeight: 20,
    marginTop: -1,
  },
  container: {
    flex: 1,
    backgroundColor: '#eef1f6',
  },
  cardShell: {
    marginTop: 2,
  },
  hero: {
    marginHorizontal: 14,
    marginTop: 8,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  listContent: {
    paddingHorizontal: 14,
    paddingBottom: 28,
    gap: 20,
    paddingTop: 8,
  },
  adminCreateBtn: {
    marginTop: 12,
    alignSelf: 'flex-start',
    backgroundColor: '#b45309',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  adminCreateBtnText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 13,
  },
  dateKicker: {
    fontSize: 11,
    letterSpacing: 1.7,
    textTransform: 'uppercase',
    color: '#7b879c',
    fontWeight: '700',
  },
  greetingTitle: {
    marginTop: 6,
    fontSize: 40,
    fontWeight: '800',
    color: '#1f2937',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 18,
    gap: 10,
    borderWidth: 1,
    borderColor: '#e3e8f1',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    marginBottom: 2,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#101828',
  },
  sectionCount: {
    color: '#667085',
    fontSize: 14,
  },
  info: {
    fontSize: 15,
    color: '#344054',
  },
  featuredList: {
    gap: 12,
    paddingBottom: 6,
  },
  featuredCard: {
    width: 286,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#dfe6f1',
  },
  featuredImageWrap: {
    height: 250,
  },
  featuredImage: {
    borderRadius: 28,
  },
  featuredOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(11,18,32,0.46)',
    padding: 16,
    paddingTop: 34,
  },
  featuredBadgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  featuredStarBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(37,99,235,0.95)',
  },
  featuredStarText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  featuredTitle: {
    color: '#fff',
    fontSize: 21,
    lineHeight: 27,
    fontWeight: '800',
  },
  featuredMeta: {
    color: 'rgba(255,255,255,0.84)',
    fontSize: 13,
    marginTop: 5,
  },
  featuredFooter: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  featuredSpots: {
    color: 'rgba(255,255,255,0.86)',
    fontSize: 13,
    flex: 1,
  },
  featuredCta: {
    borderRadius: 999,
    backgroundColor: '#2563eb',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  featuredCtaText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  soldOutBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: 'rgba(17,24,39,0.78)',
    borderWidth: 1,
    borderColor: 'rgba(229,231,235,0.35)',
  },
  soldOutBadgeText: {
    color: '#e5e7eb',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#c6d8f8',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 17,
    backgroundColor: '#fff',
    color: '#1f2937',
  },
  passwordWrap: {
    position: 'relative',
  },
  passwordInput: {
    paddingRight: 46,
  },
  passwordToggle: {
    position: 'absolute',
    right: 12,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtn: {
    marginTop: 6,
    backgroundColor: '#2463eb',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 19,
  },
  outlineBtn: {
    marginTop: 8,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#d0d5dd',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  outlineBtnText: {
    color: '#344054',
    fontWeight: '700',
    fontSize: 13,
  },
  listEventCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#dce4ef',
    shadowColor: '#98a2b3',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  listImageWrap: {
    position: 'relative',
  },
  listImageBg: {
    height: 150,
  },
  listImage: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  listImageOverlay: {
    position: 'absolute',
    left: 10,
    top: 10,
    flexDirection: 'row',
    gap: 6,
  },
  capacityBadge: {
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  capacityBadgeText: {
    color: '#344054',
    fontSize: 11,
    fontWeight: '700',
  },
  capacityBadgeSoldOut: {
    backgroundColor: 'rgba(17,24,39,0.84)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(229,231,235,0.35)',
  },
  capacityBadgeSoldOutText: {
    color: '#e5e7eb',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  dateBadgeCard: {
    position: 'absolute',
    right: 10,
    top: 10,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    alignItems: 'center',
    minWidth: 58,
  },
  dateBadgeWeekday: {
    color: '#6b7280',
    fontSize: 10,
    fontWeight: '700',
  },
  dateBadgeDay: {
    color: '#111827',
    fontSize: 22,
    fontWeight: '800',
    marginTop: 1,
  },
  listCardBody: {
    padding: 14,
    gap: 6,
  },
  listCardTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    color: '#1f2937',
  },
  listCardMeta: {
    fontSize: 13,
    color: '#667085',
  },
  listCardFooter: {
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  listCardSpots: {
    color: '#667085',
    fontSize: 12,
  },
  listCardLink: {
    color: '#2563eb',
    fontWeight: '600',
    fontSize: 12,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  badgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  categoriesWrap: {
    gap: 8,
  },
  categoryChip: {
    backgroundColor: '#f2f4f7',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  categoryChipText: {
    color: '#344054',
    fontWeight: '600',
    fontSize: 12,
  },
  categoryChipActiveText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },
  authTabs: {
    flexDirection: 'row',
    backgroundColor: '#eef4ff',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  authTab: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
    borderRadius: 10,
  },
  authTabActive: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: '#fff',
  },
  authTabText: {
    color: '#5f75a1',
    fontWeight: '600',
    fontSize: 16,
  },
  authTabActiveText: {
    color: '#0f2e6e',
    fontWeight: '800',
    fontSize: 16,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  courseBlock: {
    gap: 8,
  },
  courseLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#12306a',
  },
  courseDropdown: {
    borderWidth: 1,
    borderColor: '#c6d8f8',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  courseDropdownText: {
    color: '#1f2937',
    fontSize: 16,
    flex: 1,
  },
  courseDropdownPlaceholder: {
    color: '#98a2b3',
    fontSize: 16,
    flex: 1,
  },
  courseDropdownArrow: {
    color: '#667085',
    fontSize: 12,
    marginLeft: 8,
  },
  coursePickerOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(12,18,32,0.55)',
  },
  coursePickerSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: '70%',
    paddingBottom: 30,
  },
  coursePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  coursePickerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
  },
  coursePickerClose: {
    color: '#2563eb',
    fontWeight: '700',
    fontSize: 16,
  },
  coursePickerList: {
    paddingHorizontal: 8,
  },
  coursePickerItem: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  coursePickerItemActive: {
    backgroundColor: '#eef4ff',
  },
  coursePickerItemText: {
    color: '#344054',
    fontSize: 16,
  },
  coursePickerItemActiveText: {
    color: '#0f3b99',
    fontSize: 16,
    fontWeight: '700',
  },
  coursePickerCheck: {
    color: '#2563eb',
    fontSize: 18,
    fontWeight: '700',
  },
  staffPill: {
    backgroundColor: '#ecf6ff',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#c6d8f8',
  },
  staffPillText: {
    color: '#274c86',
    fontWeight: '600',
    fontSize: 13,
  },
  ghostAction: {
    marginTop: 2,
    paddingVertical: 8,
    alignItems: 'center',
  },
  ghostActionText: {
    color: '#2463eb',
    fontWeight: '700',
    fontSize: 16,
  },
  accountTypeBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#c6d8f8',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  accountTypeActive: {
    flex: 1,
    backgroundColor: '#0f2e6e',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  accountTypeText: {
    color: '#2f4f88',
    fontWeight: '600',
    fontSize: 14,
  },
  accountTypeActiveText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 14,
  },
  emptyState: {
    textAlign: 'center',
    color: '#667085',
    marginTop: 12,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(12,18,32,0.55)',
  },
  modalSheet: {
    backgroundColor: '#f7f9fe',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    overflow: 'hidden',
    maxHeight: '92%',
  },
  modalImage: {
    height: 196,
  },
  modalImageStyle: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
  },
  modalTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    color: '#374151',
    fontSize: 19,
  },
  modalBody: {
    padding: 16,
    gap: 10,
    paddingBottom: 8,
  },
  modalButtonWrap: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 28,
    backgroundColor: '#f7f9fe',
    gap: 10,
  },
  modalRowActions: {
    flexDirection: 'row',
    gap: 8,
  },
  modalHeartAction: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d0d5dd',
    paddingVertical: 9,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalGhostAction: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d0d5dd',
    paddingVertical: 9,
    alignItems: 'center',
  },
  modalGhostActionText: {
    color: '#344054',
    fontWeight: '600',
    fontSize: 13,
  },
  modalConfirmCard: {
    borderWidth: 1,
    borderColor: '#c6d8f8',
    borderRadius: 14,
    backgroundColor: '#eff5ff',
    padding: 14,
    gap: 6,
    marginTop: 6,
  },
  modalConfirmHeading: {
    color: '#0f3b99',
    fontWeight: '800',
    fontSize: 18,
    marginBottom: 2,
  },
  modalConfirmSubtext: {
    color: '#3b66a8',
    fontSize: 13,
    marginBottom: 4,
  },
  modalConfirmLabel: {
    color: '#1f2937',
    fontWeight: '600',
    fontSize: 13,
    marginTop: 4,
  },
  modalConfirmInput: {
    borderWidth: 1,
    borderColor: '#c6d8f8',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#1f2937',
    backgroundColor: '#fff',
  },
  modalConfirmButtons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  modalConfirmCancelBtn: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#9db6e5',
    alignItems: 'center',
    paddingVertical: 11,
    backgroundColor: '#fff',
  },
  modalConfirmCancelText: {
    color: '#31537d',
    fontWeight: '700',
  },
  modalConfirmDoneBtn: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: '#2463eb',
    alignItems: 'center',
    paddingVertical: 11,
  },
  modalConfirmDoneText: {
    color: '#fff',
    fontWeight: '700',
  },
  modalAdminCard: {
    borderWidth: 1,
    borderColor: '#f3d4a1',
    borderRadius: 14,
    backgroundColor: '#fff8eb',
    padding: 14,
    gap: 10,
    marginTop: 8,
  },
  modalAdminTitle: {
    color: '#7a4a00',
    fontWeight: '800',
    fontSize: 17,
  },
  modalAdminActions: {
    flexDirection: 'row',
    gap: 10,
  },
  modalAdminBtn: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: '#b45309',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  modalAdminBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  modalAdminGhostBtn: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#d6a96a',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    backgroundColor: '#fff',
  },
  modalAdminGhostBtnText: {
    color: '#7a4a00',
    fontWeight: '700',
    fontSize: 13,
  },
  modalAdminForm: {
    gap: 8,
  },
  modalAdminImageBtn: {
    borderWidth: 1,
    borderColor: '#d6a96a',
    borderRadius: 12,
    backgroundColor: '#fff7e8',
    paddingVertical: 10,
    alignItems: 'center',
  },
  modalAdminImageBtnText: {
    color: '#7a4a00',
    fontWeight: '700',
    fontSize: 13,
  },
  modalAdminPreviewImage: {
    width: '100%',
    height: 160,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#f8fafc',
  },
  modalTitle: {
    fontSize: 23,
    lineHeight: 28,
    fontWeight: '800',
    color: '#1f2937',
  },
  modalDescription: {
    color: '#667085',
    fontSize: 14,
    lineHeight: 22,
  },
  modalInfoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  modalInfoCard: {
    width: '48.5%',
    borderRadius: 14,
    backgroundColor: '#eef2f8',
    padding: 12,
  },
  modalInfoLabel: {
    color: '#667085',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    fontWeight: '700',
  },
  modalInfoValue: {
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
  modalRegisterBtn: {
    borderRadius: 14,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    paddingVertical: 14,
  },
  modalCancelBtn: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  modalRegisterText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  modalCancelText: {
    color: '#dc2626',
  },
});
