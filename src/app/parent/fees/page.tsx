import Link from "next/link";
import { Badge, card, Empty, PageTitle, TableWrap, td, th } from "@/components/admin/ui";
import { formatDate } from "@/lib/admin";
import { inr, type ParentFee as Fee } from "@/lib/billing";
import { requireRole } from "@/lib/auth";
import { site } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export default async function FeesPage() {
  await requireRole("parent");
  const db = await createClient();
  const { data } = await db.rpc("my_fees");
  const fees = (data ?? []) as unknown as Fee[];
  const due = fees.filter((f) => !f.parent_paid_on).reduce((s, f) => s + f.fee, 0);

  return (
    <>
      <PageTitle title="Fees" />
      <div className={`${card} flex flex-col gap-1`}>
        <p className="text-sm font-semibold text-muted">Due now</p>
        <p className="font-display text-3xl font-extrabold">{inr(due)}</p>
        <p className="text-sm text-muted">
          First month: after 3 classes. Then on the 1st or 2nd of each month. To pay, call or WhatsApp{" "}
          <a href={`tel:${site.phone}`} className="font-semibold text-primary">{site.phoneDisplay}</a>.
        </p>
      </div>
      {!fees.length ? (
        <Empty>No fees yet.</Empty>
      ) : (
        <TableWrap>
          <thead className="border-b border-line bg-paper">
            <tr><th className={th}>Tuition</th><th className={th}>Period</th><th className={th}>Amount</th><th className={th}>Status</th><th className={th}>Receipt</th></tr>
          </thead>
          <tbody>
            {fees.map((f) => (
              <tr key={f.id} className="border-b border-line last:border-0">
                <td className={`${td} font-semibold`}>{f.student_label}</td>
                <td className={td}>{f.period_label}</td>
                <td className={td}>{inr(f.fee)}</td>
                <td className={td}>{f.parent_paid_on ? <Badge tone="green">Paid {formatDate(f.parent_paid_on)}</Badge> : <Badge tone="amber">Due</Badge>}</td>
                <td className={td}>{f.parent_paid_on ? <Link href={`/parent/fees/${f.id}`} className="font-semibold text-primary hover:underline">View</Link> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </>
  );
}
