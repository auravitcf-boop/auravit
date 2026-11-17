import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session, User } from "@supabase/supabase-js";

export type AuthState = {
  session: Session | null;
  user: User | null;
  isAdmin: boolean;
  loading: boolean;
  /** true assim que a sessão foi lida (sem esperar a checagem de admin). */
  sessionReady: boolean;
};

// Compartilha a checagem de papel entre todos os componentes que usam useAuth,
// evitando uma consulta ao banco por componente montado.
const adminCache = new Map<string, Promise<boolean>>();
function fetchIsAdmin(userId: string): Promise<boolean> {
  let p = adminCache.get(userId);
  if (!p) {
    p = Promise.resolve(
      supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle(),
    ).then(({ data, error }) => {
      if (error) {
        adminCache.delete(userId);
        return false;
      }
      return !!data;
    });
    adminCache.set(userId, p);
  }
  return p;
}

export function useAuth(): AuthState {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    let lastUserId: string | null | undefined = undefined;

    const check = async (s: Session | null, { initial = false } = {}) => {
      if (!mounted) return;
      const nextUserId = s?.user?.id ?? null;
      const userChanged = nextUserId !== lastUserId;
      lastUserId = nextUserId;

      setSession(s);
      setSessionReady(true);

      // Only re-fetch role / toggle loading when the user actually changed
      // (initial load, sign-in, sign-out). Token refreshes on tab focus
      // must not flip `loading`, or consumers unmount and lose local state.
      if (!initial && !userChanged) return;

      if (s?.user) {
        const admin = await fetchIsAdmin(s.user.id);
        if (!mounted) return;
        setIsAdmin(admin);
      } else {
        setIsAdmin(false);
      }
      setLoading(false);
    };

    supabase.auth.getSession().then(({ data }) => check(data.session, { initial: true }));

    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      check(s);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return { session, user: session?.user ?? null, isAdmin, loading, sessionReady };
}
