import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useFocusEffect } from '@react-navigation/native';

import type { MobileEvent } from '@/components/event-detail-modal';
import { answerEventAssistant } from '@/lib/event-assistant';
import { loadDeletedEventFingerprints, mergeWithSeedEvents, prunePastEvents } from '@/lib/events';
import { supabase } from '@/lib/supabase';

type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestions?: { id: string; title: string }[];
};

type AccountType = 'student' | 'staff';

const QUICK_PROMPTS_STUDENT = [
  'Quais eventos tem hoje?',
  'Qual evento e mais perto de mim? Estou no bloco A.',
  'Quais eventos combinam com meu curso?',
  'Quantos eventos estou inscrito e favoritos?',
  'Me sugira eventos da area de saude',
];

const QUICK_PROMPTS_STAFF = [
  'Quais eventos tem hoje?',
  'Quais eventos acontecem no Bloco A esta semana?',
  'Mostre os eventos em destaque do mes.',
  'Quais eventos sao de tecnologia e inovacao?',
  'Quais eventos tem na area de esportes?',
];

function getWelcomeMessage(accountType: AccountType): ChatMessage {
  if (accountType === 'staff') {
    return {
      id: 'welcome-staff',
      role: 'assistant',
      text: 'Oi! Sou seu assistente de eventos para funcionarios. Posso ajudar com agenda, locais, categorias e acompanhamento por favoritos.',
    };
  }

  return {
    id: 'welcome-student',
    role: 'assistant',
    text: 'Oi! Sou seu assistente de eventos. Posso responder sobre agenda de hoje, eventos perto de voce e recomendacoes por curso.',
  };
}

export default function AssistenteScreen() {
  const router = useRouter();
  const tabBarHeight = useBottomTabBarHeight();
  const chatScrollRef = useRef<ScrollView>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [course, setCourse] = useState<string | null>(null);
  const [accountType, setAccountType] = useState<AccountType>('student');
  const [registrationsCount, setRegistrationsCount] = useState(0);
  const [favoritesCount, setFavoritesCount] = useState(0);
  const [events, setEvents] = useState<MobileEvent[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([getWelcomeMessage('student')]);

  const canSend = query.trim().length > 0 && !loading;

  const fetchData = useCallback(async () => {
    setLoading(true);

    await prunePastEvents();
    const deletedFingerprints = await loadDeletedEventFingerprints();

    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;

    const [
      { data: eventsData },
      profileResult,
      registrationsResult,
      favoritesResult,
    ] = await Promise.all([
      supabase
        .from('events')
        .select('id,title,description,date,time,location,category,image,organizer,spots,spots_remaining,is_featured')
        .order('date', { ascending: true })
        .limit(80),
      userId
        ? supabase.from('profiles').select('course,account_type').eq('user_id', userId).maybeSingle()
        : Promise.resolve({ data: null }),
      userId
        ? supabase.from('event_registrations').select('event_id').eq('user_id', userId)
        : Promise.resolve({ data: [] }),
      userId
        ? supabase
            .from('event_favorites')
          .select('event_id')
            .eq('user_id', userId)
        : Promise.resolve({ data: [] }),
    ]);

    const registeredIds = new Set((registrationsResult.data ?? []).map((item) => item.event_id));
    const favoriteIds = new Set((favoritesResult.data ?? []).map((item) => item.event_id));

    const userEventIds = [...new Set([...registeredIds, ...favoriteIds])];
    const { data: userEventsData } = userEventIds.length
      ? await supabase
          .from('events')
          .select('id,title,description,date,time,location,category,image,organizer,spots,spots_remaining,is_featured')
          .in('id', userEventIds)
      : { data: [] };

    const mergedEvents = mergeWithSeedEvents((eventsData ?? []) as never[], deletedFingerprints);
    const userMergedEvents = mergeWithSeedEvents((userEventsData ?? []) as never[], deletedFingerprints);
    setEvents(mergedEvents);

    const registeredEvents = userMergedEvents.filter((event) => registeredIds.has(event.id));
    const favoriteEvents = userMergedEvents.filter((event) => favoriteIds.has(event.id));
    const upcomingRegisteredEvents = registeredEvents.filter(
      (event) => new Date(`${event.date}T00:00:00`) >= new Date(new Date().toDateString())
    );

    const profileData = (profileResult.data as { course?: string | null; account_type?: string | null } | null);
    const detectedType: AccountType = profileData?.account_type === 'staff' ? 'staff' : 'student';

    setCourse(profileData?.course ?? null);
    setAccountType(detectedType);
    setRegistrationsCount(detectedType === 'staff' ? 0 : upcomingRegisteredEvents.length);
    setFavoritesCount(favoriteEvents.length);

    setMessages((current) =>
      current.length === 1 && current[0]?.id.startsWith('welcome')
        ? [getWelcomeMessage(detectedType)]
        : current
    );

    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void fetchData();

      return () => {
        setMessages([getWelcomeMessage(accountType)]);
        setQuery('');
      };
    }, [accountType, fetchData])
  );

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userMessage: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const answer = answerEventAssistant(trimmed, {
      events,
      course,
      registrationsCount,
      favoritesCount,
    });
    const assistantMessage: ChatMessage = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: answer.text,
      suggestions: answer.suggestions,
    };

    setMessages((current) => [...current, userMessage, assistantMessage]);
    setQuery('');
  };

  const chatMessages = useMemo(() => messages, [messages]);
  const quickPrompts = useMemo(
    () => (accountType === 'staff' ? QUICK_PROMPTS_STAFF : QUICK_PROMPTS_STUDENT),
    [accountType]
  );

  useEffect(() => {
    chatScrollRef.current?.scrollToEnd({ animated: true });
  }, [messages, loading]);

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboardWrap}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={tabBarHeight + 12}>
        <View style={styles.screen}>
          <View style={styles.header}>
            <Text style={styles.title}>Assistente de Eventos</Text>
            <Text style={styles.subtitle}>
              {accountType === 'staff'
                ? 'Pergunte sobre agenda, locais, destaque do mes e temas como tecnologia, esportes e psicologia.'
                : 'Pergunte sobre agenda, proximidade e recomendacoes por curso.'}
            </Text>
          </View>

          {loading ? (
            <View style={styles.centerState}>
              <ActivityIndicator />
              <Text style={styles.loadingText}>Carregando contexto dos eventos...</Text>
            </View>
          ) : (
            <View style={styles.chatShell}>
              <ScrollView
                ref={chatScrollRef}
                style={styles.chatScroll}
                contentContainerStyle={styles.chatContent}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                onContentSizeChange={() => chatScrollRef.current?.scrollToEnd({ animated: true })}>
                {chatMessages.map((message) => (
                  <View key={message.id} style={message.role === 'assistant' ? styles.assistantBubble : styles.userBubble}>
                    <Text style={message.role === 'assistant' ? styles.assistantText : styles.userText}>{message.text}</Text>

                    {message.suggestions?.length ? (
                      <View style={styles.suggestionWrap}>
                        {message.suggestions.map((item) => (
                          <Pressable key={item.id} style={styles.suggestionPill} onPress={() => router.push(`/event/${item.id}`)}>
                            <Text style={styles.suggestionPillText}>{item.title}</Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </View>
                ))}
              </ScrollView>

              <View style={styles.quickWrap}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickScroll} keyboardShouldPersistTaps="handled">
                  {quickPrompts.map((prompt) => (
                    <Pressable key={prompt} style={styles.quickChip} onPress={() => sendMessage(prompt)}>
                      <Text style={styles.quickChipText}>{prompt}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>

              <View style={[styles.inputWrap, { paddingBottom: tabBarHeight + 10 }]}>
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Digite sua pergunta"
                  placeholderTextColor="#98a2b3"
                  style={styles.input}
                  multiline
                  textAlignVertical="top"
                />
                <Pressable style={[styles.sendBtn, !canSend ? styles.sendBtnDisabled : null]} onPress={() => sendMessage(query)} disabled={!canSend}>
                  <Text style={styles.sendBtnText}>Enviar</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fb',
  },
  keyboardWrap: {
    flex: 1,
  },
  screen: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1f2937',
  },
  subtitle: {
    marginTop: 4,
    color: '#667085',
    fontSize: 13,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  chatShell: {
    flex: 1,
  },
  chatScroll: {
    flex: 1,
  },
  loadingText: {
    color: '#667085',
    fontSize: 13,
  },
  chatContent: {
    paddingHorizontal: 14,
    paddingBottom: 16,
    gap: 10,
  },
  assistantBubble: {
    alignSelf: 'flex-start',
    maxWidth: '90%',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e3e8f1',
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '90%',
    backgroundColor: '#2463eb',
    borderRadius: 14,
    padding: 12,
  },
  assistantText: {
    color: '#1f2937',
    lineHeight: 20,
    fontSize: 14,
  },
  userText: {
    color: '#fff',
    lineHeight: 20,
    fontSize: 14,
  },
  suggestionWrap: {
    gap: 6,
  },
  suggestionPill: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  suggestionPillText: {
    color: '#1d4ed8',
    fontSize: 12,
    fontWeight: '600',
  },
  quickWrap: {
    paddingTop: 6,
  },
  quickScroll: {
    paddingHorizontal: 14,
    gap: 8,
    paddingBottom: 8,
  },
  quickChip: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d0d5dd',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  quickChipText: {
    color: '#344054',
    fontWeight: '600',
    fontSize: 12,
  },
  inputWrap: {
    borderTopWidth: 1,
    borderTopColor: '#e4e7ec',
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 14,
    gap: 8,
  },
  input: {
    minHeight: 46,
    maxHeight: 110,
    borderWidth: 1,
    borderColor: '#d0d5dd',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#1f2937',
    backgroundColor: '#fff',
  },
  sendBtn: {
    backgroundColor: '#2463eb',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  sendBtnDisabled: {
    backgroundColor: '#98a2b3',
  },
  sendBtnText: {
    color: '#fff',
    fontWeight: '700',
  },
});
