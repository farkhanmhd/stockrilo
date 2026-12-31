import { redirect, useNavigate } from "@tanstack/react-router";
import type { PropsWithChildren } from "react";
import { createContext, use, useCallback, useEffect } from "react";
import { authClient } from "@/modules/auth/auth.client";
import { useActiveSession } from "@/modules/auth/hooks/use-active-session";

export async function requireSession() {
  const session = await authClient.GetSession().catch(() => null);
  if (!session) {
    throw redirect({ to: "/login", replace: true });
  }
  return { sessionId: session.id };
}

const SessionContext = createContext<string | null>(null);
const DetailsContext =
  createContext<ReturnType<typeof useActiveSession>>(undefined);
export function useSessionDetails() {
  return use(DetailsContext);
}
export function useSessionName() {
  const session = useSessionDetails();
  return session === undefined ? undefined : (session?.name ?? null);
}

export function SessionProvider({
  sessionId,
  children,
}: PropsWithChildren<{ sessionId: string }>) {
  const navigate = useNavigate();
  const session = useActiveSession();
  useEffect(() => {
    if (session !== undefined && session?.id !== sessionId) {
      navigate({ to: "/login", replace: true });
    }
  }, [session, sessionId, navigate]);
  useEffect(() => {
    const sync = async () => {
      const id = await authClient.GetActiveSessionId().catch(() => null);
      if (id !== sessionId) {
        await navigate({ to: "/login", replace: true });
      }
    };
    window.addEventListener("pageshow", sync);
    return () => window.removeEventListener("pageshow", sync);
  }, [sessionId, navigate]);
  const details = session && session.id !== sessionId ? null : session;
  return (
    <SessionContext value={sessionId}>
      <DetailsContext value={details}>{children}</DetailsContext>
    </SessionContext>
  );
}
export function useLogout() {
  const id = use(SessionContext);
  const navigate = useNavigate();
  return useCallback(async () => {
    if (!id) {
      throw new Error("Missing session");
    }
    await authClient.Logout(id);
    await navigate({ to: "/login", replace: true });
  }, [id, navigate]);
}
