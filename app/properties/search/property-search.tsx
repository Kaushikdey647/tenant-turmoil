"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { SearchIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { PROPERTY_SEARCH_MAX_QUERY_LENGTH } from "@/lib/data/properties";
import { SEARCH_INPUT_ID, SEARCH_PATH } from "@/lib/search-path";
import { cn } from "@/lib/utils";

const TYPING_PAUSE_MS = 250;

type Props = {
  initialQuery: string;
  /** Result summary, read out by screen readers when it changes. */
  status: string;
  /** Results for the query in the URL. */
  children: ReactNode;
};

/** Search bar that updates the results below it as the person types. */
export function PropertySearch({ initialQuery, status, children }: Props) {
  const router = useRouter();
  const [text, setText] = useState(initialQuery);
  const [searching, startSearch] = useTransition();
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  function search(value: string) {
    clearTimeout(timerRef.current);
    // Start from the current URL to keep the chosen list or map view.
    const params = new URLSearchParams(window.location.search);
    const query = value.trim();
    if (query) params.set("q", query);
    else params.delete("q");
    const qs = params.toString();
    startSearch(() => {
      router.replace(qs ? `${SEARCH_PATH}?${qs}` : SEARCH_PATH, { scroll: false });
    });
  }

  function onChange(value: string) {
    setText(value);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => search(value), TYPING_PAUSE_MS);
  }

  return (
    <>
      <form
        action={SEARCH_PATH}
        role="search"
        className="sticky top-[calc(3rem+env(safe-area-inset-top))] z-40 -mx-4 bg-background px-4 py-3 md:static md:mx-0 md:px-0 md:pt-0 md:pb-6"
        onSubmit={(e) => {
          e.preventDefault();
          search(text);
          // Puts the phone keyboard away so the results are visible.
          document.getElementById(SEARCH_INPUT_ID)?.blur();
        }}
      >
        <div className="relative">
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-muted-foreground [&_svg]:size-5"
          >
            {searching ? <Spinner /> : <SearchIcon />}
          </span>
          <Input
            id={SEARCH_INPUT_ID}
            name="q"
            type="search"
            value={text}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Search by address or area"
            aria-label="Search flats"
            maxLength={PROPERTY_SEARCH_MAX_QUERY_LENGTH}
            autoFocus={!initialQuery}
            autoComplete="off"
            enterKeyHint="search"
            className="rounded-full pr-4 pl-12 md:h-12 md:pr-4 md:pl-12 md:text-base"
          />
        </div>
      </form>
      <p role="status" className="sr-only">
        {searching ? "Searching" : status}
      </p>
      <div
        aria-busy={searching}
        className={cn("transition-opacity", searching && "opacity-60")}
      >
        {children}
      </div>
    </>
  );
}
