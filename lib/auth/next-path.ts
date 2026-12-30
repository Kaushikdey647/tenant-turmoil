const BASE = "http://site.invalid";

/**
 * Where to go after sign-in, limited to paths on this site (open-redirect safe).
 * Parsing first normalises what browsers would: backslashes, tabs, dot segments.
 * Falls back to "/" for anything else, and for the auth pages themselves.
 */
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/")) return "/";

  let url: URL;
  try {
    url = new URL(next, BASE);
  } catch {
    return "/";
  }

  const { origin, pathname, search, hash } = url;
  // "/.//example.com" stays on BASE but normalises to "//example.com".
  if (origin !== BASE || pathname.startsWith("//")) return "/";
  if (pathname === "/login" || pathname.startsWith("/auth/")) return "/";
  return `${pathname}${search}${hash}`;
}

/** Login URL that returns to `next` afterwards. */
export function loginHref(next: unknown, { error = false } = {}): string {
  const params = new URLSearchParams();
  if (error) params.set("error", "auth");
  const path = safeNextPath(next);
  if (path !== "/") params.set("next", path);
  const query = params.toString();
  return query ? `/login?${query}` : "/login";
}
