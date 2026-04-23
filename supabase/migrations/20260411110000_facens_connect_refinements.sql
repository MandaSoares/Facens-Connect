-- Account type for students and staff
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS account_type text NOT NULL DEFAULT 'student'
CHECK (account_type IN ('student', 'staff'));

UPDATE public.profiles
SET account_type = COALESCE(account_type, 'student');

-- Keep Amanda as the only admin for now
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role
FROM auth.users
WHERE lower(email) = 'amanda_silvasoares@hotmail.com'
ON CONFLICT (user_id, role) DO NOTHING;

-- Ensure signup stores the account type in profiles
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name, course, ra, account_type)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email),
    NEW.raw_user_meta_data->>'course',
    NEW.raw_user_meta_data->>'ra',
    COALESCE(NEW.raw_user_meta_data->>'account_type', 'student')
  );
  RETURN NEW;
END;
$$;

-- Recreate safe triggers for vacancy control
DROP TRIGGER IF EXISTS trg_decrement_spots ON public.event_registrations;
DROP TRIGGER IF EXISTS trg_increment_spots ON public.event_registrations;
DROP TRIGGER IF EXISTS on_registration_insert ON public.event_registrations;
DROP TRIGGER IF EXISTS on_registration_delete ON public.event_registrations;

CREATE OR REPLACE FUNCTION public.decrement_spots_on_register()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.events
  SET spots_remaining = GREATEST(spots_remaining - 1, 0)
  WHERE id = NEW.event_id::uuid;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_spots_on_unregister()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.events
  SET spots_remaining = LEAST(spots_remaining + 1, spots)
  WHERE id = OLD.event_id::uuid;
  RETURN OLD;
END;
$$;

CREATE TRIGGER on_registration_insert
AFTER INSERT ON public.event_registrations
FOR EACH ROW
EXECUTE FUNCTION public.decrement_spots_on_register();

CREATE TRIGGER on_registration_delete
AFTER DELETE ON public.event_registrations
FOR EACH ROW
EXECUTE FUNCTION public.increment_spots_on_unregister();

-- Extra showcase events for the MVP presentation
INSERT INTO public.events (title, description, date, time, location, category, image, organizer, spots, spots_remaining, is_featured)
SELECT *
FROM (
  VALUES
    (
      'Feira de Estágios e Carreiras',
      'Empresas parceiras apresentam oportunidades de estágio, trainee e networking com recrutadores.',
      DATE '2026-05-02',
      '09:30',
      'Centro de Convenções',
      'academico',
      'https://images.unsplash.com/photo-1517048676732-d65bc937f952?w=800&h=400&fit=crop',
      'Central de Carreiras',
      250,
      118,
      true
    ),
    (
      'Oficina de UX/UI para Apps',
      'Aprenda princípios de interface, prototipação e testes rápidos com foco em aplicativos mobile.',
      DATE '2026-05-03',
      '18:30',
      'Laboratório Maker - Bloco B',
      'workshop',
      'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800&h=400&fit=crop',
      'Liga de Design FACENS',
      45,
      21,
      false
    ),
    (
      'Mostra de Iniciação Científica',
      'Apresentação de projetos e pesquisas desenvolvidas por alunos de diferentes cursos do campus.',
      DATE '2026-05-08',
      '10:00',
      'Hall Principal',
      'academico',
      'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=800&h=400&fit=crop',
      'Coordenação Acadêmica',
      180,
      97,
      false
    )
) AS seed(title, description, date, time, location, category, image, organizer, spots, spots_remaining, is_featured)
WHERE NOT EXISTS (
  SELECT 1 FROM public.events existing WHERE existing.title = seed.title
);
