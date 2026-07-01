import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import type { CalendarDay, UpcomingItem } from "../types";
import { useCalendar, useSummary } from "../lib/queries";
import { longDate, money, monthLabel, relativeDays } from "../lib/format";
import Monogram from "../components/Monogram";

function monthOffset(date: Date, offset: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + offset, 1);
}

function totalFor(items: UpcomingItem[]): number {
  return items.reduce((sum, item) => sum + item.amount_base, 0);
}

export default function CalendarPage() {
  const today = new Date();
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const year = cursor.getFullYear();
  const month = cursor.getMonth() + 1;

  const { data: summary } = useSummary();
  const { data: calendar, isLoading } = useCalendar(year, month);
  const baseCurrency = summary?.base_currency ?? "USD";

  const daysByNumber = useMemo(() => {
    const map = new Map<number, CalendarDay>();
    for (const day of calendar?.days ?? []) {
      map.set(Number(day.date.slice(8, 10)), day);
    }
    return map;
  }, [calendar]);

  const daysInMonth = new Date(year, month, 0).getDate();
  const leading = new Date(year, month - 1, 1).getDay();
  const cells = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  const monthTotal = calendar?.days.reduce((sum, day) => sum + totalFor(day.items), 0) ?? 0;
  const busiest = [...(calendar?.days ?? [])].sort(
    (a, b) => totalFor(b.items) - totalFor(a.items),
  )[0];

  return (
    <div className="flex flex-col gap-5">
      <section className="rise flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-faint">
            renewal calendar
          </p>
          <h1 className="font-display text-4xl text-ink">{monthLabel(year, month)}</h1>
          <p className="mt-1 text-sm text-mute">
            {calendar?.days.length ?? 0} renewal days totaling -{money(monthTotal, baseCurrency)}
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-md border border-line bg-panel p-1">
          <button
            type="button"
            onClick={() => setCursor((current) => monthOffset(current, -1))}
            aria-label="Previous month"
            className="rounded p-2 text-mute hover:bg-panel2 hover:text-ink"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCursor(new Date(today.getFullYear(), today.getMonth(), 1))}
            className="rounded px-3 py-2 text-xs text-mute hover:bg-panel2 hover:text-ink"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setCursor((current) => monthOffset(current, 1))}
            aria-label="Next month"
            className="rounded p-2 text-mute hover:bg-panel2 hover:text-ink"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      <section className="rise grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
        <div className="rounded-lg border border-line bg-panel p-4">
          <div className="grid grid-cols-7 gap-1 pb-2 font-mono text-[10px] uppercase tracking-wider text-faint">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <span key={day} className="px-2">
                {day}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, index) => {
              const entry = day ? daysByNumber.get(day) : undefined;
              const items = entry?.items ?? [];
              const isToday =
                day === today.getDate() &&
                month === today.getMonth() + 1 &&
                year === today.getFullYear();
              return (
                <div
                  key={`${day ?? "blank"}-${index}`}
                  className={`min-h-28 rounded-md border p-2 ${
                    day ? "border-line bg-ledger" : "border-transparent"
                  } ${isToday ? "ring-1 ring-brass" : ""}`}
                >
                  {day && (
                    <>
                      <div className="mb-2 flex items-center justify-between">
                        <span className={isToday ? "font-mono text-xs text-brass" : "font-mono text-xs text-faint"}>
                          {day}
                        </span>
                        {items.length > 0 && (
                          <span className="font-mono text-[10px] text-debit">
                            -{money(totalFor(items), baseCurrency)}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col gap-1">
                        {items.slice(0, 3).map((item, itemIndex) => (
                          <div
                            key={`${item.subscription_id}-${itemIndex}`}
                            className="truncate rounded bg-panel2 px-2 py-1 text-[11px] text-ink"
                            title={`${item.name}: ${money(item.amount, item.currency)}`}
                          >
                            {item.name}
                          </div>
                        ))}
                        {items.length > 3 && (
                          <span className="px-2 text-[11px] text-faint">
                            +{items.length - 3} more
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <aside className="rounded-lg border border-line bg-panel p-5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-faint">
            month detail
          </p>
          {isLoading ? (
            <p className="mt-4 font-mono text-sm text-faint">Opening the ledger...</p>
          ) : calendar && calendar.days.length > 0 ? (
            <ul className="mt-3 flex flex-col">
              {calendar.days.map((day) => (
                <li key={day.date} className="border-b border-line py-3 last:border-b-0">
                  <div className="mb-2 flex items-baseline justify-between gap-2">
                    <p className="text-sm font-medium text-ink">{longDate(day.date)}</p>
                    <span className="font-mono text-[11px] text-faint">
                      {relativeDays(day.date)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {day.items.map((item, index) => (
                      <div key={`${item.subscription_id}-${index}`} className="flex items-center gap-2">
                        <Monogram name={item.name} color={item.category?.color} size="sm" />
                        <span className="min-w-0 flex-1 truncate text-sm text-mute">
                          {item.name}
                        </span>
                        <span className="font-mono text-xs text-ink">
                          -{money(item.amount, item.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-mute">No active subscriptions renew this month.</p>
          )}

          {busiest && (
            <div className="mt-5 rounded-md border border-line bg-ledger p-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-faint">
                largest day
              </p>
              <p className="mt-1 text-sm text-ink">{longDate(busiest.date)}</p>
              <p className="font-mono text-sm text-debit">
                -{money(totalFor(busiest.items), baseCurrency)}
              </p>
            </div>
          )}
        </aside>
      </section>
    </div>
  );
}
