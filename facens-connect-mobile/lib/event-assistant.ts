import type { MobileEvent } from '@/components/event-detail-modal';

type AssistantIntent = 'today' | 'near' | 'course' | 'upcoming' | 'default';
type AssistantTopic = 'technology' | 'sports' | 'psychology' | 'health';

type AssistantContext = {
  events: MobileEvent[];
  course: string | null;
  registrationsCount?: number;
  favoritesCount?: number;
  favoriteEventTitles?: string[];
  now?: Date;
};

export type AssistantSuggestion = {
  id: string;
  title: string;
};

export type AssistantAnswer = {
  text: string;
  suggestions: AssistantSuggestion[];
};

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatDateBR(date: string) {
  const [year, month, day] = date.split('-');
  if (!year || !month || !day) return date;
  return `${day}/${month}/${year}`;
}

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function compareByDateTime(a: MobileEvent, b: MobileEvent) {
  return `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);
}

function formatEventTime(time: string) {
  const [hours = '', minutes = ''] = time.split(':');
  if (!hours || !minutes) return time;

  return `${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}`;
}

function detectIntent(query: string): AssistantIntent {
  const q = normalize(query);

  if (q.includes('hoje')) return 'today';
  if (q.includes('perto') || q.includes('proximo') || q.includes('proxima')) return 'near';
  if (q.includes('curso') || q.includes('combin') || q.includes('recomend')) return 'course';
  if (q.includes('amanha') || q.includes('semana') || q.includes('proximos')) return 'upcoming';

  return 'default';
}

function isOffTopic(query: string) {
  const q = normalize(query);
  const eventKeywords = [
    'evento', 'eventos', 'inscr', 'favorit', 'agenda', 'mapa', 'campus', 'curso', 'categoria', 'vagas', 'palestra',
    'workshop', 'hackathon', 'atletica', 'cultural', 'esportivo', 'academico', 'portaria', 'bloco', 'proximo', 'hoje',
    'amanha', 'semana', 'confirmar presenca', 'assistente'
  ];

  const obviouslyOffTopic = [
    'futebol', 'placar', 'jogo', 'politica', 'eleicao', 'presidente', 'receita', 'culinaria', 'filme', 'serie', 'bitcoin',
    'criptomoeda', 'namoro', 'horoscopo', 'clima', 'noticias'
  ];

  if (obviouslyOffTopic.some((word) => q.includes(word))) return true;
  return !eventKeywords.some((word) => q.includes(word));
}

function getUpcoming(events: MobileEvent[], now: Date) {
  const today = toDateKey(now);
  return [...events]
    .filter((event) => event.date >= today)
    .sort(compareByDateTime);
}

function pickSuggestions(events: MobileEvent[], limit = 3): AssistantSuggestion[] {
  return events.slice(0, limit).map((event) => ({ id: event.id, title: event.title }));
}

const TOPIC_DEFINITIONS: Record<AssistantTopic, { label: string; keywords: string[]; categories: string[] }> = {
  technology: {
    label: 'tecnologia e inovacao',
    keywords: ['tecnologia', 'inovacao', 'tech', 'programacao', 'software', 'dados', 'ia', 'inteligencia artificial', 'robotica'],
    categories: ['workshop', 'hackathon', 'palestra', 'academico'],
  },
  sports: {
    label: 'esportes',
    keywords: ['esporte', 'esportes', 'esportivo', 'corrida', 'futsal', 'treino', 'atletica', 'ginasio', 'atividade fisica'],
    categories: ['esportivo', 'atletica'],
  },
  psychology: {
    label: 'psicologia',
    keywords: ['psicologia', 'emocional', 'ansiedade', 'saude mental', 'comportamento', 'terapia', 'bem estar'],
    categories: ['palestra', 'academico', 'workshop', 'cultural'],
  },
  health: {
    label: 'saude e bem-estar',
    keywords: ['saude', 'bem estar', 'qualidade de vida', 'bem-estar', 'nutricao', 'fisioterapia', 'medicina', 'enfermagem'],
    categories: ['palestra', 'academico', 'workshop', 'esportivo'],
  },
};

function detectTopic(query: string): AssistantTopic | null {
  const q = normalize(query);

  if (TOPIC_DEFINITIONS.technology.keywords.some((keyword) => q.includes(keyword))) return 'technology';
  if (TOPIC_DEFINITIONS.sports.keywords.some((keyword) => q.includes(keyword))) return 'sports';
  if (TOPIC_DEFINITIONS.psychology.keywords.some((keyword) => q.includes(keyword))) return 'psychology';
  if (TOPIC_DEFINITIONS.health.keywords.some((keyword) => q.includes(keyword))) return 'health';

  return null;
}

function matchesTopic(event: MobileEvent, topic: AssistantTopic) {
  const definition = TOPIC_DEFINITIONS[topic];
  const haystack = normalize(`${event.title} ${event.description} ${event.location} ${event.category}`);

  if (definition.keywords.some((keyword) => haystack.includes(keyword))) {
    return true;
  }

  if (topic === 'sports') {
    return definition.categories.includes(event.category);
  }

  return false;
}

function buildTodayAnswer(events: MobileEvent[], now: Date): AssistantAnswer {
  const today = toDateKey(now);
  const todayEvents = events.filter((event) => event.date === today).sort(compareByDateTime);

  if (todayEvents.length === 0) {
    return {
      text: 'Hoje nao encontrei eventos na agenda. Quer que eu te mostre os proximos eventos? ',
      suggestions: [],
    };
  }

  const lines = todayEvents.slice(0, 4).map((event) => `- ${event.title} (${event.time}, ${event.location})`);

  return {
    text: `Hoje temos ${todayEvents.length} evento(s):\n${lines.join('\n')}`,
    suggestions: pickSuggestions(todayEvents),
  };
}

function extractLocationHint(query: string) {
  const match = normalize(query).match(/(bloco\s+[a-z0-9]+|portaria\s+[0-9]+|auditorio|ginasio|laboratorio|quadra|pista)/i);
  return match?.[0] ?? null;
}

function buildNearAnswer(query: string, events: MobileEvent[], now: Date): AssistantAnswer {
  const upcoming = getUpcoming(events, now);
  const hint = extractLocationHint(query);

  if (upcoming.length === 0) {
    return {
      text: 'Nao encontrei eventos futuros para comparar distancia agora.',
      suggestions: [],
    };
  }

  if (!hint) {
    return {
      text: 'Para eu sugerir o evento mais perto de voce, me diga sua localizacao no campus (ex: bloco A, portaria 2). Enquanto isso, estes sao os proximos:',
      suggestions: pickSuggestions(upcoming),
    };
  }

  const ranked = [...upcoming].sort((a, b) => {
    const aScore = normalize(a.location).includes(hint) ? 1 : 0;
    const bScore = normalize(b.location).includes(hint) ? 1 : 0;
    if (aScore !== bScore) return bScore - aScore;
    return compareByDateTime(a, b);
  });

  const best = ranked[0];

  return {
    text: `Considerando sua localizacao (${hint}), o melhor candidato e: ${best.title} em ${formatDateBR(best.date)} as ${best.time}, ${best.location}.`,
    suggestions: pickSuggestions(ranked),
  };
}

function courseCategoryWeights(course: string) {
  const c = normalize(course);

  if (c.includes('comput') || c.includes('software') || c.includes('ads') || c.includes('sistemas')) {
    return { hackathon: 3, workshop: 3, academico: 2, palestra: 1 } as Record<string, number>;
  }

  if (c.includes('civil') || c.includes('arquitet')) {
    return { academico: 3, palestra: 2, workshop: 1 } as Record<string, number>;
  }

  if (c.includes('mec') || c.includes('produc')) {
    return { academico: 3, workshop: 2, esportivo: 1 } as Record<string, number>;
  }

  return { academico: 2, workshop: 2, palestra: 2 } as Record<string, number>;
}

function buildCourseAnswer(events: MobileEvent[], course: string | null, now: Date): AssistantAnswer {
  const upcoming = getUpcoming(events, now);

  if (!course) {
    return {
      text: 'Nao encontrei seu curso no perfil. Atualize seu curso para eu recomendar eventos mais precisos.',
      suggestions: pickSuggestions(upcoming),
    };
  }

  const weights = courseCategoryWeights(course);
  const ranked = [...upcoming]
    .map((event) => {
      const text = normalize(`${event.title} ${event.description} ${event.location}`);
      let score = weights[event.category] ?? 0;

      if (text.includes('ia') || text.includes('inteligencia artificial')) score += 1;
      if (text.includes('program') || text.includes('dados')) score += 1;
      if (text.includes('pesquisa') || text.includes('inovacao')) score += 1;

      return { event, score };
    })
    .sort((a, b) => {
      if (a.score !== b.score) return b.score - a.score;
      return compareByDateTime(a.event, b.event);
    })
    .map((item) => item.event);

  const top = ranked.slice(0, 3);
  const lines = top.map((event) => `- ${event.title} (${formatDateBR(event.date)} ${event.time})`);

  return {
    text: `Com base no seu curso (${course}), recomendo:\n${lines.join('\n')}`,
    suggestions: pickSuggestions(top),
  };
}

function buildFeaturedAnswer(events: MobileEvent[], now: Date): AssistantAnswer {
  const upcoming = getUpcoming(events, now);
  const featured = upcoming.filter((event) => event.is_featured);
  const top = (featured.length ? featured : upcoming).slice(0, 4);

  if (top.length === 0) {
    return {
      text: 'Nao encontrei eventos futuros em destaque no momento.',
      suggestions: [],
    };
  }

  const lines = top.map((event) => `- ${event.title} (${formatDateBR(event.date)} ${formatEventTime(event.time)})`);

  return {
    text: featured.length
      ? `Eventos em destaque do mes:\n${lines.join('\n')}`
      : `Nao encontrei eventos marcados como destaque, mas estes sao os proximos que vale acompanhar:\n${lines.join('\n')}`,
    suggestions: pickSuggestions(top),
  };
}

function buildUpcomingAnswer(events: MobileEvent[], now: Date): AssistantAnswer {
  const upcoming = getUpcoming(events, now);

  if (upcoming.length === 0) {
    return { text: 'Nao encontrei eventos futuros no momento.', suggestions: [] };
  }

  const top = upcoming.slice(0, 4);
  const lines = top.map((event) => `- ${event.title} (${formatDateBR(event.date)} ${event.time})`);

  return {
    text: `Proximos eventos na agenda:\n${lines.join('\n')}`,
    suggestions: pickSuggestions(top),
  };
}

function buildStatsAnswer(context: AssistantContext): AssistantAnswer {
  const registrations = context.registrationsCount ?? 0;
  const favorites = context.favoritesCount ?? 0;
  const favoritesText = (context.favoriteEventTitles ?? []).slice(0, 3).join(', ');

  const text = favoritesText
    ? `Voce esta inscrito em ${registrations} evento(s) e possui ${favorites} favorito(s). Favoritos recentes: ${favoritesText}.`
    : `Voce esta inscrito em ${registrations} evento(s) e possui ${favorites} favorito(s).`;

  return {
    text,
    suggestions: [],
  };
}

function buildTopicAnswer(topic: AssistantTopic, events: MobileEvent[], now: Date): AssistantAnswer {
  const upcoming = getUpcoming(events, now);
  const ranked = upcoming.filter((event) => matchesTopic(event, topic));

  if (ranked.length === 0) {
    return {
      text: `No momento nao encontrei eventos claramente ligados a ${TOPIC_DEFINITIONS[topic].label}. Posso te mostrar outras opcoes proximas de data.`,
      suggestions: pickSuggestions(upcoming),
    };
  }

  const top = ranked.slice(0, 4);
  const lines = top.map((event) => `- ${event.title} (${formatDateBR(event.date)} ${formatEventTime(event.time)})`);

  return {
    text: `Sugestoes na area de ${TOPIC_DEFINITIONS[topic].label}:\n${lines.join('\n')}`,
    suggestions: pickSuggestions(top),
  };
}

export function answerEventAssistant(query: string, context: AssistantContext): AssistantAnswer {
  const now = context.now ?? new Date();
  const q = normalize(query);

  if (isOffTopic(query)) {
    return {
      text: 'Posso responder apenas perguntas relacionadas ao app e aos eventos (agenda, inscricoes, favoritos, vagas e recomendacoes).',
      suggestions: pickSuggestions(getUpcoming(context.events, now)),
    };
  }

  if (q.includes('quantos') && (q.includes('inscrit') || q.includes('favorit'))) {
    return buildStatsAnswer(context);
  }

  if (q.includes('destaque') || q.includes('em destaque') || q.includes('evento destaque') || q.includes('eventos destaque')) {
    return buildFeaturedAnswer(context.events, now);
  }

  const topic = detectTopic(query);
  if (topic) {
    return buildTopicAnswer(topic, context.events, now);
  }

  const intent = detectIntent(query);

  if (intent === 'today') return buildTodayAnswer(context.events, now);
  if (intent === 'near') return buildNearAnswer(query, context.events, now);
  if (intent === 'course') return buildCourseAnswer(context.events, context.course, now);
  if (intent === 'upcoming') return buildUpcomingAnswer(context.events, now);

  return {
    text: 'Posso te ajudar com eventos de hoje, destaque do mes, temas como tecnologia, esportes e psicologia, evento mais perto de voce e recomendacoes com base no seu curso. Pergunte do jeito que preferir.',
    suggestions: pickSuggestions(getUpcoming(context.events, now)),
  };
}
