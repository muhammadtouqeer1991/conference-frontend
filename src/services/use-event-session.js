"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { getCurrentUser, getApiError } from "./auth";

const EventSessionContext = createContext(null);

export function EventSessionProvider({ children }) {
  const [session, setSession] = useState({ user: null, loading: true, error: "" });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    let revision = 0;
    async function refresh() {
      const current = ++revision;
      try {
        const user = await getCurrentUser();
        if (active && current === revision) setSession({ user, loading: false, error: "" });
      } catch (failure) {
        if (!active || current !== revision) return;
        setSession({ user: null, loading: false, error: failure.response?.status === 401 ? "" : getApiError(failure) });
      }
    }
    function changed(event) {
      ++revision;
      setSession({ user: event.detail.user, loading: false, error: "" });
    }
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("event-auth-changed", changed);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("event-auth-changed", changed);
    };
  }, [attempt]);

  return <EventSessionContext.Provider value={{ ...session, retry }}>{children}</EventSessionContext.Provider>;
}

export default function useEventSession() {
  const session = useContext(EventSessionContext);
  if (!session) throw new Error("Event session provider is required.");
  return session;
}
