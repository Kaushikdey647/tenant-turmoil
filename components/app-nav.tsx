"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { ChevronLeftIcon, LogOutIcon, SearchIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { avatarUrlFromUser, firstNameFromUser } from "@/lib/auth/display-name";
import { loginHref } from "@/lib/auth/next-path";
import { SEARCH_INPUT_ID, SEARCH_PATH } from "@/lib/search-path";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

type AppNavProps = {
  user: User | null;
};

/** Parent screen for pages that sit below a tab; installed apps have no browser back button. */
function backTarget(pathname: string): { href: string; label: string } | null {
  if (pathname === "/" || pathname === SEARCH_PATH) return null;
  return { href: "/", label: "Home" };
}

export function AppNav({ user: serverUser }: AppNavProps) {
  const [user, setUser] = useState(serverUser);

  useEffect(() => {
    setUser(serverUser);
  }, [serverUser]);

  useEffect(() => {
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const pathname = usePathname();
  const searchParams = useSearchParams();
  const back = backTarget(pathname);
  const query = searchParams.toString();
  // On the login page itself, keep the destination it was opened with.
  const logInHref = loginHref(
    pathname === "/login"
      ? searchParams.get("next")
      : query
        ? `${pathname}?${query}`
        : pathname,
  );
  const first = firstNameFromUser(user);
  const avatarUrl = avatarUrlFromUser(user);

  /** Already on the search page: go to its search bar and keep the results. */
  function onSearchClick(e: React.MouseEvent) {
    if (pathname !== SEARCH_PATH) return;
    e.preventDefault();
    document.getElementById(SEARCH_INPUT_ID)?.focus();
  }

  const searchLink = (
    <Button variant="ghost" size="icon" asChild>
      <Link href={SEARCH_PATH} aria-label="Search" onClick={onSearchClick}>
        <SearchIcon className="size-5" />
      </Link>
    </Button>
  );

  function signOut() {
    window.location.assign("/auth/sign-out");
  }

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b pt-[env(safe-area-inset-top)] border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto relative flex h-12 max-w-5xl items-center justify-center gap-4 px-4 md:h-14 md:justify-between">
          {back ? (
            <Link
              href={back.href}
              className="absolute left-1 flex h-11 items-center pr-3 text-sm font-medium text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-60 md:hidden"
            >
              <ChevronLeftIcon aria-hidden className="size-6" />
              {back.label}
            </Link>
          ) : null}
          <Link
            href="/"
            className="flex h-11 items-center text-base font-semibold tracking-tight text-foreground md:text-lg"
          >
            Tenant Turmoil
          </Link>
          <div className="absolute right-2 md:hidden">{searchLink}</div>
          <nav className="hidden items-center gap-2 md:flex">
            {searchLink}
            <Button variant="ghost" asChild>
              <Link href="/properties/new">Add a flat</Link>
            </Button>
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="flex items-center gap-2 px-2"
                    type="button"
                  >
                    <Avatar className="size-8">
                      {avatarUrl ? (
                        <AvatarImage src={avatarUrl} alt="" />
                      ) : null}
                      <AvatarFallback className="text-xs">
                        {first.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="max-w-[10rem] truncate text-sm font-medium">
                      {first}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel className="font-normal">
                    Signed in as {first}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => void signOut()}>
                    <LogOutIcon data-icon="inline-start" />
                    Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button variant="outline" asChild>
                <Link href={logInHref}>Log in</Link>
              </Button>
            )}
          </nav>
        </div>
      </header>
      <MobileTabBar
        signedIn={user !== null}
        firstName={first}
        logInHref={logInHref}
        onSearchClick={onSearchClick}
        onSignOut={signOut}
      />
    </>
  );
}
