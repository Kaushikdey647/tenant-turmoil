import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import {
  COMMUNITY_AUTOCOMPLETE_LIMIT,
  escapeIlikePattern,
  mergePhotonAndCommunity,
} from "@/lib/places/merge-autocomplete";
import {
  buildPhotonAutocompleteUrl,
  normalizePhotonAutocompleteQuery,
  parsePhotonGeoJson,
  PHOTON_AUTOCOMPLETE_MAX_RAW_QUERY_LENGTH,
  PHOTON_AUTOCOMPLETE_MIN_QUERY_LENGTH,
} from "@/lib/places/photon";
import type { CommunityPlaceRow } from "@/lib/places/types";
import { createClient } from "@/lib/supabase/server";

const USER_AGENT = "TenantTurmoil/1.0 (address autocomplete; contact via repo)";

const CACHE_SECONDS = 86_400;

/** Throws on failure, so only successful lookups are cached. */
const fetchPhotonSuggestions = unstable_cache(
  async (normalizedQuery: string) => {
    const res = await fetch(buildPhotonAutocompleteUrl(normalizedQuery), {
      headers: { "User-Agent": USER_AGENT },
    });
    if (!res.ok) throw new Error(`Photon responded with ${res.status}`);
    return parsePhotonGeoJson(await res.json());
  },
  ["photon-autocomplete"],
  { revalidate: CACHE_SECONDS },
);

async function fetchCommunityRows(normalizedQuery: string): Promise<CommunityPlaceRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("community_places")
    .select("id, display_label, latitude, longitude")
    .ilike("display_label", `%${escapeIlikePattern(normalizedQuery)}%`)
    .order("created_at", { ascending: false })
    .limit(COMMUNITY_AUTOCOMPLETE_LIMIT * 3);

  if (error) {
    console.error("community_places autocomplete:", error);
    return [];
  }
  return data as CommunityPlaceRow[];
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const normalized = normalizePhotonAutocompleteQuery(q);

  if (
    normalized.length < PHOTON_AUTOCOMPLETE_MIN_QUERY_LENGTH ||
    q.length > PHOTON_AUTOCOMPLETE_MAX_RAW_QUERY_LENGTH
  ) {
    return NextResponse.json(
      {
        error: `Query must be between ${PHOTON_AUTOCOMPLETE_MIN_QUERY_LENGTH} and ${PHOTON_AUTOCOMPLETE_MAX_RAW_QUERY_LENGTH} characters.`,
      },
      { status: 400 },
    );
  }

  const [photon, communityRows] = await Promise.all([
    fetchPhotonSuggestions(normalized).catch((error: unknown) => {
      console.error("photon autocomplete:", error);
      return null;
    }),
    fetchCommunityRows(normalized),
  ]);

  if (photon === null && communityRows.length === 0) {
    return NextResponse.json(
      { error: "Address search is temporarily unavailable." },
      { status: 502 },
    );
  }

  return NextResponse.json({
    suggestions: mergePhotonAndCommunity(photon ?? [], communityRows),
  });
}
