import { updateTutor } from "@/app/admin/actions";
import { Badge, btnGhost, card, Empty, input, Notice, PageTitle } from "@/components/admin/ui";
import { adminDb, formatDate } from "@/lib/admin";
import { DOC_TYPES, type DocType } from "@/lib/files";
import { tutorStatus } from "@/lib/labels";

type Details = { status: keyof typeof tutorStatus; registration_paid_on: string | null; failed_assignments: number; admin_notes: string | null };

export default async function TutorsPage({ searchParams }: PageProps<"/admin/tutors">) {
  const sp = await searchParams;
  const db = await adminDb();
  const [{ data: tutors }, { data: details }] = await Promise.all([
    db.from("profiles").select("id, full_name, email, phone, created_at").eq("role", "teacher").order("created_at", { ascending: false }),
    db.from("tutor_details").select("tutor_id, status, registration_paid_on, failed_assignments, admin_notes"),
  ]);
  const byId = new Map((details ?? []).map((d) => [d.tutor_id, d as Details & { tutor_id: string }]));
  const { data: profiles } = await db.from("tutor_profiles").select("*");
  const profileOf = new Map((profiles ?? []).map((p) => [p.tutor_id as string, p]));

  // Each tutor's documents, with 10-minute links (the bucket is private).
  const docLists = await Promise.all((tutors ?? []).map((t) => db.storage.from("tutor-docs").list(t.id, { limit: 100 })));
  const allPaths = (tutors ?? []).flatMap((t, i) => (docLists[i].data ?? []).map((f) => `${t.id}/${f.name}`));
  const { data: links } = allPaths.length ? await db.storage.from("tutor-docs").createSignedUrls(allPaths, 600) : { data: [] };
  const docsOf = (id: string) => (links ?? []).filter((l) => l.path?.startsWith(`${id}/`));

  return (
    <>
      <PageTitle title="Tutors" />
      <Notice sp={sp} />
      <p className="text-sm text-muted">
        Per the T&amp;C: ₹300 registration, valid 1 year from the first tuition. Two failed assignments in a row can cancel a registration.
      </p>
      {!tutors?.length ? (
        <Empty>No tutors have signed up yet.</Empty>
      ) : (
        <ul className="flex flex-col gap-4">
          {tutors.map((t) => {
            const d: Details = byId.get(t.id) ?? { status: "pending", registration_paid_on: null, failed_assignments: 0, admin_notes: null };
            const s = tutorStatus[d.status];
            return (
              <li key={t.id} className={`${card} flex flex-col gap-4`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-lg font-bold">{t.full_name ?? "No name yet"}</p>
                    <p className="text-sm text-muted">{t.email}{t.phone ? ` · ${t.phone}` : ""} · joined {formatDate(t.created_at)}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={s.tone}>{s.label}</Badge>
                    <Badge tone={d.registration_paid_on ? "green" : "amber"}>{d.registration_paid_on ? `₹300 paid ${formatDate(d.registration_paid_on)}` : "₹300 not paid"}</Badge>
                    {d.failed_assignments >= 2 && <Badge tone="red">{d.failed_assignments} failed assignments</Badge>}
                  </div>
                </div>
                {(() => {
                  const p = profileOf.get(t.id);
                  const docs = docsOf(t.id);
                  return (
                    <div className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                      <p><span className="text-muted">Subjects:</span> {p?.subjects ?? "—"}</p>
                      <p><span className="text-muted">Classes:</span> {p?.classes ?? "—"}</p>
                      <p><span className="text-muted">Areas:</span> {p?.areas ?? "—"}</p>
                      <p><span className="text-muted">Teaches:</span> {[p?.teaches_home && "home", p?.teaches_online && "online"].filter(Boolean).join(", ") || "—"}</p>
                      <p><span className="text-muted">Qualification:</span> {p?.qualification ?? "—"}{p?.experience_years != null ? ` · ${p.experience_years} yrs` : ""}</p>
                      <p><span className="text-muted">Gender:</span> {p?.gender ?? "—"} · <span className="text-muted">Expected fee:</span> {p?.expected_fee ? `₹${p.expected_fee}` : "—"}</p>
                      <p><span className="text-muted">Availability:</span> {p?.availability ?? "—"}</p>
                      <p><span className="text-muted">Reference:</span> {p?.reference_name ? `${p.reference_name} · ${p.reference_phone ?? ""}` : "—"}</p>
                      <p><span className="text-muted">Payout:</span> {[p?.upi_id && `UPI ${p.upi_id}`, p?.bank_account_number && `A/c ${p.bank_account_number} (${p.bank_ifsc ?? "no IFSC"}, ${p.bank_account_name ?? "no name"})`].filter(Boolean).join(" · ") || "—"}</p>
                      <p><span className="text-muted">Terms accepted:</span> {p?.terms_accepted_at ? formatDate(p.terms_accepted_at) : <span className="font-semibold text-[#8A5300]">not yet</span>}</p>
                      <p className="sm:col-span-2"><span className="text-muted">Documents:</span>{" "}
                        {docs.length ? docs.map((d, i) => {
                          const type = d.path!.split("/")[1].replace(/-\d+\.\w+$/, "") as DocType;
                          return <span key={d.path ?? i}>{i > 0 && " · "}<a href={d.signedUrl ?? undefined} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">{DOC_TYPES[type] ?? "File"}</a></span>;
                        }) : <span className="font-semibold text-[#8A5300]">none uploaded</span>}
                      </p>
                    </div>
                  );
                })()}
                <details>
                  <summary className="cursor-pointer text-sm font-semibold text-primary">Edit</summary>
                  <form action={updateTutor} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <input type="hidden" name="tutor_id" value={t.id} />
                    <label className="flex flex-col gap-1 text-sm font-semibold">Status
                      <select name="status" defaultValue={d.status} className={input}>
                        {Object.entries(tutorStatus).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-sm font-semibold">₹300 paid on
                      <input type="date" name="registration_paid_on" defaultValue={d.registration_paid_on ?? ""} className={input} />
                    </label>
                    <label className="flex flex-col gap-1 text-sm font-semibold">Failed assignments
                      <input type="number" name="failed_assignments" min={0} max={100} defaultValue={d.failed_assignments} className={input} />
                    </label>
                    <label className="flex flex-col gap-1 text-sm font-semibold sm:col-span-2 lg:col-span-4">Notes (admins only)
                      <textarea name="admin_notes" maxLength={2000} rows={2} defaultValue={d.admin_notes ?? ""} className={`${input} h-auto py-2`} />
                    </label>
                    <div><button type="submit" className={btnGhost}>Save</button></div>
                  </form>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
