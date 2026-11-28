"use client";

import {
  Children,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return reduced;
}

export function useInViewOnce(threshold = 0.18) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold, rootMargin: "0px 0px -40px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, inView };
}

export function FadeIn({
  children,
  delayMs = 0,
  durationMs = 600,
  yOffset = 14,
  blur = false,
  className = "",
}: {
  children: ReactNode;
  delayMs?: number;
  durationMs?: number;
  yOffset?: number;
  blur?: boolean;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const shown = reduced || mounted;
  const style: CSSProperties = reduced
    ? {}
    : {
        opacity: shown ? 1 : 0,
        transform: shown ? "translate3d(0, 0, 0)" : `translate3d(0, ${yOffset}px, 0)`,
        filter: blur ? (shown ? "blur(0px)" : "blur(4px)") : undefined,
        transitionProperty: blur ? "opacity, transform, filter" : "opacity, transform",
        transitionDuration: `${durationMs}ms`,
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
        transitionDelay: `${delayMs}ms`,
      };

  return (
    <div style={style} className={className}>
      {children}
    </div>
  );
}

export function RevealOnScroll({
  children,
  delayMs = 0,
  durationMs = 650,
  yOffset = 20,
  blur = true,
  threshold = 0.16,
  className = "",
}: {
  children: ReactNode;
  delayMs?: number;
  durationMs?: number;
  yOffset?: number;
  blur?: boolean;
  threshold?: number;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useInViewOnce(threshold);
  const shown = reduced || inView;

  const style: CSSProperties = reduced
    ? {}
    : {
        opacity: shown ? 1 : 0,
        transform: shown ? "translate3d(0, 0, 0)" : `translate3d(0, ${yOffset}px, 0)`,
        filter: blur ? (shown ? "blur(0px)" : "blur(4px)") : undefined,
        transitionProperty: blur ? "opacity, transform, filter" : "opacity, transform",
        transitionDuration: `${durationMs}ms`,
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
        transitionDelay: `${delayMs}ms`,
      };

  return (
    <div ref={ref} style={style} className={className}>
      {children}
    </div>
  );
}

export function StaggerChildren({
  children,
  baseDelayMs = 0,
  stepDelayMs = 90,
  className = "",
}: {
  children: ReactNode;
  baseDelayMs?: number;
  stepDelayMs?: number;
  className?: string;
}) {
  const items = Children.toArray(children);

  return (
    <div className={className}>
      {items.map((child, idx) => (
        <RevealOnScroll key={idx} delayMs={baseDelayMs + idx * stepDelayMs}>
          {child}
        </RevealOnScroll>
      ))}
    </div>
  );
}

export function AnimatedProgressBar({
  value,
  max = 100,
  barClassName = "bg-[#b9572d]",
  trackClassName = "bg-[#e9dcc8]",
  heightClassName = "h-2",
  delayMs = 150,
  immediate = false,
  label,
}: {
  value: number;
  max?: number;
  barClassName?: string;
  trackClassName?: string;
  heightClassName?: string;
  delayMs?: number;
  immediate?: boolean;
  label?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useInViewOnce(0.2);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (!immediate) return;
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, [immediate]);

  const pct = Math.max(0, Math.min(1, value / Math.max(1, max)));
  const active = reduced || (immediate ? mounted : inView);

  return (
    <div
      ref={ref}
      role={label ? "progressbar" : undefined}
      aria-label={label}
      aria-valuenow={label ? value : undefined}
      aria-valuemin={label ? 0 : undefined}
      aria-valuemax={label ? max : undefined}
      className={`w-full overflow-hidden rounded-full ${heightClassName} ${trackClassName}`}
    >
      <div
        className={`h-full w-full origin-left rounded-full ${barClassName}`}
        style={
          reduced
            ? { transform: `scaleX(${pct})` }
            : {
                transform: active ? `scaleX(${pct})` : "scaleX(0)",
                transitionProperty: "transform",
                transitionDuration: "900ms",
                transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
                transitionDelay: `${delayMs}ms`,
              }
        }
      />
    </div>
  );
}

export function AnimatedCounter({
  target,
  suffix = "",
  durationMs = 950,
  delayMs = 150,
  immediate = false,
  className = "",
}: {
  target: number;
  suffix?: string;
  durationMs?: number;
  delayMs?: number;
  immediate?: boolean;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useInViewOnce(0.2);
  const [display, setDisplay] = useState(immediate ? 0 : 0);

  useEffect(() => {
    if (reduced || (!immediate && !inView)) return;

    let frameId = 0;
    let startTime = 0;
    const timer = window.setTimeout(() => {
      const step = (ts: number) => {
        if (!startTime) startTime = ts;
        const elapsed = ts - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplay(Math.round(eased * target));
        if (progress < 1) {
          frameId = requestAnimationFrame(step);
        }
      };
      frameId = requestAnimationFrame(step);
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
      if (frameId) cancelAnimationFrame(frameId);
    };
  }, [target, durationMs, delayMs, immediate, inView, reduced]);

  return (
    <span ref={ref} className={className}>
      {reduced ? target : display}
      {suffix}
    </span>
  );
}

export function ParallaxLayer({
  children,
  speed = 0.08,
  className = "",
}: {
  children: ReactNode;
  speed?: number;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const [offsetY, setOffsetY] = useState(0);

  useEffect(() => {
    if (reduced) return;

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const raw = window.scrollY * speed;
        const clamped = Math.max(-44, Math.min(44, raw));
        setOffsetY(clamped);
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [speed, reduced]);

  return (
    <div
      className={className}
      style={
        reduced
          ? undefined
          : {
              transform: `translate3d(0, ${offsetY}px, 0)`,
              willChange: "transform",
            }
      }
    >
      {children}
    </div>
  );
}
