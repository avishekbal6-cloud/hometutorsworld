import Link from "next/link";
import { signOut } from "@/app/(auth)/actions";
import { SideNav, type NavItem } from "@/components/SideNav";

// Header, side menu and content area shared by the dashboards.
export function RoleFrame({
  badge,
  who,
  items,
  children,
}: {
  badge: string;
  who: string;
  items: NavItem[];
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-6 py-3">
          <Link href="/" className="flex items-center gap-3" aria-label="HomeTutorsWorld home">
            <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-lavender font-display text-lg font-extrabold text-primary">H</span>
            <span className="font-display text-lg font-extrabold text-primary">HOMETUTORSWORLD</span>
            <span className="rounded-full bg-night px-2.5 py-1 text-xs font-semibold text-white">{badge}</span>
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden font-semibold sm:block">{who}</span>
            <form action={signOut}>
              <button type="submit" className="rounded-full border border-line-strong px-4 py-2 font-semibold transition hover:bg-lavender">Log out</button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-6 py-8 lg:flex-row">
        <aside className="lg:w-48 lg:shrink-0"><SideNav items={items} label={`${badge} menu`} /></aside>
        <main className="flex min-w-0 flex-1 flex-col gap-6">{children}</main>
      </div>
    </div>
  );
}
