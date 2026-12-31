"use client";

import { useRef, useState, type PointerEvent } from "react";
import { StarIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const RATING_REQUIRED = "Choose a rating from 1 to 5";

const STARS = [1, 2, 3, 4, 5];
/** Gap between neighbouring stars when several fill or bounce at once. */
const STAGGER_MS = 35;

/** Moves focus to a picker, so an unanswered rating is easy to find and fix. */
export function focusRatingPicker(id: string) {
  document.getElementById(id)?.querySelector("input")?.focus();
}

/**
 * Row of stars to tap, or slide along with a finger or mouse. The stars are
 * radio buttons underneath, which gives keyboard and screen reader support.
 */
export function RatingPicker({
  id,
  label,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  /** Null until the person chooses. */
  value: number | null;
  onChange: (rating: number) => void;
  error?: string | null;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const slidingRef = useRef(false);
  /** Star under the pointer; nothing is chosen until it is released. */
  const [preview, setPreview] = useState<number | null>(null);
  /** Stars filled before the last change, so new ones fill in sequence. */
  const [filledBefore, setFilledBefore] = useState(0);
  const filled = preview ?? value ?? 0;

  function show(next: number | null) {
    if (next === preview) return;
    setFilledBefore(filled);
    setPreview(next);
  }

  function starAt(e: PointerEvent<HTMLDivElement>): number {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    const star = Math.ceil(((e.clientX - left) / width) * STARS.length);
    return Math.min(STARS.length, Math.max(1, star));
  }

  function choose(rating: number) {
    setFilledBefore(filled);
    onChange(rating);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    rowRef.current?.querySelectorAll("[data-star]").forEach((star, i) => {
      if (i >= rating) return;
      star.animate(
        { transform: ["scale(1)", "scale(1.18) rotate(-8deg)", "scale(1)"] },
        { duration: 320, delay: i * STAGGER_MS, easing: "ease-out" },
      );
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <span id={`${id}-label`} className="text-sm font-medium">
        {label}
      </span>
      <div className="flex w-fit flex-col gap-1">
        <div
          id={id}
          ref={rowRef}
          role="radiogroup"
          aria-labelledby={`${id}-label`}
          aria-describedby={error ? `${id}-scale ${id}-error` : `${id}-scale`}
          aria-required
          aria-invalid={error ? true : undefined}
          // Sideways slides pick a rating; up and down still scrolls the page.
          className="-mx-0.5 flex w-fit cursor-pointer touch-pan-y select-none"
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            slidingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            show(starAt(e));
          }}
          onPointerMove={(e) => {
            if (!e.isPrimary) return;
            if (slidingRef.current || e.pointerType === "mouse") show(starAt(e));
          }}
          onPointerUp={(e) => {
            if (!slidingRef.current) return;
            slidingRef.current = false;
            const star = starAt(e);
            choose(star);
            // A slide may end away from the star it began on; arrow keys
            // should carry on from the chosen one.
            e.currentTarget
              .querySelectorAll("input")
              [star - 1]?.focus({ preventScroll: true });
            if (e.pointerType !== "mouse") setPreview(null);
          }}
          onPointerCancel={() => {
            slidingRef.current = false;
            show(null);
          }}
          onPointerLeave={() => {
            if (!slidingRef.current) show(null);
          }}
        >
          {STARS.map((star) => {
            const isFilled = star <= filled;
            return (
              <span
                key={star}
                className="relative flex size-12 items-center justify-center rounded-lg has-focus-visible:ring-3 has-focus-visible:ring-ring/50 md:size-9"
              >
                <input
                  type="radio"
                  name={id}
                  value={star}
                  checked={value === star}
                  onChange={() => choose(star)}
                  aria-label={star === 1 ? "1 star" : `${star} stars`}
                  className="absolute inset-0 cursor-pointer appearance-none outline-none"
                />
                <span
                  aria-hidden
                  data-star
                  className="pointer-events-none relative size-11 md:size-8"
                >
                  <span
                    className={cn(
                      "absolute inset-0 transition-transform duration-200 motion-reduce:transition-none",
                      star === preview && "scale-115",
                    )}
                  >
                    <StarIcon
                      strokeWidth={1.5}
                      className="absolute inset-0 size-full text-muted-foreground/60"
                    />
                    <StarIcon
                      strokeWidth={1.5}
                      className={cn(
                        "absolute inset-0 size-full fill-star text-star transition-[scale,opacity] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none",
                        isFilled ? "scale-100 opacity-100" : "scale-50 opacity-0",
                      )}
                      style={{
                        transitionDelay: isFilled
                          ? `${Math.max(0, star - filledBefore - 1) * STAGGER_MS}ms`
                          : "0ms",
                      }}
                    />
                  </span>
                </span>
              </span>
            );
          })}
        </div>
        <p
          id={`${id}-scale`}
          className="flex justify-between gap-3 text-xs text-muted-foreground"
        >
          <span>1 = never</span> <span>3 = maybe</span>{" "}
          <span>5 = definitely</span>
        </p>
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
