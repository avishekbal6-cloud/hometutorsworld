import { togglePaid } from "@/app/admin/actions";
import { Badge, Empty, Notice, PageTitle, TabLink, TableWrap, td, th } from "@/components/admin/ui";
import { adminDb, formatDate, one } from "@/lib/admin";
import { inr } from "@/lib/billing";

function PaidButton({ id, side, paidOn }: { id: number; side: "parent" | "tutor"; paidOn: string | null }) {
  return (
    <form action={togglePaid} className="flex flex-col items-start gap-1">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="side" value={side} />
      <input type="hidden" name="paid" value={paidOn ? "yes" : "no"} />
      {paidOn ? <Badge tone="green">Paid {formatDate(paidOn)}</Badge> : <Badge tone="amber">Due</Badge>}
      <button type="submit" className="text-xs font-semibold text-primary hover:underline">{paidOn ? "Undo" : "Mark paid today"}</button>
    </form>
  );
}

export default async function BillingPage({ searchParams }: PageProps<"/admin/billing">) {
  const sp = await searchParams;
  const view = sp.view === "parent" || sp.view === "tutor" ? sp.view : "all";
  const db = await adminDb();

  let q = db
    .from("billing_entries")
    .select("id, period_label, month_number, fee, service_pct, service_charge, fine, tutor_payout, parent_paid_on, tutor_paid_on, tuition:tuitions(student_label, tutor:profiles!tuitions_tutor_id_fkey(full_name, email))")
    .order("created_at", { ascending: false })
    .limit(300);
  if (view === "parent") q = q.is("parent_paid_on", null);
  if (view === "tutor") q = q.is("tutor_paid_on", null);
  const { data: rows } = await q;

  return (
    <>
      <PageTitle title="Billing" />
      <Notice sp={sp} />
      <p className="text-sm text-muted">
        Parents pay HomeTutorsWorld: month 1 after 3 classes, then on the 1st or 2nd. Tutors are paid within a week after each month, minus the service charge.
      </p>
      <div className="flex flex-wrap gap-2">
        <TabLink href="/admin/billing" active={view === "all"}>All</TabLink>
        <TabLink href="/admin/billing?view=parent" active={view === "parent"}>To collect from parents</TabLink>
        <TabLink href="/admin/billing?view=tutor" active={view === "tutor"}>To pay tutors</TabLink>
      </div>
      {!rows?.length ? (
        <Empty>Nothing here. Add a month&apos;s bill from Tuitions.</Empty>
      ) : (
        <TableWrap>
          <thead className="border-b border-line bg-paper">
            <tr>
              <th className={th}>Tuition</th><th className={th}>Period</th><th className={th}>Fee</th><th className={th}>Service charge</th>
              <th className={th}>Fine</th><th className={th}>Tutor gets</th><th className={th}>Parent</th><th className={th}>Tutor</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const tuitionRow = one(r.tuition as { student_label: string; tutor: unknown } | { student_label: string; tutor: unknown }[] | null);
              const tuition = tuitionRow ? { student_label: tuitionRow.student_label, tutor: one(tuitionRow.tutor as { full_name: string | null; email: string | null } | null) } : null;
              return (
                <tr key={r.id} className="border-b border-line last:border-0">
                  <td className={td}><span className="font-semibold">{tuition?.student_label ?? "—"}</span><br /><span className="text-muted">{tuition?.tutor?.full_name ?? tuition?.tutor?.email}</span></td>
                  <td className={td}>{r.period_label}<br /><span className="text-muted">month {r.month_number}</span></td>
                  <td className={td}>{inr(r.fee)}</td>
                  <td className={td}>{inr(r.service_charge)}<br /><span className="text-muted">{Number(r.service_pct)}%</span></td>
                  <td className={td}>{r.fine ? inr(r.fine) : "—"}</td>
                  <td className={`${td} font-semibold`}>{inr(r.tutor_payout)}</td>
                  <td className={td}><PaidButton id={r.id} side="parent" paidOn={r.parent_paid_on} /></td>
                  <td className={td}><PaidButton id={r.id} side="tutor" paidOn={r.tutor_paid_on} /></td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      )}
    </>
  );
}
