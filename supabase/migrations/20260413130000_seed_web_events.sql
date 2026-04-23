-- Insert seed events so that mobile registrations work for these events
-- Uses ON CONFLICT DO NOTHING to avoid errors if already present

INSERT INTO public.events (id, title, description, date, time, location, category, image, organizer, spots, spots_remaining, is_featured)
VALUES
  (
    '11111111-1111-4111-8111-111111111111',
    'Hackathon FACENS 2026',
    '48 horas de imersao tecnologica com desafios reais, mentorias e premiacoes para equipes multidisciplinares.',
    '2026-04-12', '08:00', 'Laboratorio de Inovacao - Bloco A', 'hackathon',
    'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=800&h=400&fit=crop',
    'Nucleo de Tecnologia', 120, 34, true
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'Workshop de Inteligencia Artificial',
    'Aprenda na pratica como construir modelos de IA com Python e TensorFlow, do basico ao deploy.',
    '2026-04-16', '14:00', 'Sala 302 - Bloco B', 'workshop',
    'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=800&h=400&fit=crop',
    'Prof. Ana Silva', 40, 12, false
  ),
  (
    '33333333-3333-4333-8333-333333333333',
    'Palestra: O Futuro da Engenharia',
    'Especialistas da industria discutem as tendencias que vao moldar a engenharia nos proximos anos.',
    '2026-04-18', '19:00', 'Auditorio Principal', 'palestra',
    'https://images.unsplash.com/photo-1475721027785-f74eccf877e2?w=800&h=400&fit=crop',
    'Diretoria Academica', 200, 87, true
  ),
  (
    '44444444-4444-4444-8444-444444444444',
    'Festival Cultural FACENS',
    'Musica, arte, danca e gastronomia em um encontro dedicado a diversidade cultural da comunidade academica.',
    '2026-04-19', '10:00', 'Area de Convivencia', 'cultural',
    'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800&h=400&fit=crop',
    'Centro Academico', 500, 230, false
  ),
  (
    '55555555-5555-4555-8555-555555555555',
    'Torneio de E-Sports',
    'Campeonato interclasses com premiacao, narracao ao vivo e torcida organizada da FACENS.',
    '2026-04-22', '13:00', 'Arena Gamer - Bloco C', 'esportivo',
    'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&h=400&fit=crop',
    'Atletica FACENS', 80, 15, false
  ),
  (
    '66666666-6666-4666-8666-666666666666',
    'Semana de Engenharia de Computacao',
    'Palestras, minicursos e mesas redondas sobre as ultimas tendencias em computacao e inovacao.',
    '2026-04-24', '08:00', 'Bloco D - Salas 101 a 105', 'academico',
    'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&h=400&fit=crop',
    'Coordenacao de Eng. Computacao', 150, 62, true
  ),
  (
    '77777777-7777-4777-8777-777777777777',
    'Workshop de Robotica com Arduino',
    'Construa seu primeiro robo em um encontro hands-on com kits e acompanhamento de monitores.',
    '2026-04-26', '09:00', 'Laboratorio de Robotica - Bloco A', 'workshop',
    'https://images.unsplash.com/photo-1561557944-6e7860d1a7eb?w=800&h=400&fit=crop',
    'Grupo de Robotica FACENS', 25, 3, false
  ),
  (
    '88888888-8888-4888-8888-888888888888',
    'Corrida FACENS 5K',
    'Corrida beneficente pelo campus com kit do corredor, medalha e integracao entre cursos.',
    '2026-04-28', '06:30', 'Pista de Atletismo', 'esportivo',
    'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?w=800&h=400&fit=crop',
    'Departamento de Esportes', 300, 145, false
  ),
  (
    '99999999-9999-4999-8999-999999999999',
    'Feira de Estagios e Carreiras',
    'Empresas parceiras apresentam oportunidades de estagio, trainee e networking com recrutadores.',
    '2026-05-02', '09:30', 'Centro de Convencoes', 'academico',
    'https://images.unsplash.com/photo-1517048676732-d65bc937f952?w=800&h=400&fit=crop',
    'Central de Carreiras', 250, 118, true
  ),
  (
    'aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'Oficina de UX/UI para Apps',
    'Aprenda principios de interface, prototipacao e testes rapidos com foco em aplicativos mobile.',
    '2026-05-03', '18:30', 'Laboratorio Maker - Bloco B', 'workshop',
    'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800&h=400&fit=crop',
    'Liga de Design FACENS', 45, 21, false
  ),
  (
    'bbbbbbb2-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
    'Cine Debate Universitario',
    'Sessao comentada com debate sobre inovacao, etica e impacto social da tecnologia.',
    '2026-05-05', '17:00', 'Auditorio Cultural', 'cultural',
    'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800&h=400&fit=crop',
    'Coletivo Cultural', 90, 42, false
  )
ON CONFLICT (id) DO NOTHING;
