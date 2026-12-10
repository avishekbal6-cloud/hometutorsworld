import { updateRates } from "@/app/admin/actions";
import { btn, card, input, Notice, PageTitle } from "@/components/admin/ui";
import { adminDb } from "@/lib/admin";
import { TUITION_TYPES, tuitionTypeLabel } from "@/lib/billing";

export default async function SettingsPage({ searchParams }: PageProps<"/admin/settings">) {
  const sp = await searchParams;
  const db = await adminDb();
  const { data: rules } = await db.from("service_charge_rules").select("type, first_month_pct, later_month_pct");
  const byType = new Map((rules ?? []).map((r) => [r.type, r]));

  return (
    <>
      <PageTitle title="Settings" />
      <Notice sp={sp} />
      <form action={updateRates} className={`${card} flex flex-col gap-5`}>
        <div>
          <h2 className="text-xl font-bold">Service charge rates</h2>
          <p className="text-sm text-muted">
            Percent of the tuition fee HomeTutorsWorld keeps. Leave a box empty if there&apos;s no rate yet; bills can&apos;t be made for that type until it&apos;s set.
            Changes apply to new bills only.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead>
              <tr className="text-left text-xs font-semibold uppercase tracking-wider text-muted">
                <th className="py-2 pr-4">Tuition type</th><th className="py-2 pr-4">Month 1 (%)</th><th className="py-2">Month 2 onwards (%)</th>
              </tr>
            </thead>
            <tbody>
              {TUITION_TYPES.map((t) => {
                const r = byType.get(t);
                return (
                  <tr key={t} className="border-t border-line">
                    <td className="py-3 pr-4 text-sm font-semibold">{tuitionTypeLabel[t]}</td>
                    <td className="py-3 pr-4">
                      <input aria-label={`${tuitionTypeLabel[t]}, month 1 percent`} name={`${t}_first`} type="number" min={0} max={100} step={0.01} defaultValue={r?.first_month_pct ?? ""} className={`${input} w-28`} />
                    </td>
                    <td className="py-3">
                      {t === "home_short" ? (
                        <span className="text-sm text-muted">Billed once (25% of total)<input type="hidden" name={`${t}_later`} value="" /></span>
                      ) : (
                        <input aria-label={`${tuitionTypeLabel[t]}, later months percent`} name={`${t}_later`} type="number" min={0} max={100} step={0.01} defaultValue={r?.later_month_pct ?? ""} className={`${input} w-28`} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div><button type="submit" className={btn}>Save rates</button></div>
      </form>
    </>
  );
}
