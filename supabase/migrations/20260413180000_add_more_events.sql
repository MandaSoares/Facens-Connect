-- Add new events for all categories through June 2026
-- Also add atletica category events

INSERT INTO public.events (id, title, description, date, time, location, category, image, organizer, spots, spots_remaining, is_featured)
VALUES
  (
    'cccccccc-cc01-4ccc-8ccc-cccccccccc01',
    'Hackathon Sustentabilidade',
    'Desafio de 24 horas focado em solucoes tecnologicas para problemas ambientais e sociais.',
    '2026-05-24', '09:00', 'Laboratorio de Inovacao - Bloco A', 'hackathon',
    'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=800&h=400&fit=crop',
    'Nucleo de Sustentabilidade', 80, 45, false
  ),
  (
    'cccccccc-cc02-4ccc-8ccc-cccccccccc02',
    'Palestra: Empreendedorismo Digital',
    'Cases de sucesso de startups fundadas por ex-alunos e dicas praticas para quem quer empreender.',
    '2026-05-15', '19:30', 'Auditorio Principal', 'palestra',
    'https://images.unsplash.com/photo-1560439514-4e9645039924?w=800&h=400&fit=crop',
    'Incubadora FACENS', 180, 95, false
  ),
  (
    'cccccccc-cc03-4ccc-8ccc-cccccccccc03',
    'Palestra: Mulheres na Tecnologia',
    'Painel com profissionais inspiradoras que atuam em grandes empresas de tecnologia.',
    '2026-06-05', '18:00', 'Auditorio Cultural', 'palestra',
    'https://images.unsplash.com/photo-1573164713714-d95e436ab8d6?w=800&h=400&fit=crop',
    'Coletivo Women in Tech', 150, 110, false
  ),
  (
    'cccccccc-cc04-4ccc-8ccc-cccccccccc04',
    'Sarau Literario FACENS',
    'Noite de poesia, musica e literatura aberta a toda comunidade academica.',
    '2026-06-12', '19:00', 'Jardim Central', 'cultural',
    'https://images.unsplash.com/photo-1516979187457-637abb4f9353?w=800&h=400&fit=crop',
    'Grupo de Letras', 120, 80, false
  ),
  (
    'cccccccc-cc05-4ccc-8ccc-cccccccccc05',
    'Campeonato de Futsal Interclasses',
    'Torneio eliminatorio entre turmas com torcida, arbitragem oficial e premiacao.',
    '2026-05-20', '14:00', 'Ginasio FACENS', 'esportivo',
    'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&h=400&fit=crop',
    'Atletica FACENS', 160, 72, false
  ),
  (
    'cccccccc-cc06-4ccc-8ccc-cccccccccc06',
    'Simposio de Pesquisa e Inovacao',
    'Apresentacao de trabalhos de conclusao e projetos de iniciacao cientifica com bancas avaliadoras.',
    '2026-06-10', '08:30', 'Bloco D - Auditorio', 'academico',
    'https://images.unsplash.com/photo-1523050854058-8df90110c476?w=800&h=400&fit=crop',
    'Pro-Reitoria de Pesquisa', 200, 150, false
  ),
  (
    'cccccccc-cc07-4ccc-8ccc-cccccccccc07',
    'Trote Solidario da Atletica',
    'Recepcao dos calouros com arrecadacao de alimentos, brincadeiras e integracao entre veteranos e novatos.',
    '2026-04-20', '10:00', 'Quadra Poliesportiva', 'atletica',
    'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=800&h=400&fit=crop',
    'Atletica FACENS', 400, 180, false
  ),
  (
    'cccccccc-cc08-4ccc-8ccc-cccccccccc08',
    'Festa Junina Universitaria',
    'Festa junina organizada pela atletica com comidas tipicas, quadrilha e shows ao vivo.',
    '2026-06-14', '17:00', 'Area de Convivencia', 'atletica',
    'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?w=800&h=400&fit=crop',
    'Atletica FACENS', 600, 350, true
  ),
  (
    'cccccccc-cc09-4ccc-8ccc-cccccccccc09',
    'Interatleticas FACENS 2026',
    'Competicao esportiva entre atleticas de diversas faculdades da regiao com modalidades variadas.',
    '2026-06-21', '08:00', 'Complexo Esportivo FACENS', 'atletica',
    'https://images.unsplash.com/photo-1461896836934-bd45ba8fcf9b?w=800&h=400&fit=crop',
    'Atletica FACENS', 500, 280, false
  )
ON CONFLICT (id) DO NOTHING;
