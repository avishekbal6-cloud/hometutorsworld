import Link from "next/link";
import { notFound } from "next/navigation";
import { createTuition, updateRequest } from "@/app/admin/actions";
import { btn, card, input, Notice, PageTitle } from "@/components/admin/ui";
import { adminDb, formatDate, todayIST } from "@/lib/admin";
import { TUITION_TYPES, tuitionTypeLabel } from "@/lib/billing";
import { requestStatus } from "@/lib/labels";

const label = "flex flex-col gap-1.5 text-sm font-semibold";

export default async function RequestDetail({ params, searchParams }: PageProps<"/admin/requests/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^\d+$/.test(id)) notFound();
  const db = await adminDb();

  const [{ data: r }, { data: tutors }, { data: details }, { data: feedback }] = await Promise.all([
    db.from("tutor_requests").select("*").eq("id", id).maybeSingle(),
    db.from("profiles").select("id, full_name, email").eq("role", "teacher").order("full_name"),
    db.from("tutor_details").select("tutor_id, status"),
    db.from("demo_feedback").select("rating, continue_with_tutor, comments, created_at").eq("request_id", id).maybeSingle(),
  ]);
  if (!r) notFound();

  const statusOf = new Map((details ?? []).map((d) => [d.tutor_id, d.status]));
  // Verified tutors first; blocked or cancelled tutors can't be assigned.
  const assignable = (tutors ?? [])
    .filter((t) => !["blocked", "cancelled"].includes(statusOf.get(t.id) ?? "pending"))
    .sort((a, b) => Number(statusOf.get(b.id) === "verified") - Number(statusOf.get(a.id) === "verified"));

  return (
    <>
      <Link href="/admin/requests" className="text-sm font-semibold text-primary hover:underline">← All requests</Link>
      <PageTitle title={`Request #${r.id}`} />
      <Notice sp={sp} />

      <section className={`${card} grid gap-4 sm:grid-cols-2`}>
        <div><p className="text-sm text-muted">Parent</p><p className="font-semibold">{r.parent_name}</p></div>
        <div><p className="text-sm text-muted">Phone</p><p className="font-semibold"><a href={`tel:${r.phone}`} className="text-primary">{r.phone}</a> · <a href={`https://wa.me/91${r.phone}`} target="_blank" rel="noopener noreferrer" className="text-primary">WhatsApp</a></p></div>
        <div><p className="text-sm text-muted">Needs</p><p className="font-semibold">{r.need}</p></div>
        <div><p className="text-sm text-muted">Area</p><p className="font-semibold">{r.area}</p></div>
        {(r.mode || r.term || r.timings) && (
          <div><p className="text-sm text-muted">Preferences</p><p className="font-semibold">
            {[r.mode === "home" ? "At home" : r.mode === "online" ? "Online" : null, r.term === "short" ? "Short term" : r.term === "long" ? "Long term" : null, r.timings].filter(Boolean).join(" · ")}
          </p></div>
        )}
        <div><p className="text-sm text-muted">Account</p><p className="font-semibold">{r.parent_id ? "Sent from a parent account" : "Website form (no account)"}</p></div>
        {feedback && (
          <div className="sm:col-span-2"><p className="text-sm text-muted">Demo feedback (parent → admin only)</p><p className="font-semibold">
            {feedback.rating}/5 · {feedback.continue_with_tutor ? "wants to continue" : "wants a different tutor"}{feedback.comments ? ` · “${feedback.comments}”` : ""}
          </p></div>
        )}
        <div><p className="text-sm text-muted">Received</p><p className="font-semibold">{formatDate(r.created_at)}</p></div>
        {r.assigned_tutor_id && (
          <div><p className="text-sm text-muted">Tutor&apos;s answer</p><p className="font-semibold">
            {r.tutor_response === "accepted" ? `Accepted ${formatDate(r.tutor_responded_at)}` : "Waiting (tutor sees it on their dashboard)"}
          </p></div>
        )}
      </section>

      <form action={updateRequest} className={`${card} grid gap-4 sm:grid-cols-2`}>
        <h2 className="text-xl font-bold sm:col-span-2">Manage</h2>
        <input type="hidden" name="id" value={r.id} />
        <label className={label}>Status
          <select name="status" defaultValue={r.status} className={input}>
            {Object.entries(requestStatus).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </label>
        <label className={label}>Assigned tutor
          <select name="assigned_tutor_id" defaultValue={r.assigned_tutor_id ?? ""} className={input}>
            <option value="">Not assigned</option>
            {assignable.map((t) => (
              <option key={t.id} value={t.id}>
                {(t.full_name ?? t.email) + (statusOf.get(t.id) === "verified" ? " ✓ verified" : " (not verified yet)")}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>Monthly fee (₹)
          <input name="monthly_fee" type="number" min={0} max={1000000} step={1} defaultValue={r.monthly_fee ?? ""} className={input} />
        </label>
        <label className={`${label} sm:col-span-2`}>Notes (only admins see these)
          <textarea name="admin_notes" maxLength={2000} rows={3} defaultValue={r.admin_notes ?? ""} className={`${input} h-auto py-2`} />
        </label>
        <div className="sm:col-span-2"><button type="submit" className={btn}>Save changes</button></div>
      </form>

      {r.assigned_tutor_id && r.status !== "cancelled" && (
        <form action={createTuition} className={`${card} grid gap-4 sm:grid-cols-2`}>
          <div className="sm:col-span-2">
            <h2 className="text-xl font-bold">Start the tuition</h2>
            <p className="text-sm text-muted">After a successful demo. Creates the tuition for billing and marks this request Confirmed.</p>
          </div>
          <input type="hidden" name="request_id" value={r.id} />
          <input type="hidden" name="tutor_id" value={r.assigned_tutor_id} />
          <label className={label}>Student / tuition name
            <input name="student_label" required minLength={2} maxLength={120} defaultValue={`${r.need} · ${r.parent_name}`.slice(0, 120)} className={input} />
          </label>
          <label className={label}>Type
            <select name="type" required defaultValue="home_long" className={input}>
              {TUITION_TYPES.map((t) => <option key={t} value={t}>{tuitionTypeLabel[t]}</option>)}
            </select>
          </label>
          <label className={label}>Fee (₹ per month; total for a short course)
            <input name="monthly_fee" type="number" required min={1} max={1000000} step={1} defaultValue={r.monthly_fee ?? ""} className={input} />
          </label>
          <label className={label}>Start date
            <input name="start_date" type="date" required defaultValue={todayIST()} className={input} />
          </label>
          <div className="sm:col-span-2"><button type="submit" className={btn}>Create tuition</button></div>
        </form>
      )}
    </>
  );
}
