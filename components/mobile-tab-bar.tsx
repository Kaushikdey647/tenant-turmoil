"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CirclePlusIcon,
  HouseIcon,
  LogOutIcon,
  SearchIcon,
  UserIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SEARCH_PATH } from "@/lib/search-path";
import { cn } from "@/lib/utils";

type Props = {
  signedIn: boolean;
  firstName: string;
  logInHref: string;
  onSearchClick: (e: React.MouseEvent) => void;
  onSignOut: () => void;
};

const tabClass =
  "flex h-14 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-medium text-muted-foreground outline-none transition-colors active:bg-muted focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50 aria-[current=page]:text-primary [&_svg]:h-7 [&_svg]:w-12 [&_svg]:rounded-full [&_svg]:py-1 [&_svg]:transition-colors aria-[current=page]:[&_svg]:bg-primary aria-[current=page]:[&_svg]:text-primary-foreground";

/** Phone-only bottom navigation; desktop uses the links in the header. */
export function MobileTabBar({
  signedIn,
  firstName,
  logInHref,
  onSearchClick,
  onSignOut,
}: Props) {
  const pathname = usePathname();
  const adding = pathname === "/properties/new";
  const searching = pathname === SEARCH_PATH;
  const tabs = [
    {
      href: "/",
      label: "Home",
      icon: HouseIcon,
      active: pathname !== "/login" && !searching && !adding,
    },
    {
      href: SEARCH_PATH,
      label: "Search",
      icon: SearchIcon,
      active: searching,
      onClick: onSearchClick,
    },
    { href: "/properties/new", label: "Add", icon: CirclePlusIcon, active: adding },
  ];

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <div className="grid grid-cols-4">
        {tabs.map(({ href, label, icon: Icon, active, onClick }) => (
          <Link
            key={href}
            href={href}
            onClick={onClick}
            aria-current={active ? "page" : undefined}
            className={tabClass}
          >
            <Icon aria-hidden strokeWidth={active ? 2.4 : 1.8} />
            {label}
          </Link>
        ))}
        {signedIn ? (
          <DropdownMenu>
            <DropdownMenuTrigger className={cn(tabClass, "aria-expanded:text-foreground")}>
              <UserIcon aria-hidden strokeWidth={1.8} />
              Account
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top" className="mr-2 w-56">
              <DropdownMenuLabel className="font-normal">
                Signed in as {firstName}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="min-h-11" onSelect={onSignOut}>
                <LogOutIcon data-icon="inline-start" />
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Link
            href={logInHref}
            aria-current={pathname === "/login" ? "page" : undefined}
            className={tabClass}
          >
            <UserIcon aria-hidden strokeWidth={pathname === "/login" ? 2.4 : 1.8} />
            Log in
          </Link>
        )}
      </div>
    </nav>
  );
}
