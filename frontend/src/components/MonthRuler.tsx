import { useMemo } from "react";

import type { CalendarData } from "../types";
import { money } from "../lib/format";

interface DayMark {
  day: number;
  total: number;
  names: string[];
}

/**
 * The month ruler — Outflow's signature element. The current month drawn as a
 * single horizontal rule; every brass marker is money leaving the account,
 * sized by how much. The cream caret is today.
 */
export default function MonthRuler({
  calendar,
  baseCurrency,
}: {
  calendar: CalendarData;
  baseCurrency: string;
}) {
  const today = new Date();
  const daysInMonth = new Date(calendar.year, calendar.month, 0).getDate();
  const isCurrentMonth =
    today.getFullYear() === calendar.year && today.getMonth() + 1 === calendar.month;
  const todayDay = isCurrentMonth ? today.getDate() : null;

  const marks = useMemo<DayMark[]>(() => {
    return calendar.days.map((day) => ({
      day: Number(day.date.slice(8, 10)),
      total: day.items.reduce((sum, item) => sum + item.amount_base, 0),
      names: day.items.map((item) => item.name),
    }));
  }, [calendar]);

  const maxTotal = Math.max(1, ...marks.map((mark) => mark.total));
  const paid = marks
    .filter((mark) => todayDay !== null && mark.day < todayDay)
    .reduce((sum, mark) => sum + mark.total, 0);
  const ahead = marks
    .filter((mark) => todayDay === null || mark.day >= todayDay)
    .reduce((sum, mark) => sum + mark.total, 0);

  const position = (day: number) => `${((day - 0.5) / daysInMonth) * 100}%`;
  const dayLabels = [1, 8, 15, 22, daysInMonth];

  return (
    <div className="rounded-lg border border-line bg-panel px-5 pb-3 pt-4">
      <div className="flex items-baseline justify-between font-mono text-[11px]">
        <span className="uppercase tracking-wider text-faint">this month, day by day</span>
        <span className="text-mute">
          <span className="text-ink">−{money(paid, baseCurrency)}</span> paid ·{" "}
          <span className="text-brass">−{money(ahead, baseCurrency)}</span> ahead
        </span>
      </div>

      <div className="relative mt-5 h-16">
        {/* baseline */}
        <div className="absolute left-0 right-0 top-7 h-px bg-line" aria-hidden />

        {/* day ticks */}
        {Array.from({ length: daysInMonth }, (_, index) => index + 1).map((day) => (
          <span
            key={day}
            aria-hidden
            className="absolute top-7 h-1.5 w-px -translate-x-1/2 bg-line"
            style={{ left: position(day) }}
          />
        ))}

        {/* today caret */}
        {todayDay !== null && (
          <span
            aria-hidden
            className="absolute top-[13px] -translate-x-1/2 select-none text-[10px] leading-none text-ink"
            style={{ left: position(todayDay) }}
          >
            ▼
          </span>
        )}

        {/* charge markers */}
        {marks.map((mark, index) => {
          const size = 7 + Math.sqrt(mark.total / maxTotal) * 9;
          const isPast = todayDay !== null && mark.day < todayDay;
          const label = mark.names.slice(0, 4).join(", ") + (mark.names.length > 4 ? "…" : "");
          return (
            <span
              key={mark.day}
              tabIndex={0}
              className="group absolute top-7 z-10 -translate-x-1/2 -translate-y-1/2 cursor-default outline-offset-4"
              style={{ left: position(mark.day) }}
              aria-label={`Day ${mark.day}: ${label}, ${money(mark.total, baseCurrency)}`}
            >
              <span
                className={`tick-in block rounded-full ${isPast ? "bg-faint" : "bg-brass"}`}
                style={{
                  width: size,
                  height: size,
                  animationDelay: `${Math.min(index * 45, 700)}ms`,
                }}
              />
              <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden w-max max-w-52 -translate-x-1/2 rounded-md border border-line bg-panel2 px-2.5 py-1.5 text-left shadow-lg shadow-black/30 group-hover:block group-focus-visible:block">
                <span className="block font-mono text-[11px] text-brass">
                  −{money(mark.total, baseCurrency)} · day {mark.day}
                </span>
                <span className="block text-[11px] leading-snug text-ink">{label}</span>
              </span>
            </span>
          );
        })}

        {/* day-number labels */}
        {dayLabels.map((day) => (
          <span
            key={day}
            aria-hidden
            className="absolute top-11 -translate-x-1/2 font-mono text-[10px] text-faint"
            style={{ left: position(day) }}
          >
            {day}
          </span>
        ))}
      </div>
    </div>
  );
}
