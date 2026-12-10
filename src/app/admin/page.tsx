import Link from "next/link";
import { card, PageTitle } from "@/components/admin/ui";
import { adminDb } from "@/lib/admin";
import { inr } from "@/lib/billing";

export default async function AdminOverview() {
  const db = await adminDb();
  const count = { count: "exact" as const, head: true };

  const [newReq, activeTuitions, tutorsTotal, tutorsVerified, parentDue, tutorDue, openTickets] = await Promise.all([
    db.from("tutor_requests").select("id", count).eq("status", "new"),
    db.from("tuitions").select("id", count).eq("status", "active"),
    db.from("profiles").select("id", count).eq("role", "teacher"),
    db.from("tutor_details").select("tutor_id", count).eq("status", "verified"),
    db.from("billing_entries").select("fee").is("parent_paid_on", null),
    db.from("billing_entries").select("tutor_payout").is("tutor_paid_on", null),
    db.from("support_tickets").select("id", count).eq("status", "open"),
  ]);

  const toCollect = (parentDue.data ?? []).reduce((s, r) => s + r.fee, 0);
  const toPay = (tutorDue.data ?? []).reduce((s, r) => s + r.tutor_payout, 0);

  const tiles = [
    { label: "New requests", value: String(newReq.count ?? 0), href: "/admin/requests?status=new" },
    { label: "Open messages from parents", value: String(openTickets.count ?? 0), href: "/admin/support" },
    { label: "Active tuitions", value: String(activeTuitions.count ?? 0), href: "/admin/tuitions" },
    { label: "Tutors awaiting verification", value: String(Math.max(0, (tutorsTotal.count ?? 0) - (tutorsVerified.count ?? 0))), href: "/admin/tutors" },
    { label: "To collect from parents", value: inr(toCollect), href: "/admin/billing?view=parent" },
    { label: "To pay tutors", value: inr(toPay), href: "/admin/billing?view=tutor" },
  ];

  return (
    <>
      <PageTitle title="Overview" />
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {tiles.map((t) => (
          <li key={t.label}>
            <Link href={t.href} className={`${card} flex flex-col gap-2 transition hover:-translate-y-0.5 hover:shadow-md`}>
              <span className="text-sm font-semibold text-muted">{t.label}</span>
              <span className="font-display text-3xl font-extrabold">{t.value}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
