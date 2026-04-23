-- Garante que o evento de demonstracao de 1 vaga exista na tabela real para permitir inscricao via RPC.
insert into public.events (
  id,
  title,
  description,
  date,
  time,
  location,
  category,
  image,
  organizer,
  spots,
  spots_remaining,
  is_featured
)
values (
  'dededede-de01-4ded-8ded-dedededed001',
  'Oficina de Prototipagem Mobile',
  'Oficina pratica de prototipagem de apps com uma vaga restante para fechamento das inscricoes.',
  '2026-06-30',
  '19:15',
  'Laboratorio Maker - Bloco B',
  'workshop',
  'https://images.unsplash.com/photo-1517048676732-d65bc937f952?w=800&h=400&fit=crop',
  'Coordenacao de Extensao',
  10,
  1,
  false
)
on conflict (id) do update
set
  title = excluded.title,
  description = excluded.description,
  date = excluded.date,
  time = excluded.time,
  location = excluded.location,
  category = excluded.category,
  image = excluded.image,
  organizer = excluded.organizer,
  spots = excluded.spots,
  spots_remaining = excluded.spots_remaining,
  is_featured = excluded.is_featured;

-- Corrige imagens de eventos que estao vindo sem foto.
update public.events
set image = 'https://images.unsplash.com/photo-1461896836934-bd45ba8fcf9b?w=800&h=400&fit=crop'
where lower(title) = lower('Interatleticas FACENS 2026')
  and coalesce(image, '') = '';

update public.events
set image = 'https://images.unsplash.com/photo-1523050854058-8df90110c476?w=800&h=400&fit=crop'
where (
    lower(title) = lower('Simposio de Pesquisa e Inovacao')
    or lower(title) = lower('Simpósio de Pesquisa e Inovação')
  )
  and coalesce(image, '') = '';
