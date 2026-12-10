import { addBill, setTuitionStatus } from "@/app/admin/actions";
import { Badge, btnGhost, card, Empty, input, Notice, PageTitle } from "@/components/admin/ui";
import { adminDb, formatDate, monthLabelIST, one } from "@/lib/admin";
import { inr, tuitionTypeLabel, type TuitionType } from "@/lib/billing";
import { tuitionStatus } from "@/lib/labels";

export default async function TuitionsPage({ searchParams }: PageProps<"/admin/tuitions">) {
  const sp = await searchParams;
  const db = await adminDb();
  const [{ data: tuitions }, { data: bills }] = await Promise.all([
    db
      .from("tuitions")
      .select("id, student_label, type, monthly_fee, start_date, status, leave_notice_on, leave_last_day, tutor:profiles!tuitions_tutor_id_fkey(full_name, email)")
      .order("created_at", { ascending: false }),
    db.from("billing_entries").select("tuition_id, month_number"),
  ]);
  const monthsBilled = new Map<number, number>();
  (bills ?? []).forEach((b) => monthsBilled.set(b.tuition_id, Math.max(monthsBilled.get(b.tuition_id) ?? 0, b.month_number)));

  return (
    <>
      <PageTitle title="Tuitions" />
      <Notice sp={sp} />
      {!tuitions?.length ? (
        <Empty>No tuitions yet. Start one from a request after the demo class.</Empty>
      ) : (
        <ul className="flex flex-col gap-4">
          {tuitions.map((t) => {
            const tutor = one(t.tutor as { full_name: string | null; email: string | null }[] | null);
            const billed = monthsBilled.get(t.id) ?? 0;
            const s = tuitionStatus[t.status as keyof typeof tuitionStatus];
            return (
              <li key={t.id} className={`${card} flex flex-col gap-4`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-lg font-bold">{t.student_label}</p>
                    <p className="text-sm text-muted">
                      {tuitionTypeLabel[t.type as TuitionType]} · {inr(t.monthly_fee)}{t.type === "home_short" ? " total" : " / month"} · tutor {tutor?.full_name ?? tutor?.email ?? "—"} · since {formatDate(t.start_date)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={s.tone}>{s.label}</Badge>
                    <Badge tone="violet">{billed} month{billed === 1 ? "" : "s"} billed</Badge>
                  </div>
                </div>
                <div className="flex flex-wrap items-end gap-6">
                  {t.status === "active" && (
                    <form action={addBill} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="tuition_id" value={t.id} />
                      <label className="flex flex-col gap-1 text-sm font-semibold">Bill month {billed + 1}
                        <input name="period_label" required minLength={3} maxLength={40} defaultValue={monthLabelIST()} className={`${input} w-32`} />
                      </label>
                      <label className="flex flex-col gap-1 text-sm font-semibold">Fine (₹, optional)
                        <input name="fine" type="number" min={0} max={1000000} step={1} placeholder="0" className={`${input} w-32`} />
                      </label>
                      <button type="submit" className={btnGhost}>Add bill</button>
                    </form>
                  )}
                  <form action={setTuitionStatus} className="flex items-end gap-2">
                    <input type="hidden" name="id" value={t.id} />
                    <label className="flex flex-col gap-1 text-sm font-semibold">Status
                      <select name="status" defaultValue={t.status} className={input}>
                        {Object.entries(tuitionStatus).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                      </select>
                    </label>
                    <button type="submit" className={btnGhost}>Update</button>
                  </form>
                </div>
                {t.leave_notice_on && (
                  <p className="rounded-xl bg-[#FFF6E5] px-4 py-3 text-sm font-semibold text-[#8A5300]">
                    Tutor gave notice on {formatDate(t.leave_notice_on)}, last class {formatDate(t.leave_last_day)}
                    {Date.parse(t.leave_last_day) - Date.parse(t.leave_notice_on) < 5 * 86400000 ? " (less than 5 days: the 40% fine may apply)." : "."} Arrange a replacement.
                  </p>
                )}
                <p className="text-xs text-muted">Fine: a tutor leaving without 5 days&apos; notice is fined 40% of the fee (T&amp;C 23). Enter it on that month&apos;s bill.</p>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
