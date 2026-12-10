import Link from "next/link";

export const card = "rounded-3xl border border-line bg-white p-6";
export const input =
  "h-10 rounded-xl border border-line-strong bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
export const btn = "h-10 rounded-full bg-primary px-4 text-sm font-semibold text-white transition hover:bg-primary-hover";
export const btnGhost = "h-9 rounded-full border border-line-strong px-3 text-sm font-semibold transition hover:bg-lavender";
export const th = "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted";
export const td = "px-4 py-3 align-top text-sm";

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <h1 className="text-3xl font-extrabold">{title}</h1>
      {children}
    </div>
  );
}

// Shows "Saved" or a generic error after a form posts back with ?saved=1 / ?error=…
export function Notice({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  if (sp.saved) return <p role="status" className="rounded-xl bg-[#ECFDF3] px-4 py-3 text-sm font-semibold text-success">Saved.</p>;
  if (sp.error === "rate")
    return <p role="alert" className="rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-semibold text-[#B42318]">No bill made: the service charge rate for this tuition type isn&apos;t set (Settings), or a short course was already billed.</p>;
  if (sp.error === "file")
    return <p role="alert" className="rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-semibold text-[#B42318]">Please upload a PDF, JPG, PNG or WebP file of up to 5 MB.</p>;
  if (sp.error === "notfound")
    return <p role="alert" className="rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-semibold text-[#B42318]">No account found with that email.</p>;
  if (sp.error)
    return <p role="alert" className="rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-semibold text-[#B42318]">That didn&apos;t save. Please check the values and try again.</p>;
  return null;
}

const tones: Record<string, string> = {
  green: "bg-[#ECFDF3] text-success",
  amber: "bg-[#FFF6E5] text-[#8A5300]",
  violet: "bg-lavender text-primary",
  grey: "bg-[#F2F1F5] text-muted",
  red: "bg-[#FEF3F2] text-[#B42318]",
};

export function Badge({ tone, children }: { tone: keyof typeof tones; children: React.ReactNode }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-3xl border border-dashed border-line-strong bg-white p-8 text-center text-muted">{children}</p>;
}

export function TableWrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-3xl border border-line bg-white">
      <table className="w-full min-w-[720px] border-collapse">{children}</table>
    </div>
  );
}

export function TabLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${active ? "bg-primary text-white" : "bg-white text-ink hover:bg-lavender"}`}
    >
      {children}
    </Link>
  );
}
