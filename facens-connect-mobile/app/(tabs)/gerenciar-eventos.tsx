import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Modal,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { categoryColors, categoryLabels } from '@/constants/eventCategories';
import { isAdminEmail } from '@/lib/auth';
import { ensureEventExistsForRegistration, eventFingerprint, findSeedEventById, forgetDeletedEventFingerprint, loadDeletedEventFingerprints, mergeWithSeedEvents, prunePastEvents, rememberDeletedEventFingerprint } from '@/lib/events';
import { supabase } from '@/lib/supabase';
import type { MobileEvent } from '@/components/event-detail-modal';

const CATEGORY_OPTIONS = Object.keys(categoryLabels);

type EventForm = {
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  category: string;
  organizer: string;
  spots: string;
  image: string;
  isFeatured: boolean;
};

const EMPTY_FORM: EventForm = {
  title: '',
  description: '',
  date: '',
  time: '08:00',
  location: 'Predio A',
  category: 'workshop',
  organizer: 'FACENS Connect',
  spots: '50',
  image: '',
  isFeatured: false,
};

const LOCATION_OPTIONS = [
  'Predio A',
  'Predio B',
  'Predio C',
  'Predio D',
  'Predio E',
  'Predio F',
  'Predio G',
  'Predio H',
  'Predio I',
  'Predio J',
  'Predio K',
  'Predio L',
  'Outro',
];

const TIME_OPTIONS = [
  '08:00',
  '08:30',
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
  '18:00',
  '18:30',
  '19:00',
  '19:30',
  '20:00',
];

type EnrollmentRow = {
  user_id: string;
  display_name: string | null;
  email: string | null;
  course: string | null;
  registered_at?: string | null;
};

type RegistrationRow = {
  user_id: string;
  registered_at: string;
};

type AdminRegistrationRpcRow = {
  user_id: string;
  registered_at: string | null;
  display_name: string | null;
  email: string | null;
  course: string | null;
};

function formatDateBR(date: string) {
  const [year, month, day] = date.split('-');
  if (!year || !month || !day) return date;
  return `${day}/${month}/${year}`;
}

function formatTimeHHMM(time: string) {
  if (!time) return time;
  return time.slice(0, 5);
}

function generateUuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.random() * 16 | 0;
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

function getLocationOptionFromValue(location: string) {
  const normalized = location.trim();
  if (LOCATION_OPTIONS.includes(normalized) && normalized !== 'Outro') {
    return normalized;
  }
  return 'Outro';
}

function buildFakeEnrollments(eventId: string, count: number): EnrollmentRow[] {
  const fakeFirstNames = [
    'Lucas',
    'Marina',
    'Rafael',
    'Beatriz',
    'Caio',
    'Aline',
    'Guilherme',
    'Fernanda',
    'Vinicius',
    'Natalia',
    'Bruno',
    'Isabela',
    'Thiago',
    'Camila',
    'Joao',
    'Larissa',
  ];

  const fakeLastNames = [
    'Oliveira',
    'Santos',
    'Pereira',
    'Costa',
    'Almeida',
    'Ribeiro',
    'Gomes',
    'Carvalho',
    'Lima',
    'Ferreira',
    'Mendes',
    'Barbosa',
    'Araujo',
    'Teixeira',
    'Rocha',
    'Souza',
  ];

  const fakeCourses = [
    'Engenharia de Computacao',
    'Analise e Desenvolvimento de Sistemas',
    'Engenharia Mecanica',
    'Arquitetura e Urbanismo',
    'Design de Produto',
    'Administracao',
    'Engenharia Civil',
    'Engenharia de Producao',
  ];

  return Array.from({ length: count }, (_, index) => {
    const first = fakeFirstNames[index % fakeFirstNames.length];
    const last = fakeLastNames[(index * 3) % fakeLastNames.length];
    const course = fakeCourses[(index * 2) % fakeCourses.length];
    const slug = `${first}.${last}.${index + 1}`.toLowerCase();

    return {
      user_id: `fake-${eventId}-${index + 1}`,
      display_name: `${first} ${last}`,
      email: `${slug}@facens.edu.br`,
      course,
      registered_at: new Date(Date.now() - index * 86_400_000).toISOString(),
    };
  });
}

export default function GerenciarEventosScreen() {
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [events, setEvents] = useState<MobileEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingEnrollments, setLoadingEnrollments] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [form, setForm] = useState<EventForm>(EMPTY_FORM);
  const [pickedImageUri, setPickedImageUri] = useState<string | null>(null);
  const [pickedImageMimeType, setPickedImageMimeType] = useState<string | null>(null);
  const [pickedImageFileName, setPickedImageFileName] = useState<string | null>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [selectedDateForPicker, setSelectedDateForPicker] = useState(() => new Date());
  const [enrollments, setEnrollments] = useState<EnrollmentRow[]>([]);
  const [locationOption, setLocationOption] = useState<string>(EMPTY_FORM.location);
  const [enrollmentsExpanded, setEnrollmentsExpanded] = useState(true);

  const isAdmin = !!sessionEmail && isAdminEmail(sessionEmail);

  const fetchData = useCallback(async () => {
    try {
      await prunePastEvents();
      const deletedFingerprints = await loadDeletedEventFingerprints();

      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user ?? null;

      setSessionEmail(user?.email ?? null);

      const { data } = await supabase
        .from('events')
        .select('id,title,description,date,time,location,category,image,organizer,spots,spots_remaining,is_featured')
        .order('date', { ascending: true })
        .limit(120);

      setEvents(mergeWithSeedEvents((data ?? []) as never[], deletedFingerprints));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void fetchData();
    }, [fetchData])
  );

  const startCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setLocationOption(EMPTY_FORM.location);
    setPickedImageUri(null);
    setPickedImageMimeType(null);
    setPickedImageFileName(null);
    setEnrollments([]);
    setEnrollmentsExpanded(false);
    setComposerOpen(true);
  };

  const closeComposer = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setLocationOption(EMPTY_FORM.location);
    setPickedImageUri(null);
    setPickedImageMimeType(null);
    setPickedImageFileName(null);
    setEnrollments([]);
    setEnrollmentsExpanded(true);
    setComposerOpen(false);
  };

  const startEdit = (event: MobileEvent) => {
    setComposerOpen(true);
    setEditingId(event.id);
    setForm({
      title: event.title,
      description: event.description,
      date: event.date,
      time: event.time,
      location: event.location,
      category: event.category,
      organizer: event.organizer ?? 'FACENS Connect',
      spots: String(event.spots),
      image: event.image ?? '',
      isFeatured: !!event.is_featured,
    });
    setLocationOption(getLocationOptionFromValue(event.location));
    setPickedImageUri(null);
    setPickedImageMimeType(null);
    setPickedImageFileName(null);
    setEnrollments([]);
    setEnrollmentsExpanded(true);
    void loadEnrollments(event);
  };

  const dateLabel = useMemo(() => {
    if (!form.date) return 'Selecionar data';
    return formatDateBR(form.date);
  }, [form.date]);

  const selectedTimeLabel = form.time || 'Selecionar horario';

  const openTimePicker = () => {
    setTimePickerOpen(true);
  };

  const openDatePicker = () => {
    const existing = form.date ? new Date(`${form.date}T12:00:00`) : new Date();
    setSelectedDateForPicker(existing);
    setDatePickerOpen(true);
  };

  const handleDateChange = (_event: unknown, pickedDate?: Date) => {
    if (Platform.OS !== 'android') {
      setDatePickerOpen(false);
    }

    if (!pickedDate) return;

    const year = pickedDate.getFullYear();
    const month = String(pickedDate.getMonth() + 1).padStart(2, '0');
    const day = String(pickedDate.getDate()).padStart(2, '0');
    setForm((current) => ({ ...current, date: `${year}-${month}-${day}` }));

    if (Platform.OS === 'android') {
      setDatePickerOpen(false);
    }
  };

  const loadEnrollments = useCallback(async (event: MobileEvent) => {
    setLoadingEnrollments(true);

    const isSeedEvent = !!findSeedEventById(event.id) || !!event.is_seed_only;

    if (isSeedEvent) {
      const occupiedSpots = Math.max(0, event.spots - event.spots_remaining);
      setEnrollments(buildFakeEnrollments(event.id, occupiedSpots));
      setLoadingEnrollments(false);
      return;
    }

    const { data: adminData, error: adminError } = await supabase.rpc(
      'get_event_registrations_admin',
      { _event_id: event.id }
    );

    if (!adminError && Array.isArray(adminData)) {
      setEnrollments(
        (adminData as AdminRegistrationRpcRow[]).map((row) => ({
          user_id: row.user_id,
          display_name: row.display_name ?? null,
          email: row.email ?? null,
          course: row.course ?? null,
          registered_at: row.registered_at ?? new Date(0).toISOString(),
        }))
      );
      setLoadingEnrollments(false);
      return;
    }

    const { data, error } = await supabase
      .from('event_registrations')
      .select('user_id, registered_at')
      .eq('event_id', event.id.toString())
      .order('registered_at', { ascending: true });

    if (error) {
      setEnrollments([]);
      Alert.alert('Erro ao carregar inscritos', error.message);
      setLoadingEnrollments(false);
      return;
    }

    const rows = (data ?? []) as RegistrationRow[];
    if (rows.length === 0) {
      setEnrollments([]);
      setLoadingEnrollments(false);
      return;
    }

    const userIds = rows.map((row) => row.user_id);
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('user_id, display_name, email, course')
      .in('user_id', userIds);

    if (profilesError) {
      setEnrollments([]);
      Alert.alert('Erro ao carregar inscritos', profilesError.message);
      setLoadingEnrollments(false);
      return;
    }

    const profileMap = new Map((profiles ?? []).map((profile) => [profile.user_id, profile]));
    setEnrollments(
      rows.map((row) => {
        const profile = profileMap.get(row.user_id);
        return {
          user_id: row.user_id,
          display_name: profile?.display_name ?? null,
          email: profile?.email ?? null,
          course: profile?.course ?? null,
          registered_at: row.registered_at,
        };
      })
    );
    setLoadingEnrollments(false);
  }, []);

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permissao necessaria', 'Permita acesso a galeria para selecionar a imagem do evento.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.85,
    });

    if (!result.canceled && result.assets?.length) {
      const pickedAsset = result.assets[0];
      setPickedImageUri(pickedAsset.uri);
      setPickedImageMimeType(pickedAsset.mimeType ?? null);
      setPickedImageFileName(pickedAsset.fileName ?? null);
    }
  };

  const uploadEventImage = async (localUri: string) => {
    const lowerFileName = (pickedImageFileName ?? '').toLowerCase();
    const extMatch = lowerFileName.match(/\.(jpg|jpeg|png|webp)$/) ?? localUri.toLowerCase().match(/\.(jpg|jpeg|png|webp)$/);
    const ext = extMatch?.[1] ?? (pickedImageMimeType === 'image/png' ? 'png' : pickedImageMimeType === 'image/webp' ? 'webp' : 'jpg');
    const mime = pickedImageMimeType ?? (ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
    const fileName = `events/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

    const response = await fetch(localUri);
    const buffer = await response.arrayBuffer();

    const { error } = await supabase.storage
      .from('event-images')
      .upload(fileName, buffer, { contentType: mime, upsert: false });

    if (error) {
      throw error;
    }

    const { data } = supabase.storage.from('event-images').getPublicUrl(fileName);
    return data.publicUrl;
  };

  const saveEvent = async () => {
    if (!sessionEmail || !isAdmin) {
      Alert.alert('Acesso restrito', 'Somente administradores podem criar e editar eventos.');
      return;
    }

    const title = form.title.trim();
    const description = form.description.trim();
    const date = form.date.trim();
    const time = form.time.trim();
    const location = form.location.trim();
    const category = form.category.trim() || 'workshop';
    const organizer = form.organizer.trim() || 'FACENS Connect';
    const spots = Number(form.spots);
    const selectedEvent = editingId ? events.find((event) => event.id === editingId) : null;
    const registeredCount = selectedEvent ? Math.max(0, selectedEvent.spots - selectedEvent.spots_remaining) : 0;
    const spotsRemaining = Math.max(0, spots - registeredCount);

    if (!title || !description || !organizer || !date || !time || !location) {
      Alert.alert('Campos obrigatórios', 'Preencha todos os campos: título, descrição, organizador, data, horário e local.');
      return;
    }

    if (!Number.isFinite(spots) || spots <= 0) {
      Alert.alert('Vagas inválidas', 'Informe um número válido para vagas totais.');
      return;
    }

    if (editingId && spots < registeredCount) {
      Alert.alert('Vagas inválidas', `Vagas totais deve ser no mínimo ${registeredCount} para manter os inscritos atuais.`);
      return;
    }

    setSaving(true);

    await supabase.auth.refreshSession();

    let imageUrl = form.image.trim();
    if (pickedImageUri) {
      try {
        imageUrl = await uploadEventImage(pickedImageUri);
      } catch (error) {
        const rawMessage = error instanceof Error ? error.message : 'Nao foi possivel enviar a imagem. Tente novamente.';
        const isRlsError = rawMessage.toLowerCase().includes('row-level security') || rawMessage.toLowerCase().includes('permission denied');
        const finalMessage = isRlsError
          ? 'Sem permissao para enviar imagem (RLS). Faça login novamente e confirme que as migrations de Storage foram aplicadas no Supabase.'
          : rawMessage;
        Alert.alert('Erro no upload', finalMessage);
        setSaving(false);
        return;
      }
    }

    const payload = {
      title,
      description: description || 'Sem descricao detalhada no momento.',
      date,
      time,
      location,
      category,
      image: imageUrl,
      organizer,
      spots,
      spots_remaining: spotsRemaining,
      is_featured: form.isFeatured,
    };

    try {
      const eventId = editingId ?? generateUuid();
      const { error } = await ensureEventExistsForRegistration({
        id: eventId,
        title: payload.title,
        description: payload.description,
        date: payload.date,
        time: payload.time,
        location: payload.location,
        category: payload.category,
        image: payload.image,
        organizer: payload.organizer,
        spots: payload.spots,
        spots_remaining: payload.spots_remaining,
        is_featured: payload.is_featured,
      });

      if (error) {
        Alert.alert(editingId ? 'Erro ao salvar' : 'Erro ao criar', error.message);
        return;
      }

      setEditingId(null);
      setForm(EMPTY_FORM);
      setLocationOption(EMPTY_FORM.location);
      setPickedImageUri(null);
      setPickedImageMimeType(null);
      setPickedImageFileName(null);
      setComposerOpen(false);
      await fetchData();
      Alert.alert('Sucesso', editingId ? 'Evento atualizado com sucesso.' : 'Evento criado com sucesso.');
    } finally {
      setSaving(false);
    }
  };

  const toggleFeatured = async (event: MobileEvent) => {
    const nextFeatured = !event.is_featured;
    const { error } = await ensureEventExistsForRegistration({
      id: event.id,
      title: event.title,
      description: event.description,
      date: event.date,
      time: event.time,
      location: event.location,
      category: event.category,
      image: event.image ?? '',
      organizer: event.organizer ?? 'FACENS Connect',
      spots: event.spots,
      spots_remaining: event.spots_remaining,
      is_featured: nextFeatured,
    });

    if (error) {
      Alert.alert('Erro', `Nao foi possivel alterar o destaque. ${error.message}`);
      return;
    }

    setEvents((current) => current.map((item) => (item.id === event.id ? { ...item, is_featured: nextFeatured } : item)));
    if (editingId === event.id) {
      setForm((current) => ({ ...current, isFeatured: nextFeatured }));
    }

    await fetchData();
  };

  const deleteEvent = async (event: MobileEvent) => {
    Alert.alert(
      'Excluir evento',
      `Deseja excluir "${event.title}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            const fingerprint = eventFingerprint(event);
            await rememberDeletedEventFingerprint(fingerprint);

            await supabase.from('deleted_events').upsert({
              event_id: event.id,
              event_fingerprint: fingerprint,
              event_title: event.title,
            }, { onConflict: 'event_fingerprint' });

            const { error } = await supabase.from('events').delete().eq('id', event.id);
            if (error) {
              await supabase.from('deleted_events').delete().eq('event_fingerprint', fingerprint);
              await forgetDeletedEventFingerprint(fingerprint);
              Alert.alert('Erro ao excluir', error.message);
              return;
            }

            setEvents((current) => current.filter((item) => item.id !== event.id));
            if (editingId === event.id) {
              closeComposer();
            }
            Alert.alert('Evento excluído', 'O evento foi removido da plataforma.');
          },
        },
      ]
    );
  };

  const categoryBadge = categoryColors[form.category] ?? '#2463eb';
  const imagePreview = pickedImageUri || form.image || null;

  const totalCount = events.length;
  const featuredCount = events.filter((event) => event.is_featured).length;

  if (loading) {
    return (
      <SafeAreaView style={styles.containerCenter}>
        <ActivityIndicator />
        <Text style={styles.centerText}>Carregando eventos...</Text>
      </SafeAreaView>
    );
  }

  if (!isAdmin) {
    return (
      <SafeAreaView style={styles.containerCenter}>
        <Ionicons name="lock-closed-outline" size={28} color="#667085" />
        <Text style={styles.centerTitle}>Acesso restrito</Text>
        <Text style={styles.centerText}>Esta aba é exclusiva para administradores master.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => setRefreshing(true) || void fetchData()} />}
        keyboardShouldPersistTaps="handled">
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View>
              <Text style={styles.heroKicker}>ADMIN MASTER</Text>
              <Text style={styles.heroTitle}>Gerenciamento de eventos</Text>
            </View>
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>MASTER</Text>
            </View>
          </View>
          <Text style={styles.heroText}>Crie, edite, destaque ou exclua eventos.</Text>
          <View style={styles.heroStats}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{totalCount}</Text>
              <Text style={styles.statLabel}>Eventos</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{featuredCount}</Text>
              <Text style={styles.statLabel}>Destaques</Text>
            </View>
          </View>
        </View>

        {!composerOpen ? (
          <Pressable style={styles.createEventBtn} onPress={startCreate}>
            <Ionicons name="add-circle-outline" size={18} color="#fff" />
            <Text style={styles.createEventBtnText}>Criar evento</Text>
          </Pressable>
        ) : null}

        {composerOpen ? (
        <View style={styles.formCard}>
          <View style={styles.formHeader}>
            <View>
              <Text style={styles.formTitle}>{editingId ? 'Editar evento selecionado' : 'Criar novo evento'}</Text>
            </View>
          </View>

          <Text style={styles.label}>Título</Text>
          <TextInput style={styles.input} value={form.title} onChangeText={(value) => setForm((current) => ({ ...current, title: value }))} placeholder="Ex: Oficina de Prototipagem Mobile" />

          <Text style={styles.label}>Descrição</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={form.description}
            onChangeText={(value) => setForm((current) => ({ ...current, description: value }))}
            placeholder="Descreva o evento"
            multiline
          />

          <View style={styles.row2}>
            <View style={styles.flex1}>
              <Text style={styles.label}>Data</Text>
              <Pressable style={styles.selectBtn} onPress={openDatePicker}>
                <Text style={form.date ? styles.selectBtnText : styles.selectBtnPlaceholder}>{dateLabel}</Text>
                <Ionicons name="calendar-outline" size={18} color="#1d4ed8" />
              </Pressable>
            </View>
            <View style={styles.flex1}>
              <Text style={styles.label}>Horário</Text>
              <Pressable style={styles.selectBtn} onPress={openTimePicker}>
                <Text style={styles.selectBtnText}>{selectedTimeLabel}</Text>
                <Ionicons name="time-outline" size={18} color="#1d4ed8" />
              </Pressable>
            </View>
          </View>

          <Text style={styles.label}>Local</Text>
          <View style={styles.categoryWrap}>
            {LOCATION_OPTIONS.map((option) => {
              const active = locationOption === option;
              return (
                <Pressable
                  key={option}
                  style={[styles.categoryChip, active && { backgroundColor: '#1d4ed8', borderColor: '#1d4ed8' }]}
                  onPress={() => {
                    setLocationOption(option);
                    if (option !== 'Outro') {
                      setForm((current) => ({ ...current, location: option }));
                    }
                  }}>
                  <Text style={active ? styles.categoryChipActiveText : styles.categoryChipText}>{option}</Text>
                </Pressable>
              );
            })}
          </View>
          {locationOption === 'Outro' ? (
            <TextInput
              style={styles.input}
              value={form.location}
              onChangeText={(value) => setForm((current) => ({ ...current, location: value }))}
              placeholder="Digite outro local"
            />
          ) : null}

          <Text style={styles.label}>Categoria</Text>
          <View style={styles.categoryWrap}>
            {CATEGORY_OPTIONS.map((category) => {
              const active = form.category === category;
              return (
                <Pressable
                  key={category}
                  style={[styles.categoryChip, active && { backgroundColor: categoryBadge }]}
                  onPress={() => setForm((current) => ({ ...current, category }))}>
                  <Text style={active ? styles.categoryChipActiveText : styles.categoryChipText}>
                    {categoryLabels[category] ?? category}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.label}>Organizador</Text>
          <TextInput style={styles.input} value={form.organizer} onChangeText={(value) => setForm((current) => ({ ...current, organizer: value }))} placeholder="Ex: Coordenação de Extensão" />

          <Text style={styles.label}>Vagas totais</Text>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            value={form.spots}
            onChangeText={(value) => setForm((current) => ({ ...current, spots: value }))}
            placeholder="50"
          />
          {editingId ? <Text style={styles.helperText}>As vagas restantes serao recalculadas automaticamente com base nos inscritos.</Text> : null}

          <Text style={styles.label}>Imagem do evento</Text>
          <Pressable style={styles.imagePickBtn} onPress={pickImage}>
            <Text style={styles.imagePickBtnText}>Selecionar imagem da galeria</Text>
          </Pressable>
          {imagePreview ? <Image source={{ uri: imagePreview }} style={styles.previewImage} /> : <Text style={styles.helperText}>Nenhuma imagem selecionada ainda.</Text>}

          {!editingId ? (
            <View style={styles.featuredRow}>
              <Text style={styles.featuredLabel}>Marcar como destaque</Text>
              <View style={styles.featuredChoiceWrap}>
                <Pressable
                  style={[styles.featuredToggle, form.isFeatured && styles.featuredToggleActive]}
                  onPress={() => setForm((current) => ({ ...current, isFeatured: true }))}>
                  <Text style={form.isFeatured ? styles.featuredToggleTextActive : styles.featuredToggleText}>Sim</Text>
                </Pressable>
                <Pressable
                  style={[styles.featuredToggle, !form.isFeatured && styles.featuredToggleActive]}
                  onPress={() => setForm((current) => ({ ...current, isFeatured: false }))}>
                  <Text style={!form.isFeatured ? styles.featuredToggleTextActive : styles.featuredToggleText}>Nao</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          <View style={styles.actionRow}>
            <Pressable style={styles.primaryBtn} onPress={saveEvent} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>{editingId ? 'Salvar alterações' : 'Criar evento'}</Text>}
            </Pressable>
            {composerOpen ? (
              <Pressable style={styles.ghostBtn} onPress={closeComposer} disabled={saving}>
                <Text style={styles.ghostBtnText}>{editingId ? 'Cancelar alterações' : 'Fechar'}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
        ) : null}

        {editingId ? (
          <View style={styles.formCard}>
            <Pressable style={styles.sectionHeader} onPress={() => setEnrollmentsExpanded((current) => !current)}>
              <Text style={styles.sectionTitle}>Inscritos no evento</Text>
              <View style={styles.enrollmentsHeaderRight}>
                <Text style={styles.sectionCount}>{enrollments.length}</Text>
                <Ionicons
                  name={enrollmentsExpanded ? 'chevron-up-outline' : 'chevron-down-outline'}
                  size={18}
                  color="#667085"
                />
              </View>
            </Pressable>
            {enrollmentsExpanded ? (
              loadingEnrollments ? (
                <View style={styles.enrollmentsLoadingRow}>
                  <ActivityIndicator />
                  <Text style={styles.helperText}>Carregando inscritos...</Text>
                </View>
              ) : enrollments.length === 0 ? (
                <Text style={styles.helperText}>Nenhum inscrito encontrado para este evento.</Text>
              ) : (
                enrollments.map((item) => (
                  <View key={item.user_id} style={styles.enrollmentCard}>
                    <Text style={styles.enrollmentName}>{item.display_name ?? item.email ?? 'Sem nome'}</Text>
                    <Text style={styles.enrollmentMeta}>{item.email ?? 'Sem email'}</Text>
                    <Text style={styles.enrollmentMeta}>{item.course ?? 'Sem curso informado'}</Text>
                  </View>
                ))
              )
            ) : null}
          </View>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Todos os eventos</Text>
          <Text style={styles.sectionCount}>{events.length}</Text>
        </View>

        {events.map((event) => {
          const categoryColor = categoryColors[event.category] ?? '#2463eb';
          return (
            <View key={event.id} style={styles.eventCard}>
              <View style={styles.eventCardTopRow}>
                <View style={[styles.badge, { backgroundColor: categoryColor }]}>
                  <Text style={styles.badgeText}>{categoryLabels[event.category] ?? event.category}</Text>
                </View>
                <View style={styles.eventCardFlags}>
                  {event.spots_remaining <= 0 ? (
                    <View style={styles.soldOutPill}>
                      <Text style={styles.soldOutPillText}>Esgotado</Text>
                    </View>
                  ) : null}
                  {event.is_featured ? (
                    <View style={styles.featuredPill}>
                      <Text style={styles.featuredPillText}>Destaque</Text>
                    </View>
                  ) : null}
                </View>
              </View>
              <Text style={styles.eventCardTitle}>{event.title}</Text>
              <Text style={styles.eventCardMeta}>{formatDateBR(event.date)} • {formatTimeHHMM(event.time)}</Text>
              <Text style={styles.eventCardMeta}>{event.location}</Text>
              <Text style={styles.eventCardMeta}>Vagas: {event.spots_remaining}/{event.spots}</Text>
              <View style={styles.cardActions}>
                <Pressable style={styles.cardBtn} onPress={() => startEdit(event)}>
                  <Text style={styles.cardBtnText}>Editar</Text>
                </Pressable>
                <Pressable style={styles.cardBtn} onPress={() => toggleFeatured(event)}>
                  <Text style={styles.cardBtnText}>{event.is_featured ? 'Remover destaque' : 'Destacar'}</Text>
                </Pressable>
                <Pressable style={styles.cardDeleteBtn} onPress={() => deleteEvent(event)}>
                  <Text style={styles.cardDeleteBtnText}>Excluir</Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {datePickerOpen ? (
        <Modal transparent animationType="fade" visible onRequestClose={() => setDatePickerOpen(false)}>
          <Pressable style={styles.datePickerOverlay} onPress={() => setDatePickerOpen(false)}>
            <Pressable style={styles.datePickerSheet} onPress={(event) => event.stopPropagation()}>
              <Text style={styles.datePickerTitle}>Selecione a data</Text>
              <DateTimePicker
                value={selectedDateForPicker}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={handleDateChange}
                minimumDate={new Date()}
                themeVariant={Platform.OS === 'ios' ? 'dark' : undefined}
                style={styles.datePicker}
              />
              {Platform.OS === 'ios' ? (
                <Pressable style={styles.datePickerDoneBtn} onPress={() => setDatePickerOpen(false)}>
                  <Text style={styles.datePickerDoneText}>Concluir</Text>
                </Pressable>
              ) : null}
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}

      {timePickerOpen ? (
        <Modal transparent animationType="fade" visible onRequestClose={() => setTimePickerOpen(false)}>
          <Pressable style={styles.datePickerOverlay} onPress={() => setTimePickerOpen(false)}>
            <Pressable style={styles.timePickerSheet} onPress={(event) => event.stopPropagation()}>
              <Text style={styles.datePickerTitle}>Selecione o horário</Text>
              <View style={styles.timeDropdownWrap}>
                {TIME_OPTIONS.map((timeOption) => {
                  const active = form.time === timeOption;
                  return (
                    <Pressable
                      key={timeOption}
                      style={[styles.timeChip, active && styles.timeChipActive]}
                      onPress={() => {
                        setForm((current) => ({ ...current, time: timeOption }));
                        setTimePickerOpen(false);
                      }}>
                      <Text style={active ? styles.timeChipActiveText : styles.timeChipText}>{timeOption}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Pressable style={styles.datePickerDoneBtn} onPress={() => setTimePickerOpen(false)}>
                <Text style={styles.datePickerDoneText}>Fechar</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#eef2f8',
  },
  containerCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#eef2f8',
    padding: 20,
  },
  centerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1f2937',
  },
  centerText: {
    color: '#667085',
    textAlign: 'center',
    lineHeight: 20,
  },
  content: {
    padding: 14,
    paddingBottom: 36,
    gap: 14,
  },
  heroCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: '#dbe6ff',
    gap: 12,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  heroKicker: {
    color: '#2563eb',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  heroTitle: {
    color: '#0f172a',
    fontSize: 24,
    fontWeight: '900',
    marginTop: 4,
  },
  heroBadge: {
    backgroundColor: '#0f3b99',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: 'flex-start',
  },
  heroBadgeText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 12,
    letterSpacing: 0.8,
  },
  heroText: {
    color: '#475467',
    lineHeight: 21,
    fontSize: 14,
  },
  createEventBtn: {
    backgroundColor: '#1d4ed8',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  createEventBtnText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 15,
  },
  heroStats: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 18,
    padding: 14,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a',
  },
  statLabel: {
    marginTop: 3,
    color: '#667085',
    fontSize: 12,
    fontWeight: '700',
  },
  formCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: '#e3e8f1',
  },
  formHeader: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  formTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1f2937',
  },
  formSubtitle: {
    color: '#667085',
    marginTop: 4,
    lineHeight: 19,
    fontSize: 13,
  },
  resetBtn: {
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  resetBtnText: {
    color: '#1d4ed8',
    fontWeight: '800',
    fontSize: 12,
  },
  label: {
    color: '#1f2937',
    fontWeight: '800',
    fontSize: 13,
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d0d5dd',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: '#1f2937',
    backgroundColor: '#fff',
  },
  textArea: {
    minHeight: 92,
    textAlignVertical: 'top',
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  flex1: {
    flex: 1,
  },
  selectBtn: {
    borderWidth: 1,
    borderColor: '#d0d5dd',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectBtnText: {
    color: '#1f2937',
    fontWeight: '700',
    fontSize: 13,
  },
  selectBtnPlaceholder: {
    color: '#98a2b3',
    fontWeight: '700',
    fontSize: 13,
  },
  timeDropdownWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  timeChip: {
    borderWidth: 1,
    borderColor: '#d0d5dd',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#f8fafc',
  },
  timeChipActive: {
    backgroundColor: '#2463eb',
    borderColor: '#2463eb',
  },
  timeChipText: {
    color: '#344054',
    fontSize: 12,
    fontWeight: '700',
  },
  timeChipActiveText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    borderWidth: 1,
    borderColor: '#d0d5dd',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#f8fafc',
  },
  categoryChipText: {
    color: '#344054',
    fontSize: 12,
    fontWeight: '700',
  },
  categoryChipActiveText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  imagePickBtn: {
    backgroundColor: '#eff6ff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingVertical: 11,
    alignItems: 'center',
  },
  imagePickBtnText: {
    color: '#1d4ed8',
    fontWeight: '800',
    fontSize: 13,
  },
  previewImage: {
    width: '100%',
    height: 180,
    borderRadius: 16,
    backgroundColor: '#e5e7eb',
  },
  helperText: {
    color: '#667085',
    fontSize: 12,
  },
  enrollmentsLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  enrollmentCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    padding: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  enrollmentName: {
    color: '#101828',
    fontWeight: '900',
    fontSize: 14,
  },
  enrollmentMeta: {
    color: '#475467',
    fontSize: 13,
  },
  featuredRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  featuredLabel: {
    color: '#1f2937',
    fontWeight: '800',
    fontSize: 13,
  },
  featuredToggle: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#d0d5dd',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  featuredToggleActive: {
    backgroundColor: '#0f3b99',
    borderColor: '#0f3b99',
  },
  featuredToggleText: {
    color: '#344054',
    fontWeight: '800',
    fontSize: 12,
  },
  featuredToggleTextActive: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 12,
  },
  featuredChoiceWrap: {
    flexDirection: 'row',
    gap: 8,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: '#2463eb',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 13,
  },
  ghostBtn: {
    flex: 1,
    backgroundColor: '#fff7ed',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#fdba74',
  },
  ghostBtnText: {
    color: '#9a3412',
    fontWeight: '800',
    fontSize: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1f2937',
  },
  sectionCount: {
    color: '#667085',
    fontWeight: '700',
  },
  enrollmentsHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eventCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 14,
    gap: 8,
  },
  eventCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eventCardTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1f2937',
  },
  eventCardMeta: {
    color: '#667085',
    fontSize: 13,
    lineHeight: 18,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  badgeText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 11,
  },
  eventCardFlags: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  soldOutPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#b42318',
  },
  soldOutPillText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 11,
  },
  featuredPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#fef3c7',
  },
  featuredPillText: {
    color: '#92400e',
    fontWeight: '800',
    fontSize: 11,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    marginTop: 2,
  },
  cardBtn: {
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  cardBtnText: {
    color: '#1d4ed8',
    fontSize: 12,
    fontWeight: '800',
  },
  cardDeleteBtn: {
    backgroundColor: '#fef2f2',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  cardDeleteBtnText: {
    color: '#b91c1c',
    fontSize: 12,
    fontWeight: '800',
  },
  datePickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'center',
    padding: 18,
  },
  datePickerSheet: {
    backgroundColor: '#0f172a',
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  timePickerSheet: {
    backgroundColor: '#0f172a',
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  datePickerTitle: {
    color: '#e2e8f0',
    fontSize: 18,
    fontWeight: '900',
  },
  datePicker: {
    alignSelf: 'stretch',
  },
  datePickerDoneBtn: {
    marginTop: 4,
    backgroundColor: '#2463eb',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  datePickerDoneText: {
    color: '#fff',
    fontWeight: '800',
  },
});
