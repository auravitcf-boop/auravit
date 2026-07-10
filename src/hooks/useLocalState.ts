import { useEffect, useState } from "react";

export function useHydrated() {
  const [h, setH] = useState(false);
  useEffect(() => setH(true), []);
  return h;
}

/**
 * Subscribe to a localStorage-backed value that emits `auravit:<key>` events on write.
 */
export function useLocalValue<T>(key: string, read: () => T): T {
  const [value, setValue] = useState<T>(read);

  useEffect(() => {
    setValue(read());
    const handler = () => setValue(read());
    const evt = `auravit:${key}`;
    window.addEventListener(evt, handler as EventListener);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(evt, handler as EventListener);
      window.removeEventListener("storage", handler);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return value;
}
