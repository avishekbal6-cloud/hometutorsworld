import "server-only";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Every admin page and action goes through this: checks the role on the server, then
// returns a database client. Row-level security checks admin again inside the database.
export async function adminDb() {
  await requireRole("admin");
  return createClient();
}

const IST = "Asia/Kolkata";
export const todayIST = () => new Date().toLocaleDateString("en-CA", { timeZone: IST }); // YYYY-MM-DD
export const monthLabelIST = () => new Date().toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: IST });
export const formatDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: IST }) : "—";

// Untyped Supabase queries type a linked record as a list; at runtime a many-to-one link is one object.
export function one<T>(v: T | T[] | null | undefined): T | null {
  return Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
}
