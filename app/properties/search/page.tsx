import { createClient } from "@/lib/supabase/server";
import {
  PROPERTIES_PAGE_SIZE,
  fetchPropertiesSearchPage,
  normalizePropertySearchQuery,
} from "@/lib/data/properties";
import { parseResultsView } from "@/lib/results-view";
import { PropertyResults } from "@/components/property-results";
import { PropertySearch } from "./property-search";

type Props = {
  searchParams: Promise<{ q?: string | string[]; view?: string | string[] }>;
};

export default async function PropertySearchPage({ searchParams }: Props) {
  const { q, view } = await searchParams;
  const rawQuery = typeof q === "string" ? q.trim() : "";
  const query = normalizePropertySearchQuery(rawQuery);

  const items = query
    ? await fetchPropertiesSearchPage(await createClient(), query, 0)
    : [];
  const hasMore = items.length === PROPERTIES_PAGE_SIZE;

  let status = "";
  if (query) {
    status =
      items.length === 0
        ? `No flats match “${query}”.`
        : `${items.length}${hasMore ? " or more" : ""} ${items.length === 1 ? "result" : "results"}`;
  }

  return (
    <main className="flex flex-1 flex-col bg-background px-4 pb-5 md:py-10">
      <div className="mx-auto flex w-full max-w-5xl flex-col">
        <h1 className="sr-only">Search flats</h1>
        <PropertySearch initialQuery={rawQuery} status={status}>
          {query ? (
            <PropertyResults
              key={query}
              query={query}
              initialItems={items}
              initialHasMore={hasMore}
              initialView={parseResultsView(view)}
              emptyMessage={status}
            />
          ) : (
            <p className="py-10 text-center text-muted-foreground">
              Type a street, building or area in Bengaluru.
            </p>
          )}
        </PropertySearch>
      </div>
    </main>
  );
}
