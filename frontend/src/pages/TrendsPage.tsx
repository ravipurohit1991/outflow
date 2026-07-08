import { useMemo, useState } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { SpendHistoryPoint } from "../types";
import { useCategories, useSpendHistory } from "../lib/queries";
import { money } from "../lib/format";

const WINDOW_OPTIONS: Array<{ label: string; value: number }> = [
  { label: "6 mo", value: 6 },
  { label: "12 mo", value: 12 },
  { label: "24 mo", value: 24 },
  { label: "5 yr", value: 60 },
];

interface ChartRow {
  month: string;
  label: string;
  total: number;
  count: number;
}

function toRows(points: SpendHistoryPoint[]): ChartRow[] {
  if (points.length === 0) return [];
  return points.map((point) => {
    const [year, month] = point.month.split("-").map(Number);
    return {
      month: point.month,
      label: new Intl.DateTimeFormat(undefined, {
        month: "short",
        year: points.length > 12 ? "2-digit" : undefined,
      }).format(new Date(year, month - 1, 1)),
      total: point.total,
      count: point.subscription_count,
    };
  });
}

function ChangePill({ pct }: { pct: number }) {
  const tone =
    pct > 1
      ? "text-debit"
      : pct < -1
        ? "text-mint"
        : "text-mute";
  return (
    <span className={`font-mono text-[26px] leading-tight ${tone}`}>
      {pct > 0 ? "+" : pct < 0 ? "−" : ""}
      {Math.abs(pct).toFixed(1)}%
    </span>
  );
}

export default function TrendsPage() {
  const [months, setMonths] = useState(12);
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const { data, isLoading } = useSpendHistory(months, categoryId);
  const { data: categories } = useCategories();

  const rows = useMemo(
    () => (data ? toRows(data.points) : []),
    [data],
  );
  const maxValue = useMemo(
    () => Math.max(0, ...rows.map((row) => row.total)),
    [rows],
  );

  if (isLoading) {
    return <p className="font-mono text-sm text-faint">Reading the price ledger…</p>;
  }
  if (!data) {
    return <p className="font-mono text-sm text-faint">Reading the price ledger…</p>;
  }

  const baseCurrency = data.base_currency;
  const hasData = data.points.some((point) => point.total > 0);

  return (
    <div className="flex flex-col gap-5">
      <section className="rise flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-faint">
            spend history
          </p>
          <h1 className="font-display text-4xl text-ink">
            {data.start_month} → {data.end_month}
          </h1>
          <p className="mt-1 text-sm text-mute">
            {months} months of completed history in {baseCurrency}
            {categoryId && categories
              ? `, scoped to ${categories.find((c) => c.id === categoryId)?.name ?? "category"}`
              : ""}
            .
          </p>
        </div>
      </section>

      <section
        className="rise flex flex-wrap items-center gap-2"
        style={{ animationDelay: "60ms" }}
      >
        <div className="flex rounded-md border border-line bg-panel p-0.5">
          {WINDOW_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setMonths(option.value)}
              className={`rounded px-2.5 py-1.5 text-xs transition-colors ${
                months === option.value
                  ? "bg-panel2 font-medium text-brass"
                  : "text-mute hover:text-ink"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <select
          className="rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink focus:border-brass focus:outline-none"
          value={categoryId ?? ""}
          onChange={(event) =>
            setCategoryId(event.target.value ? Number(event.target.value) : undefined)
          }
          aria-label="Filter by category"
        >
          <option value="">All categories</option>
          {(categories ?? []).map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </section>

      {!hasData ? (
        <div className="rise rounded-xl border border-dashed border-line bg-panel/50 px-6 py-12 text-center">
          <p className="text-sm text-mute">
            No spend recorded for this window. Once subscriptions have been
            active for at least a month, their normalized monthly cost will
            appear here.
          </p>
        </div>
      ) : (
        <>
          <section
            className="rise grid grid-cols-1 gap-4 sm:grid-cols-3"
            style={{ animationDelay: "120ms" }}
          >
            <div className="rounded-lg border border-line bg-panel px-4 py-3.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-faint">
                average monthly spend
              </p>
              <p className="mt-1 font-display text-[26px] leading-tight text-ink">
                −{money(data.average_monthly, baseCurrency)}
              </p>
              <p className="mt-0.5 text-xs text-mute">across the {months}-month window</p>
            </div>
            <div className="rounded-lg border border-line bg-panel px-4 py-3.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-faint">
                last 3 months average
              </p>
              <p className="mt-1 font-display text-[26px] leading-tight text-ink">
                −{money(data.average_recent, baseCurrency)}
              </p>
              <p className="mt-0.5 text-xs text-mute">how much you've been paying lately</p>
            </div>
            <div className="rounded-lg border border-line bg-panel px-4 py-3.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-faint">
                vs first month with spend
              </p>
              <p className="mt-1 font-display text-[26px] leading-tight">
                <ChangePill pct={data.change_pct} />
              </p>
              <p className="mt-0.5 text-xs text-mute">
                {(data.change_pct > 1 && "Spend has crept up.") ||
                  (data.change_pct < -1 && "Spend has come down.") ||
                  "Spend has held steady."}
              </p>
            </div>
          </section>

          <section
            className="rise rounded-lg border border-line bg-panel p-5"
            style={{ animationDelay: "180ms" }}
          >
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="font-display text-2xl text-ink">Monthly spend</h2>
              <p className="font-mono text-[11px] text-faint">
                peak −{money(maxValue, baseCurrency)}
              </p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--color-faint)", fontSize: 11, fontFamily: "var(--font-mono)" }}
                    interval={Math.max(0, Math.floor(rows.length / 12) - 1)}
                  />
                  <YAxis hide domain={[0, maxValue * 1.1 || 1]} />
                  <Tooltip
                    cursor={{ stroke: "var(--color-line)" }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0].payload as ChartRow;
                      return (
                        <div className="rounded-md border border-line bg-panel2 px-3 py-2 shadow-lg shadow-black/30">
                          <p className="font-mono text-[11px] uppercase tracking-wider text-faint">
                            {row.month}
                          </p>
                          <p className="font-mono text-sm text-ink">
                            −{money(row.total, baseCurrency)}
                          </p>
                          <p className="font-mono text-[10px] text-faint">
                            {row.count} {row.count === 1 ? "subscription" : "subscriptions"}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="total"
                    stroke="var(--color-brass)"
                    strokeWidth={2}
                    dot={{ r: 2.5, fill: "var(--color-brass)" }}
                    activeDot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section
            className="rise rounded-lg border border-line bg-panel p-5"
            style={{ animationDelay: "240ms" }}
          >
            <h2 className="font-display text-2xl text-ink">By month</h2>
            <ul className="mt-3 divide-y divide-line">
              {[...rows].reverse().map((row) => (
                <li
                  key={row.month}
                  className="flex items-center justify-between gap-3 py-2 text-sm"
                >
                  <span className="font-mono text-xs text-mute">{row.month}</span>
                  <span className="font-mono text-ink">
                    −{money(row.total, baseCurrency)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
