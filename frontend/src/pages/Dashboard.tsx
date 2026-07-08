import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Plus, TrendingUp } from "lucide-react";

import {
  useByCategory,
  useCalendar,
  usePriceCreep,
  useSpendHistory,
  useSubscriptions,
  useSummary,
  useTimeline,
  useUpcoming,
} from "../lib/queries";
import { money, relativeDays, shortDate } from "../lib/format";
import EmptyState from "../components/EmptyState";
import MonthRuler from "../components/MonthRuler";
import Monogram from "../components/Monogram";
import StatCard from "../components/StatCard";
import CategoryDonut from "../components/charts/CategoryDonut";
import TimelineChart from "../components/charts/TimelineChart";

function CardHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <p className="font-mono text-[10px] uppercase tracking-wider text-faint">{title}</p>
      {action}
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const now = new Date();

  const { data: summary } = useSummary();
  const { data: upcoming } = useUpcoming(30);
  const { data: byCategory } = useByCategory();
  const { data: timeline } = useTimeline(12);
  const { data: calendar } = useCalendar(now.getFullYear(), now.getMonth() + 1);
  const { data: subs } = useSubscriptions({});
  const { data: creep } = usePriceCreep();
  const { data: spendHistory } = useSpendHistory(12);

  if (!summary) {
    return <p className="font-mono text-sm text-faint">Opening the ledger…</p>;
  }

  const base = summary.base_currency;
  const totalEntries = summary.active_count + summary.paused_count + summary.canceled_count;

  if (totalEntries === 0) {
    return (
      <div className="rise">
        <h1 className="sr-only">Dashboard</h1>
        <EmptyState onAdd={() => navigate("/subscriptions?new=1")} />
      </div>
    );
  }

  const active = (subs ?? []).filter((sub) => sub.status === "active");
  const hikes = (subs ?? []).filter(
    (sub) => sub.price_history.length > 0 && sub.price > sub.price_history[0].old_price,
  );
  const biggest = [...active]
    .sort((a, b) => b.monthly_cost_base - a.monthly_cost_base)
    .slice(0, 5);
  const biggestMax = biggest[0]?.monthly_cost_base || 1;

  return (
    <div className="flex flex-col gap-5">
      {/* Hero: the number that matters */}
      <section className="rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-faint">
            total monthly outflow
          </p>
          <p className="font-display text-5xl leading-tight text-ink md:text-6xl">
            −{money(summary.monthly_total, base)}
          </p>
          <p className="mt-1 text-sm text-mute">
            {money(summary.yearly_total, base)} a year across {summary.active_count} active{" "}
            {summary.active_count === 1 ? "subscription" : "subscriptions"}
            {summary.paused_count > 0 && ` · ${summary.paused_count} paused`}
          </p>
        </div>
        <Link
          to="/subscriptions?new=1"
          className="flex items-center gap-1.5 rounded-md bg-brass px-4 py-2 text-sm font-medium text-onbrass transition-colors hover:bg-brasshi"
        >
          <Plus className="h-4 w-4" /> Add subscription
        </Link>
      </section>

      {calendar && (
        <section className="rise" style={{ animationDelay: "60ms" }}>
          <MonthRuler calendar={calendar} baseCurrency={base} />
        </section>
      )}

      <section
        className="rise grid grid-cols-1 gap-4 sm:grid-cols-3"
        style={{ animationDelay: "120ms" }}
      >
        <StatCard
          label="due in the next 30 days"
          value={`−${money(summary.upcoming_30d_total, base)}`}
          hint={`${summary.upcoming_30d_count} ${summary.upcoming_30d_count === 1 ? "charge" : "charges"}`}
        />
        <Link
          to="/creep"
          className="group rounded-lg border border-line bg-panel px-4 py-3.5 transition-colors hover:border-faint"
        >
          <p className="font-mono text-[10px] uppercase tracking-wider text-faint">
            price hikes on record
          </p>
          <p
            className={`mt-1 font-display text-[26px] leading-tight ${
              hikes.length > 0 ? "text-debit" : "text-ink"
            }`}
          >
            {creep && creep.hiked_count > 0
              ? `+${money(creep.total_annual_impact, base)}/yr`
              : String(hikes.length)}
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-mute">
            {creep && creep.hiked_count > 0
              ? `${creep.hiked_count} ${creep.hiked_count === 1 ? "subscription" : "subscriptions"} — open creep report`
              : hikes.length > 0
              ? `${hikes
                  .slice(0, 2)
                  .map((sub) => sub.name)
                  .join(", ")}${hikes.length > 2 ? "…" : ""} raised prices`
              : "no recorded increases"}
            {creep && creep.hiked_count > 0 && (
              <TrendingUp className="h-3 w-3 text-faint transition-colors group-hover:text-brass" />
            )}
          </p>
        </Link>
        <StatCard
          label="biggest line item"
          value={biggest[0] ? `−${money(biggest[0].monthly_cost_base, base)}` : "—"}
          hint={biggest[0] ? `${biggest[0].name}, per month` : undefined}
        />
      </section>

      <section
        className="rise grid grid-cols-1 gap-4 lg:grid-cols-3"
        style={{ animationDelay: "180ms" }}
      >
        <div className="rounded-lg border border-line bg-panel p-5 lg:col-span-2">
          <CardHeader title="projected outflow, next 12 months" />
          {timeline && <TimelineChart points={timeline} baseCurrency={base} />}
        </div>
        <div className="rounded-lg border border-line bg-panel p-5">
          <CardHeader title="where it goes" />
          {byCategory && byCategory.length > 0 ? (
            <CategoryDonut spend={byCategory} baseCurrency={base} />
          ) : (
            <p className="text-sm text-mute">No active subscriptions to chart.</p>
          )}
        </div>
      </section>

      <section
        className="rise grid grid-cols-1 gap-4 lg:grid-cols-3"
        style={{ animationDelay: "240ms" }}
      >
        <div className="rounded-lg border border-line bg-panel p-5">
          <CardHeader
            title="coming up"
            action={
              <Link
                to="/calendar"
                className="flex items-center gap-1 text-xs text-mute transition-colors hover:text-brass"
              >
                calendar <ArrowRight className="h-3 w-3" />
              </Link>
            }
          />
          {upcoming && upcoming.length > 0 ? (
            <ul className="flex flex-col">
              {upcoming.slice(0, 8).map((item, index) => (
                <li
                  key={`${item.subscription_id}-${item.date}-${index}`}
                  className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0"
                >
                  <Monogram name={item.name} color={item.category?.color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-ink">{item.name}</p>
                    <p className="text-[11px] text-faint">
                      {shortDate(item.date)} · {relativeDays(item.date)}
                    </p>
                  </div>
                  <span className="font-mono text-sm text-ink">
                    −{money(item.amount, item.currency)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-mute">Nothing due in the next 30 days.</p>
          )}
        </div>

        <div className="rounded-lg border border-line bg-panel p-5">
          <CardHeader title="biggest line items, per month" />
          <ul className="flex flex-col gap-3">
            {biggest.map((sub) => (
              <li key={sub.id}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate text-ink">{sub.name}</span>
                  <span className="shrink-0 font-mono text-mute">
                    −{money(sub.monthly_cost_base, base)}
                  </span>
                </div>
                <div className="mt-1.5 h-1 rounded-full bg-panel2">
                  <div
                    className="h-1 rounded-full bg-brass/70"
                    style={{ width: `${(sub.monthly_cost_base / biggestMax) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>

        <Link
          to="/trends"
          className="group flex flex-col rounded-lg border border-line bg-panel p-5 transition-colors hover:border-faint"
        >
          <CardHeader
            title="spend history"
            action={
              <span className="flex items-center gap-1 text-xs text-mute transition-colors group-hover:text-brass">
                open trends
                <ArrowUpRight className="h-3 w-3" />
              </span>
            }
          />
          <p className="font-display text-[26px] leading-tight text-ink">
            −{money(spendHistory?.average_recent ?? 0, base)}
            <span className="ml-1 text-sm text-faint">/mo recent</span>
          </p>
          <p className="mt-1 text-xs text-mute">
            {spendHistory && spendHistory.points.some((p) => p.total > 0)
              ? `Average over the last 3 months of completed history, in ${base}.`
              : "Track your average monthly spend over time, normalized into your base currency."}
          </p>
        </Link>
      </section>
    </div>
  );
}
