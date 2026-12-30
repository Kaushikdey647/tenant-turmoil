"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { PropertyListItem } from "@/lib/data/properties";
import { PROPERTIES_PAGE_SIZE } from "@/lib/data/properties";
import type { ResultsView } from "@/lib/results-view";
import { PropertiesResultsMap } from "@/components/properties-results-map";
import { PropertyCard } from "@/components/property-card";
import { ViewToggle } from "@/components/view-toggle";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

type Props = {
  /** Search text; leave out to list every property. */
  query?: string;
  initialItems: PropertyListItem[];
  initialHasMore: boolean;
  initialView: ResultsView;
  emptyMessage: string;
};

/** Listings as a list and a map, loading more as the list scrolls. */
export function PropertyResults({
  query,
  initialItems,
  initialHasMore,
  initialView,
  emptyMessage,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [items, setItems] = useState(initialItems);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState<ResultsView>(initialView);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const setViewAndUrl = useCallback(
    (next: ResultsView) => {
      setView(next);
      const params = new URLSearchParams(window.location.search);
      if (next === "map") params.set("view", "map");
      else params.delete("view");
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router],
  );

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    const nextPage = page + 1;
    try {
      const res = await fetch(
        query
          ? `/api/properties/search?q=${encodeURIComponent(query)}&page=${nextPage}`
          : `/api/properties?page=${nextPage}`,
      );
      if (!res.ok) throw new Error("load failed");
      const data = (await res.json()) as {
        items: PropertyListItem[];
        hasMore: boolean;
      };
      setItems((prev) => [...prev, ...data.items]);
      setPage(nextPage);
      setHasMore(data.hasMore);
    } catch {
      setHasMore(false);
    } finally {
      setLoading(false);
    }
  }, [hasMore, loading, page, query]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const first = entries[0];
        if (first?.isIntersecting) {
          void loadMore();
        }
      },
      { rootMargin: "200px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [loadMore]);

  if (items.length === 0) {
    return (
      <p className="py-10 text-center text-muted-foreground">{emptyMessage}</p>
    );
  }

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:gap-4 lg:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <ViewToggle view={view} onChange={setViewAndUrl} />

        <div
          className={
            view === "list"
              ? "flex flex-col gap-3"
              : "hidden flex-col gap-3 lg:flex"
          }
        >
          {items.map((p) => (
            <PropertyCard key={p.id} property={p} />
          ))}
          <div ref={sentinelRef} className="h-4 w-full" aria-hidden />
          {loading ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : null}
          {!hasMore && items.length >= PROPERTIES_PAGE_SIZE ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              You have reached the end.
            </p>
          ) : null}
        </div>
      </div>

      <div
        className={
          view === "map"
            ? "w-full min-w-0 lg:sticky lg:top-20 lg:w-[min(100%,480px)] lg:shrink-0"
            : "hidden w-full min-w-0 lg:block lg:sticky lg:top-20 lg:w-[min(100%,480px)] lg:shrink-0"
        }
      >
        <PropertiesResultsMap items={items} />
        {view === "map" && hasMore ? (
          <div className="mt-3 lg:hidden">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={loading}
              onClick={() => void loadMore()}
            >
              {loading ? "Loading…" : "Load more listings"}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
