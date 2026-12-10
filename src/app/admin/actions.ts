"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminDb, monthLabelIST, todayIST } from "@/lib/admin";
import { computeBill, TUITION_TYPES } from "@/lib/billing";

const REQUEST_STATUSES = ["new", "contacted", "tutor_assigned", "demo_scheduled", "confirmed", "closed", "cancelled"] as const;

const id = z.coerce.number().int().positive();
const uuid = z.uuid();
const optionalUuid = z.union([z.literal(""), z.uuid()]).transform((v) => v || null);
const optionalInt = (max: number) =>
  z.union([z.literal(""), z.coerce.number().int().min(0).max(max)]).transform((v) => (v === "" ? null : v));
const optionalDate = z.union([z.literal(""), z.iso.date()]).transform((v) => v || null);
const notes = z.string().trim().max(2000).transform((v) => v || null);
const pct = z.union([z.literal(""), z.coerce.number().min(0).max(100)]).transform((v) => (v === "" ? null : v));

const get = (fd: FormData, k: string) => String(fd.get(k) ?? "");

// Validation or database failure: back to the same page with a generic error.
function fail(path: string, code = "1"): never {
  redirect(`${path}?error=${code}`);
}
function done(path: string): never {
  revalidatePath(path);
  redirect(`${path}?saved=1`);
}

export async function updateRequest(fd: FormData) {
  const p = z
    .object({
      id,
      status: z.enum(REQUEST_STATUSES),
      assigned_tutor_id: optionalUuid,
      monthly_fee: optionalInt(1000000),
      admin_notes: notes,
    })
    .safeParse({
      id: get(fd, "id"),
      status: get(fd, "status"),
      assigned_tutor_id: get(fd, "assigned_tutor_id"),
      monthly_fee: get(fd, "monthly_fee"),
      admin_notes: get(fd, "admin_notes"),
    });
  const path = `/admin/requests/${get(fd, "id").replace(/\D/g, "")}`;
  if (!p.success) fail(path);
  const db = await adminDb();
  const { id: rid, ...fields } = p.data;
  const { error } = await db.from("tutor_requests").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", rid);
  if (error) fail(path);
  revalidatePath("/admin/requests");
  done(path);
}

export async function createTuition(fd: FormData) {
  const p = z
    .object({
      request_id: id,
      tutor_id: uuid,
      student_label: z.string().trim().min(2).max(120),
      type: z.enum(TUITION_TYPES),
      monthly_fee: z.coerce.number().int().min(1).max(1000000),
      start_date: z.iso.date(),
    })
    .safeParse(Object.fromEntries(["request_id", "tutor_id", "student_label", "type", "monthly_fee", "start_date"].map((k) => [k, get(fd, k)])));
  const back = `/admin/requests/${get(fd, "request_id").replace(/\D/g, "")}`;
  if (!p.success) fail(back);
  const db = await adminDb();
  // Requests made from a parent's account link the tuition to that parent, so it shows in their dashboard.
  const { data: req } = await db.from("tutor_requests").select("parent_id").eq("id", p.data.request_id).single();
  const { error } = await db.from("tuitions").insert({ ...p.data, parent_id: req?.parent_id ?? null });
  if (error) fail(back);
  await db.from("tutor_requests").update({ status: "confirmed", updated_at: new Date().toISOString() }).eq("id", p.data.request_id);
  revalidatePath("/admin/requests");
  done("/admin/tuitions");
}

export async function updateTutor(fd: FormData) {
  const p = z
    .object({
      tutor_id: uuid,
      status: z.enum(["pending", "verified", "blocked", "cancelled"]),
      registration_paid_on: optionalDate,
      failed_assignments: z.coerce.number().int().min(0).max(100),
      admin_notes: notes,
    })
    .safeParse(Object.fromEntries(["tutor_id", "status", "registration_paid_on", "failed_assignments", "admin_notes"].map((k) => [k, get(fd, k)])));
  if (!p.success) fail("/admin/tutors");
  const db = await adminDb();
  const { error } = await db.from("tutor_details").upsert({ ...p.data, updated_at: new Date().toISOString() });
  if (error) fail("/admin/tutors");
  done("/admin/tutors");
}

export async function setTuitionStatus(fd: FormData) {
  const p = z.object({ id, status: z.enum(["active", "paused", "ended"]) }).safeParse({ id: get(fd, "id"), status: get(fd, "status") });
  if (!p.success) fail("/admin/tuitions");
  const db = await adminDb();
  const { error } = await db.from("tuitions").update({ status: p.data.status }).eq("id", p.data.id);
  if (error) fail("/admin/tuitions");
  done("/admin/tuitions");
}

// Adds the next month's bill for a tuition, with the service charge worked out from the rates.
export async function addBill(fd: FormData) {
  const p = z
    .object({
      tuition_id: id,
      period_label: z.string().trim().min(3).max(40),
      fine: z.union([z.literal(""), z.coerce.number().int().min(0).max(1000000)]).transform((v) => (v === "" ? 0 : v)),
    })
    .safeParse({ tuition_id: get(fd, "tuition_id"), period_label: get(fd, "period_label") || monthLabelIST(), fine: get(fd, "fine") });
  if (!p.success) fail("/admin/tuitions");
  const db = await adminDb();

  const { data: tuition } = await db.from("tuitions").select("type, monthly_fee").eq("id", p.data.tuition_id).single();
  if (!tuition) fail("/admin/tuitions");
  const { data: rule } = await db.from("service_charge_rules").select("first_month_pct, later_month_pct").eq("type", tuition.type).single();
  const { data: last } = await db
    .from("billing_entries")
    .select("month_number")
    .eq("tuition_id", p.data.tuition_id)
    .order("month_number", { ascending: false })
    .limit(1)
    .maybeSingle();

  const monthNumber = (last?.month_number ?? 0) + 1;
  const bill = rule ? computeBill(tuition.monthly_fee, monthNumber, rule, p.data.fine) : null;
  if (!bill) fail("/admin/tuitions", "rate");

  const { error } = await db.from("billing_entries").insert({
    tuition_id: p.data.tuition_id,
    month_number: monthNumber,
    period_label: p.data.period_label,
    fee: tuition.monthly_fee,
    service_pct: bill.pct,
    service_charge: bill.serviceCharge,
    fine: bill.fine,
    tutor_payout: bill.tutorPayout,
  });
  if (error) fail("/admin/tuitions");
  revalidatePath("/admin/tuitions");
  done("/admin/billing");
}

// Marks a parent payment or tutor payout as paid today; pressing again undoes it.
export async function togglePaid(fd: FormData) {
  const p = z
    .object({ id, side: z.enum(["parent", "tutor"]), paid: z.enum(["yes", "no"]) })
    .safeParse({ id: get(fd, "id"), side: get(fd, "side"), paid: get(fd, "paid") });
  if (!p.success) fail("/admin/billing");
  const db = await adminDb();
  const column = p.data.side === "parent" ? "parent_paid_on" : "tutor_paid_on";
  const { error } = await db
    .from("billing_entries")
    .update({ [column]: p.data.paid === "yes" ? null : todayIST() })
    .eq("id", p.data.id);
  if (error) fail("/admin/billing");
  done("/admin/billing");
}

export async function updateRates(fd: FormData) {
  const rows = TUITION_TYPES.map((type) => ({
    type,
    first: pct.safeParse(get(fd, `${type}_first`)),
    later: pct.safeParse(get(fd, `${type}_later`)),
  }));
  if (rows.some((r) => !r.first.success || !r.later.success)) fail("/admin/settings");
  const db = await adminDb();
  for (const r of rows) {
    const { error } = await db
      .from("service_charge_rules")
      .update({ first_month_pct: r.first.data, later_month_pct: r.later.data, updated_at: new Date().toISOString() })
      .eq("type", r.type);
    if (error) fail("/admin/settings");
  }
  done("/admin/settings");
}

export async function setTicketStatus(fd: FormData) {
  const p = z.object({ id, status: z.enum(["open", "resolved"]) }).safeParse({ id: get(fd, "id"), status: get(fd, "status") });
  if (!p.success) fail("/admin/support");
  const db = await adminDb();
  const { error } = await db
    .from("support_tickets")
    .update({ status: p.data.status, resolved_at: p.data.status === "resolved" ? new Date().toISOString() : null })
    .eq("id", p.data.id);
  if (error) fail("/admin/support");
  done("/admin/support");
}

export async function setRole(fd: FormData) {
  const p = z
    .object({ email: z.string().trim().toLowerCase().pipe(z.email()), role: z.enum(["parent", "teacher", "admin"]) })
    .safeParse({ email: get(fd, "email"), role: get(fd, "role") });
  if (!p.success) fail("/admin/staff");
  const db = await adminDb();
  const { data: target } = await db.from("profiles").select("id").eq("email", p.data.email).maybeSingle();
  if (!target) fail("/admin/staff", "notfound");
  const { error } = await db.rpc("set_user_role", { target: target.id, new_role: p.data.role });
  if (error) fail("/admin/staff");
  done("/admin/staff");
}
