import Link from "next/link";
import { Badge, Empty, PageTitle, TabLink, TableWrap, td, th } from "@/components/admin/ui";
import { adminDb, formatDate, one } from "@/lib/admin";
import { requestStatus } from "@/lib/labels";

export default async function RequestsPage({ searchParams }: PageProps<"/admin/requests">) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" && sp.status in requestStatus ? sp.status : "open";
  const db = await adminDb();

  let q = db
    .from("tutor_requests")
    .select("id, created_at, parent_name, phone, need, area, status, assigned_tutor:profiles!tutor_requests_assigned_tutor_id_fkey(full_name)")
    .order("created_at", { ascending: false })
    .limit(200);
  q = status === "open" ? q.not("status", "in", "(closed,cancelled)") : q.eq("status", status);
  const { data: rows } = await q;

  return (
    <>
      <PageTitle title="Requests" />
      <div className="flex flex-wrap gap-2">
        <TabLink href="/admin/requests" active={status === "open"}>Open</TabLink>
        {Object.entries(requestStatus).map(([k, v]) => (
          <TabLink key={k} href={`/admin/requests?status=${k}`} active={status === k}>{v.label}</TabLink>
        ))}
      </div>
      {!rows?.length ? (
        <Empty>No requests here yet. Requests from the website form appear here.</Empty>
      ) : (
        <TableWrap>
          <thead className="border-b border-line bg-paper">
            <tr><th className={th}>#</th><th className={th}>Received</th><th className={th}>Parent</th><th className={th}>Needs</th><th className={th}>Area</th><th className={th}>Tutor</th><th className={th}>Status</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const s = requestStatus[r.status as keyof typeof requestStatus];
              const tutor = one(r.assigned_tutor as { full_name: string | null }[] | null)?.full_name;
              return (
                <tr key={r.id} className="border-b border-line last:border-0 hover:bg-paper">
                  <td className={td}><Link href={`/admin/requests/${r.id}`} className="font-semibold text-primary hover:underline">#{r.id}</Link></td>
                  <td className={td}>{formatDate(r.created_at)}</td>
                  <td className={td}><span className="font-semibold">{r.parent_name}</span><br /><a href={`tel:${r.phone}`} className="text-muted hover:text-primary">{r.phone}</a></td>
                  <td className={td}>{r.need}</td>
                  <td className={td}>{r.area}</td>
                  <td className={td}>{tutor ?? <span className="text-muted">—</span>}</td>
                  <td className={td}><Badge tone={s.tone}>{s.label}</Badge></td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      )}
    </>
  );
}
