import { Empty, PageTitle, TableWrap, td, th } from "@/components/admin/ui";
import { adminDb, formatDate } from "@/lib/admin";

export default async function ParentsPage() {
  const db = await adminDb();
  const { data: parents } = await db
    .from("profiles")
    .select("id, full_name, email, phone, created_at")
    .eq("role", "parent")
    .order("created_at", { ascending: false });

  return (
    <>
      <PageTitle title="Parents and students" />
      <p className="text-sm text-muted">Families with an account. Requests sent from the website form without an account are under Requests.</p>
      {!parents?.length ? (
        <Empty>No parent accounts yet.</Empty>
      ) : (
        <TableWrap>
          <thead className="border-b border-line bg-paper">
            <tr><th className={th}>Name</th><th className={th}>Email</th><th className={th}>Phone</th><th className={th}>Joined</th></tr>
          </thead>
          <tbody>
            {parents.map((p) => (
              <tr key={p.id} className="border-b border-line last:border-0">
                <td className={`${td} font-semibold`}>{p.full_name ?? "—"}</td>
                <td className={td}><a href={`mailto:${p.email}`} className="text-primary hover:underline">{p.email}</a></td>
                <td className={td}>{p.phone ?? "—"}</td>
                <td className={td}>{formatDate(p.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </>
  );
}
