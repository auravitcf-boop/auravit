CREATE OR REPLACE FUNCTION public.sync_route_completion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_route_id uuid;
  v_total int;
  v_done int;
  v_status text;
BEGIN
  v_route_id := COALESCE(NEW.route_id, OLD.route_id);
  IF v_route_id IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT status INTO v_status FROM public.delivery_routes WHERE id = v_route_id;
  IF v_status IS NULL OR v_status = 'archived' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT count(*), count(*) FILTER (WHERE done) INTO v_total, v_done
  FROM public.delivery_route_stops WHERE route_id = v_route_id;

  IF v_total > 0 AND v_done = v_total THEN
    UPDATE public.delivery_routes
       SET status = 'completed', released = false, updated_at = now()
     WHERE id = v_route_id AND (status <> 'completed' OR released = true);
  ELSE
    UPDATE public.delivery_routes
       SET status = 'active', updated_at = now()
     WHERE id = v_route_id AND status = 'completed';
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_route_completion ON public.delivery_route_stops;
CREATE TRIGGER trg_route_completion
AFTER INSERT OR UPDATE OR DELETE ON public.delivery_route_stops
FOR EACH ROW EXECUTE FUNCTION public.sync_route_completion();