import { Badge, card, Empty, PageTitle, TableWrap, td, th } from "@/components/admin/ui";
import { formatDate, one } from "@/lib/admin";
import { requireRole } from "@/lib/auth";
import { inr } from "@/lib/billing";
import { createClient } from "@/lib/supabase/server";

export default async function EarningsPage() {
  await requireRole("teacher");
  const db = await createClient();
  // Row-level security returns only bills for this tutor's own tuitions.
  const { data: rows } = await db
    .from("billing_entries")
    .select("id, period_label, month_number, fee, service_pct, service_charge, fine, tutor_payout, tutor_paid_on, tuition:tuitions(student_label)")
    .order("created_at", { ascending: false });

  const due = (rows ?? []).filter((r) => !r.tutor_paid_on).reduce((s, r) => s + r.tutor_payout, 0);
  const paid = (rows ?? []).filter((r) => r.tutor_paid_on).reduce((s, r) => s + r.tutor_payout, 0);

  return (
    <>
      <PageTitle title="Earnings" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className={card}><p className="text-sm font-semibold text-muted">Due to you</p><p className="font-display text-3xl font-extrabold">{inr(due)}</p></div>
        <div className={card}><p className="text-sm font-semibold text-muted">Paid so far</p><p className="font-display text-3xl font-extrabold">{inr(paid)}</p></div>
      </div>
      <p className="text-sm text-muted">We pay within a week after each month ends, to the UPI or bank account in your profile.</p>
      {!rows?.length ? (
        <Empty>No bills yet.</Empty>
      ) : (
        <TableWrap>
          <thead className="border-b border-line bg-paper">
            <tr><th className={th}>Tuition</th><th className={th}>Period</th><th className={th}>Fee</th><th className={th}>Service charge</th><th className={th}>Fine</th><th className={th}>You get</th><th className={th}>Status</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-line last:border-0">
                <td className={`${td} font-semibold`}>{one(r.tuition as { student_label: string }[] | null)?.student_label ?? "—"}</td>
                <td className={td}>{r.period_label}<br /><span className="text-muted">month {r.month_number}</span></td>
                <td className={td}>{inr(r.fee)}</td>
                <td className={td}>{inr(r.service_charge)} <span className="text-muted">({Number(r.service_pct)}%)</span></td>
                <td className={td}>{r.fine ? inr(r.fine) : "—"}</td>
                <td className={`${td} font-semibold`}>{inr(r.tutor_payout)}</td>
                <td className={td}>{r.tutor_paid_on ? <Badge tone="green">Paid {formatDate(r.tutor_paid_on)}</Badge> : <Badge tone="amber">Due</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </>
  );
}
