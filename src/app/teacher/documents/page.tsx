import { deleteDocument, uploadDocument } from "@/app/teacher/actions";
import { btn, card, input, Notice, PageTitle } from "@/components/admin/ui";
import { requireRole } from "@/lib/auth";
import { DOC_TYPES, type DocType } from "@/lib/files";
import { createClient } from "@/lib/supabase/server";

export default async function DocumentsPage({ searchParams }: PageProps<"/teacher/documents">) {
  const sp = await searchParams;
  const user = await requireRole("teacher");
  const db = await createClient();
  const { data: files } = await db.storage.from("tutor-docs").list(user.id, { limit: 100, sortBy: { column: "created_at", order: "desc" } });
  const paths = (files ?? []).map((f) => `${user.id}/${f.name}`);
  // Short-lived links: the bucket is private.
  const { data: links } = paths.length ? await db.storage.from("tutor-docs").createSignedUrls(paths, 600) : { data: [] };

  return (
    <>
      <PageTitle title="Documents" />
      <Notice sp={sp} />
      <p className="text-sm text-muted">
        We verify these before sending you to families. PDF, JPG, PNG or WebP, up to 5 MB each. Only you and HomeTutorsWorld admins can see them.
      </p>

      <form action={uploadDocument} className={`${card} flex flex-wrap items-end gap-3`}>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Document
          <select name="doc_type" required className={input}>
            {Object.entries(DOC_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">File
          <input type="file" name="file" required accept="application/pdf,image/jpeg,image/png,image/webp" className="text-sm file:mr-3 file:rounded-full file:border-0 file:bg-lavender file:px-4 file:py-2 file:font-semibold file:text-primary" />
        </label>
        <button type="submit" className={btn}>Upload</button>
      </form>

      <section className={`${card} flex flex-col gap-3`}>
        <h2 className="text-xl font-bold">Uploaded</h2>
        <ul className="flex flex-col divide-y divide-line">
          {Object.entries(DOC_TYPES).map(([type, label]) => {
            const mine = (files ?? []).filter((f) => f.name.startsWith(`${type}-`));
            return (
              <li key={type} className="flex flex-col gap-1 py-3">
                <span className="text-sm font-semibold">{label}</span>
                {!mine.length ? (
                  <span className="text-sm text-[#8A5300]">Not uploaded yet</span>
                ) : (
                  mine.map((f) => {
                    const path = `${user.id}/${f.name}`;
                    const url = links?.find((l) => l.path === path)?.signedUrl;
                    return (
                      <form key={f.name} action={deleteDocument} className="flex flex-wrap items-center gap-3 text-sm">
                        <input type="hidden" name="name" value={path} />
                        {url ? <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">View ({DOC_TYPES[type as DocType]}, {f.created_at ? new Date(f.created_at).toLocaleDateString("en-IN") : "uploaded"})</a> : f.name}
                        <button type="submit" className="text-xs font-semibold text-[#B42318] hover:underline">Delete</button>
                      </form>
                    );
                  })
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
