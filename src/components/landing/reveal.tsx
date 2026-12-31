import type { ReactNode } from "react";
import { useCallback } from "react";

interface RevealProps {
  children: ReactNode;
  delay?: number;
  distance?: number;
  duration?: number;
}

export function Reveal({
  children,
  delay = 0,
  distance = 28,
  duration = 0.65,
}: RevealProps) {
  // Keep prerendered content visible if it starts in the viewport.
  const observe = useCallback((element: HTMLDivElement | null) => {
    if (!element) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      element.dataset.visible = String(entry.isIntersecting);
      if (entry.isIntersecting) {
        observer.disconnect();
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const timing = {
    "--rise": `${distance}px`,
    "--duration": `${duration}s`,
    transitionDelay: `${delay}s`,
    animationDelay: `${delay}s`,
  };
  return (
    <div className="landing-reveal" ref={observe} style={timing}>
      {children}
    </div>
  );
}
