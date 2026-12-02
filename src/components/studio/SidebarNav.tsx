"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "", label: "Tableau de bord", exact: true },
  { href: "/projets", label: "Projets" },
  { href: "/medias", label: "Médiathèque" },
  { href: "/ia", label: "Studio IA" },
  { href: "/marque", label: "Identité" },
  { href: "/equipe", label: "Équipe" },
];

export function SidebarNav({ orgSlug }: { orgSlug: string }) {
  const pathname = usePathname();
  const base = `/${orgSlug}`;

  return (
    <nav className="flex flex-col gap-0.5">
      {ITEMS.map((item) => {
        const href = `${base}${item.href}`;
        const active = item.exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={item.href}
            href={href}
            className={cn(
              "group relative flex items-center justify-between rounded px-3 py-2 text-body transition-colors",
              active
                ? "bg-paper-50/10 text-paper-50"
                : "text-paper-200/60 hover:bg-paper-50/[0.06] hover:text-paper-100",
            )}
          >
            <span>{item.label}</span>
            {active ? <span className="h-1 w-1 rounded-full bg-brass-400" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}
