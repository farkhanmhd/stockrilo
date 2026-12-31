import { scroll, useMotionValue } from "framer-motion";
import { useEffect, useRef } from "react";

export function useLandingScroll(
  effect: "register" | "stories",
  settled = false
) {
  const target = useRef<HTMLDivElement>(null);
  const progress = useMotionValue(0);

  useEffect(() => {
    const element = target.current;
    if (!element || settled) {
      return;
    }
    const media = window.matchMedia(
      "(min-width: 48rem) and (prefers-reduced-motion: no-preference)"
    );
    let unsubscribe: (() => void) | undefined;
    const update = () => {
      unsubscribe?.();
      unsubscribe = undefined;
      if (media.matches) {
        unsubscribe = scroll((value) => progress.set(value), {
          target: element,
          offset:
            effect === "register"
              ? ["start end", "start 25%"]
              : ["start center", "end center"],
        });
      }
    };
    update();
    media.addEventListener("change", update);
    return () => {
      media.removeEventListener("change", update);
      unsubscribe?.();
    };
  }, [effect, progress, settled]);

  return { target, progress };
}
