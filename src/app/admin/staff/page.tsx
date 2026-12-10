import { setRole } from "@/app/admin/actions";
import { btn, card, input, Notice, PageTitle } from "@/components/admin/ui";
import { adminDb, formatDate } from "@/lib/admin";

export default async function StaffPage({ searchParams }: PageProps<"/admin/staff">) {
  const sp = await searchParams;
  const db = await adminDb();
  const { data: admins } = await db.from("profiles").select("id, full_name, email, created_at").eq("role", "admin").order("created_at");

  return (
    <>
      <PageTitle title="Staff" />
      <Notice sp={sp} />
      <section className={`${card} flex flex-col gap-3`}>
        <h2 className="text-xl font-bold">Admins</h2>
        <ul className="flex flex-col divide-y divide-line">
          {(admins ?? []).map((a) => (
            <li key={a.id} className="py-2 text-sm"><span className="font-semibold">{a.full_name ?? a.email}</span> · {a.email} · since {formatDate(a.created_at)}</li>
          ))}
        </ul>
      </section>
      <form action={setRole} className={`${card} flex flex-col gap-4`}>
        <div>
          <h2 className="text-xl font-bold">Change someone&apos;s role</h2>
          <p className="text-sm text-muted">The person must have signed up first. Admins can see and change everything, so only add people you trust. You can&apos;t remove your own admin role.</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm font-semibold">Their email
            <input name="email" type="email" required maxLength={254} className={`${input} w-72`} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">New role
            <select name="role" defaultValue="admin" className={input}>
              <option value="admin">Admin</option>
              <option value="teacher">Tutor</option>
              <option value="parent">Parent / student</option>
            </select>
          </label>
          <button type="submit" className={btn}>Change role</button>
        </div>
      </form>
    </>
  );
}
