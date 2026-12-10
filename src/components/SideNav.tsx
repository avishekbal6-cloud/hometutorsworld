"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";


export type NavItem = { href: string; label: string };

// Side menu for a dashboard; the first item is its home page.
export function SideNav({ items, label }: { items: NavItem[]; label: string }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1.5 lg:flex-col">
      {items.map((i) => {
        const active = i.href === items[0].href ? path === i.href : path.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${active ? "bg-primary text-white" : "text-ink hover:bg-lavender"}`}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
