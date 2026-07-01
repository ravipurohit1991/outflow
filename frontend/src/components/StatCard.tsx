import type { ReactNode } from "react";

export default function StatCard({
  label,
  value,
  hint,
  tone = "ink",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "ink" | "debit" | "brass";
}) {
  const toneClass = { ink: "text-ink", debit: "text-debit", brass: "text-brass" }[tone];
  return (
    <div className="rounded-lg border border-line bg-panel px-4 py-3.5">
      <p className="font-mono text-[10px] uppercase tracking-wider text-faint">{label}</p>
      <p className={`mt-1 font-display text-[26px] leading-tight ${toneClass}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-mute">{hint}</p>}
    </div>
  );
}
