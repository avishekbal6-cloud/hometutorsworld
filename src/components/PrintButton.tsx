"use client";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="h-10 rounded-full bg-primary px-4 text-sm font-semibold text-white transition hover:bg-primary-hover">
      Print or save as PDF
    </button>
  );
}
