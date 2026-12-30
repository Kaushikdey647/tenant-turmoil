import type { NextConfig } from "next";

function supabaseUrl(): URL | undefined {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return undefined;
  try {
    return new URL(raw);
  } catch {
    return undefined;
  }
}

const url = supabaseUrl();

const nextConfig: NextConfig = {
  async redirects() {
    // The browse page became the home page.
    return [{ source: "/properties", destination: "/", permanent: false }];
  },
  images: url
    ? {
        remotePatterns: [
          {
            protocol: url.protocol === "http:" ? "http" : "https",
            hostname: url.hostname,
            pathname: "/storage/v1/object/public/**",
          },
        ],
      }
    : undefined,
};

export default nextConfig;
