import {
  Alert02Icon,
  AlertCircleIcon,
  CheckmarkCircle02Icon,
  InformationCircleIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  DynamicIsland,
  DynamicIslandProvider,
  SIZE_PRESETS,
} from "@/components/ui/dynamic-island";
import type { ActionMessage, FeedbackKind } from "@/hooks/use-action-feedback";
import { ActionFeedbackContext } from "@/hooks/use-action-feedback";

const feedbackIcons = {
  success: { icon: CheckmarkCircle02Icon, className: "shrink-0 text-success" },
  warning: { icon: Alert02Icon, className: "shrink-0 text-warning" },
  error: { icon: AlertCircleIcon, className: "shrink-0 text-destructive" },
  info: { icon: InformationCircleIcon, className: "shrink-0 text-primary" },
} satisfies Record<
  FeedbackKind,
  { icon: typeof CheckmarkCircle02Icon; className: string }
>;

const messageKinds: Partial<Record<ActionMessage, FeedbackKind>> = {
  signedOut: "info",
  newSale: "info",
  categoryHidden: "info",
  itemRemoved: "info",
  categoryDeleted: "info",
  changesDiscarded: "warning",
  userDeactivated: "warning",
};

export function ActionFeedbackProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const [notice, setNotice] = useState<{
    message: ActionMessage;
    kind: FeedbackKind;
  } | null>(null);
  const notify = useCallback(
    (message: ActionMessage, kind = messageKinds[message] ?? "success") =>
      setNotice({ message, kind }),
    []
  );
  useEffect(() => {
    if (!notice) {
      return;
    }
    const timer = window.setTimeout(() => setNotice(null), 2800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return (
    <ActionFeedbackContext value={notify}>
      {children}
      <div
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-3 top-[calc(env(safe-area-inset-top,0px)+0.75rem)] z-[100] flex justify-center"
        role="status"
      >
        <AnimatePresence>
          {notice ? (
            <motion.div
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="max-w-full"
              exit={
                reduced
                  ? { opacity: 0 }
                  : {
                      opacity: 0,
                      scale: 0.88,
                      y: -8,
                      transition: { duration: 0.18, ease: "easeIn" },
                    }
              }
              initial={reduced ? false : { opacity: 0, scale: 0.88, y: -8 }}
              key="feedback"
              transition={{ duration: reduced ? 0 : 0.18 }}
            >
              <DynamicIslandProvider initialSize={SIZE_PRESETS.COMPACT_LONG}>
                <DynamicIsland id="action-feedback">
                  <span className="flex items-center justify-center gap-2 px-4 text-sm font-medium">
                    <HugeiconsIcon
                      aria-hidden="true"
                      {...feedbackIcons[notice.kind]}
                      size={18}
                    />
                    {t(`components.actionFeedback.${notice.message}`)}
                  </span>
                </DynamicIsland>
              </DynamicIslandProvider>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </ActionFeedbackContext>
  );
}
