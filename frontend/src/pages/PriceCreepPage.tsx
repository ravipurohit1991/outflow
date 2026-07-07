import { useMemo } from "react";
import { Link } from "react-router-dom";
import { TrendingUp } from "lucide-react";

import type { PriceCreepItem } from "../types";
import { usePriceCreep } from "../lib/queries";
import { longDate, money, percentChange, shortDate } from "../lib/format";
import Monogram from "../components/Monogram";
import StatCard from "../components/StatCard";

function PriceCreepRow({
  item,
  maxImpact,
  baseCurrency,
}: {
  item: PriceCreepItem;
  maxImpact: number;
  baseCurrency: string;
}) {
  const widthPct = maxImpact > 0 ? (item.annual_impact / maxImpact) * 100 : 0;
  return (
    <li className="rounded-lg border border-line bg-panel p-4">
      <div className="flex items-start gap-3">
        <Monogram name={item.name} color={item.category?.color} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-sm font-medium text-ink">{item.name}</p>
            <span className="font-mono text-sm text-debit">
              +{money(item.annual_impact, baseCurrency)}/yr
            </span>
          </div>
          <p className="mt-0.5 text-xs text-mute">
            {item.category?.name ?? "Uncategorized"}
            {item.change_count > 1 && ` · ${item.change_count} price changes`}
            {item.last_changed_at && ` · last change ${shortDate(item.last_changed_at)}`}
          </p>
        </div>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-panel2">
        <div
          className="h-1.5 rounded-full bg-debit/70"
          style={{ width: `${widthPct}%` }}
          aria-hidden
        />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-faint">
        <span>
          was {money(item.first_price, item.currency)}/{item.currency === item.base_currency ? "" : "fx"}
        </span>
        <span>
          now {money(item.current_price, item.currency)}
        </span>
        <span className="text-debit">{percentChange(item.first_price, item.current_price)}</span>
        <span className="ml-auto">
          {money(item.current_annual_cost, baseCurrency)} now /{" "}
          {money(item.first_annual_cost, baseCurrency)} then, per year
        </span>
      </div>
    </li>
  );
}

export default function PriceCreepPage() {
  const { data, isLoading } = usePriceCreep();
  const baseCurrency = data?.base_currency ?? "USD";

  const maxImpact = useMemo(
    () => Math.max(0, ...(data?.items ?? []).map((item) => item.annual_impact)),
    [data],
  );

  if (isLoading) {
    return <p className="font-mono text-sm text-faint">Reading the price ledger…</p>;
  }

  if (!data) {
    return <p className="font-mono text-sm text-faint">Reading the price ledger…</p>;
  }

  if (data.items.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <div className="rise">
          <p className="font-mono text-[11px] uppercase tracking-wider text-faint">price creep</p>
          <h1 className="font-display text-4xl text-ink">No hikes on record</h1>
        </div>
        <div className="rise rounded-xl border border-dashed border-line bg-panel/50 px-6 py-12 text-center">
          <p className="text-sm text-mute">
            When a subscription price goes up, Outflow records the change. This page will show
            the total annualized cost of those hikes in {baseCurrency}.
          </p>
          <Link
            to="/subscriptions"
            className="mt-4 inline-block text-sm text-brass hover:text-brasshi"
          >
            Back to subscriptions →
          </Link>
        </div>
      </div>
    );
  }

  const biggest = data.biggest_hike;

  return (
    <div className="flex flex-col gap-5">
      <section className="rise">
        <p className="font-mono text-[11px] uppercase tracking-wider text-faint">price creep</p>
        <h1 className="font-display text-4xl text-ink">
          +{money(data.total_annual_impact, baseCurrency)}/yr in hikes
        </h1>
        <p className="mt-1 text-sm text-mute">
          Across {data.hiked_count} {data.hiked_count === 1 ? "subscription" : "subscriptions"} that
          have raised prices since the first record.
        </p>
      </section>

      <section
        className="rise grid grid-cols-1 gap-4 sm:grid-cols-3"
        style={{ animationDelay: "60ms" }}
      >
        <StatCard
          label="annual cost of recorded hikes"
          value={`+${money(data.total_annual_impact, baseCurrency)}`}
          tone="debit"
          hint={`normalized into ${baseCurrency}`}
        />
        <StatCard
          label="subscriptions with hikes"
          value={String(data.hiked_count)}
          hint="that have a recorded price increase"
        />
        <StatCard
          label="biggest single hike"
          value={
            biggest
              ? `+${money(biggest.annual_impact, baseCurrency)}/yr`
              : "—"
          }
          tone={biggest ? "debit" : "ink"}
          hint={
            biggest
              ? `${biggest.name}, ${percentChange(biggest.first_price, biggest.current_price)} since first record`
              : undefined
          }
        />
      </section>

      <section
        className="rise grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]"
        style={{ animationDelay: "120ms" }}
      >
        <div className="rounded-lg border border-line bg-panel p-5">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-debit" aria-hidden />
            <h2 className="font-display text-2xl text-ink">Per subscription</h2>
          </div>
          <ul className="flex flex-col gap-3">
            {data.items.map((item) => (
              <PriceCreepRow
                key={item.subscription_id}
                item={item}
                maxImpact={maxImpact}
                baseCurrency={baseCurrency}
              />
            ))}
          </ul>
        </div>

        <aside className="rounded-lg border border-line bg-panel p-5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-faint">read this as</p>
          <p className="mt-2 text-sm text-ink">
            <span className="font-mono text-debit">+{money(data.total_annual_impact, baseCurrency)}/yr</span>{" "}
            is what price hikes are projected to add to your annual spend in {baseCurrency}, on
            top of what the same subscriptions cost at their first recorded price.
          </p>
          <p className="mt-3 text-xs text-mute">
            Price decreases and subscriptions with no recorded changes are intentionally excluded
            from this report — it tracks creep, not discounts.
          </p>
          {biggest && biggest.last_changed_at && (
            <div className="mt-4 rounded-md border border-line bg-ledger p-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-faint">
                most recent hike
              </p>
              <p className="mt-1 text-sm text-ink">{biggest.name}</p>
              <p className="font-mono text-[11px] text-faint">{longDate(biggest.last_changed_at)}</p>
            </div>
          )}
        </aside>
      </section>
    </div>
  );
}
