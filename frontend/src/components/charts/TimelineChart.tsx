import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";

import type { TimelinePoint } from "../../types";
import { money } from "../../lib/format";

interface Row {
  key: string;
  label: string;
  total: number;
  isCurrent: boolean;
}

function toRows(points: TimelinePoint[]): Row[] {
  const currentKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
  return points.map((point) => {
    const [year, month] = point.month.split("-").map(Number);
    return {
      key: point.month,
      label: new Intl.DateTimeFormat(undefined, { month: "short" }).format(
        new Date(year, month - 1, 1),
      ),
      total: point.total,
      isCurrent: point.month === currentKey,
    };
  });
}

export default function TimelineChart({
  points,
  baseCurrency,
}: {
  points: TimelinePoint[];
  baseCurrency: string;
}) {
  const rows = toRows(points);
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-line)" strokeOpacity={0.6} />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "var(--color-faint)", fontSize: 11, fontFamily: "var(--font-mono)" }}
            interval={0}
          />
          <Tooltip
            cursor={{ fill: "var(--color-panel2)", opacity: 0.6 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const row = payload[0].payload as Row;
              return (
                <div className="rounded-md border border-line bg-panel2 px-3 py-2 shadow-lg shadow-black/30">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-faint">
                    {row.key}
                  </p>
                  <p className="font-mono text-sm text-ink">−{money(row.total, baseCurrency)}</p>
                </div>
              );
            }}
          />
          <Bar dataKey="total" radius={[3, 3, 0, 0]} maxBarSize={38}>
            {rows.map((row) => (
              <Cell
                key={row.key}
                fill={row.isCurrent ? "var(--color-brass)" : "#6b8577"}
                fillOpacity={row.isCurrent ? 1 : 0.45}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
