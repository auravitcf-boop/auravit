CREATE OR REPLACE FUNCTION public.format_person_name(_n text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN _n IS NULL THEN NULL ELSE
    regexp_replace(
      initcap(lower(btrim(regexp_replace(_n, '\s+', ' ', 'g')))),
      '(?<=\s)(De|Da|Do|Dos|Das|E)(?=\s)',
      '', 'g') END
$$;
-- initcap+lookbehind not supported in PG regex for replacement-lowercase; use plpgsql below instead
CREATE OR REPLACE FUNCTION public.format_person_name(_n text)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE w text; out text := ''; parts text[];
BEGIN
  IF _n IS NULL THEN RETURN NULL; END IF;
  parts := regexp_split_to_array(btrim(regexp_replace(_n, '\s+', ' ', 'g')), ' ');
  IF array_length(parts,1) IS NULL THEN RETURN ''; END IF;
  FOR i IN 1..array_length(parts,1) LOOP
    w := lower(parts[i]);
    IF i > 1 AND w IN ('de','da','do','dos','das','e') THEN
      out := out || ' ' || w;
    ELSE
      out := out || CASE WHEN i>1 THEN ' ' ELSE '' END || upper(left(w,1)) || substr(w,2);
    END IF;
  END LOOP;
  RETURN out;
END $$;

CREATE OR REPLACE FUNCTION public.trg_format_name() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_TABLE_NAME = 'clients' OR TG_TABLE_NAME = 'profiles' THEN
    NEW.name := public.format_person_name(NEW.name);
  ELSE
    NEW.client_name := public.format_person_name(NEW.client_name);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS format_name ON public.clients;
CREATE TRIGGER format_name BEFORE INSERT OR UPDATE OF name ON public.clients FOR EACH ROW EXECUTE FUNCTION public.trg_format_name();
DROP TRIGGER IF EXISTS format_name ON public.profiles;
CREATE TRIGGER format_name BEFORE INSERT OR UPDATE OF name ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.trg_format_name();
DROP TRIGGER IF EXISTS format_name ON public.orders;
CREATE TRIGGER format_name BEFORE INSERT OR UPDATE OF client_name ON public.orders FOR EACH ROW EXECUTE FUNCTION public.trg_format_name();
DROP TRIGGER IF EXISTS format_name ON public.delivery_route_stops;
CREATE TRIGGER format_name BEFORE INSERT OR UPDATE OF client_name ON public.delivery_route_stops FOR EACH ROW EXECUTE FUNCTION public.trg_format_name();
DROP TRIGGER IF EXISTS format_name ON public.custom_follow_ups;
CREATE TRIGGER format_name BEFORE INSERT OR UPDATE OF client_name ON public.custom_follow_ups FOR EACH ROW EXECUTE FUNCTION public.trg_format_name();

UPDATE public.clients SET name = public.format_person_name(name) WHERE name IS DISTINCT FROM public.format_person_name(name);
UPDATE public.profiles SET name = public.format_person_name(name) WHERE name IS DISTINCT FROM public.format_person_name(name);
UPDATE public.orders SET client_name = public.format_person_name(client_name) WHERE client_name IS DISTINCT FROM public.format_person_name(client_name);
UPDATE public.delivery_route_stops SET client_name = public.format_person_name(client_name) WHERE client_name IS DISTINCT FROM public.format_person_name(client_name);
UPDATE public.custom_follow_ups SET client_name = public.format_person_name(client_name) WHERE client_name IS DISTINCT FROM public.format_person_name(client_name);