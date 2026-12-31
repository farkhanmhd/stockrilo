import { useCallback, useRef, useState } from "react";
import type { ProfileResult } from "@/modules/auth/auth.client";
import { useProfileContext } from "./profile-context";

export function useCredentialEditor(name: "password" | "pin") {
  const {
    state,
    actions: { setEditor },
    meta,
  } = useProfileContext();
  const open = state.editor === name;
  const [pending, setPending] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const initialFocus = useCallback(
    () => content.current?.querySelector<HTMLElement>("input, fieldset button"),
    []
  );
  const onOpenChange = useCallback(
    (next: boolean) => {
      if (pending || (next && meta.disabled)) {
        return;
      }
      setEditor(next ? name : "idle");
    },
    [pending, meta.disabled, setEditor, name]
  );
  const run = useCallback(
    async (operation: Promise<ProfileResult>): Promise<ProfileResult> => {
      setPending(true);
      try {
        return await operation;
      } catch {
        return { status: "storageError" };
      } finally {
        setPending(false);
      }
    },
    []
  );
  return {
    open,
    onOpenChange,
    pending,
    disabled: meta.disabled && !open,
    content,
    initialFocus,
    run,
  };
}
