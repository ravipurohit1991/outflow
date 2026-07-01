import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import type { CategorySpend } from "../../types";
import { money } from "../../lib/format";

export default function CategoryDonut({
  spend,
  baseCurrency,
}: {
  spend: CategorySpend[];
  baseCurrency: string;
}) {
  const total = spend.reduce((sum, item) => sum + item.monthly_total, 0);

  return (
    <div>
      <div className="relative mx-auto h-44 w-44">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={spend}
              dataKey="monthly_total"
              nameKey="name"
              innerRadius="68%"
              outerRadius="92%"
              paddingAngle={2}
              stroke="none"
              isAnimationActive={false}
            >
              {spend.map((item) => (
                <Cell key={item.name} fill={item.color} fillOpacity={0.85} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const item = payload[0].payload as CategorySpend;
                return (
                  <div className="rounded-md border border-line bg-panel2 px-3 py-2 shadow-lg shadow-black/30">
                    <p className="text-[11px] text-ink">{item.name}</p>
                    <p className="font-mono text-sm text-ink">
                      −{money(item.monthly_total, baseCurrency)}/mo
                    </p>
                  </div>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-[10px] uppercase tracking-wider text-faint">per mo</span>
          <span className="font-display text-lg text-ink">−{money(total, baseCurrency)}</span>
        </div>
      </div>

      <ul className="mt-4 flex flex-col gap-1.5">
        {spend.map((item) => (
          <li key={item.name} className="flex items-center gap-2 text-xs">
            <span
              aria-hidden
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            <span className="truncate text-mute">
              {item.name}
              <span className="text-faint"> · {item.count}</span>
            </span>
            <span className="ml-auto font-mono text-ink">
              {money(item.monthly_total, baseCurrency)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
