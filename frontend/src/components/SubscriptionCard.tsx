import { ExternalLink, Pause, Pencil, Play, Trash2, TrendingUp } from "lucide-react";

import type { Subscription } from "../types";
import { cycleLabel, daysUntil, money, percentChange, relativeDays, shortDate } from "../lib/format";
import Monogram from "./Monogram";

export default function SubscriptionCard({
  sub,
  onEdit,
  onToggle,
  onDelete,
}: {
  sub: Subscription;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const firstPrice = sub.price_history[0]?.old_price;
  const raisedSinceStart =
    firstPrice !== undefined && sub.price > firstPrice
      ? percentChange(firstPrice, sub.price)
      : null;

  const renewSoon = sub.next_renewal !== null && daysUntil(sub.next_renewal) <= 7;
  const showNormalized =
    sub.billing_interval !== "month" ||
    sub.billing_every !== 1 ||
    sub.currency !== sub.base_currency;

  return (
    <div
      className={`group rounded-lg border border-line bg-panel p-4 transition-colors hover:border-faint ${
        sub.status === "canceled" ? "opacity-55" : ""
      }`}
    >
      <div className="flex items-start gap-3">
        <Monogram name={sub.name} color={sub.category?.color} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate text-sm font-medium text-ink">
            <span className="truncate">{sub.name}</span>
            {sub.url && (
              <a
                href={sub.url}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open ${sub.name} website`}
                className="text-faint hover:text-brass"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </p>
          <p className="mt-0.5 truncate text-xs text-mute">
            {sub.category?.name ?? "Uncategorized"}
            {sub.payment_method ? ` · ${sub.payment_method}` : ""}
          </p>
        </div>
        <div className="flex gap-0.5 opacity-100 transition-opacity md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${sub.name}`}
            className="rounded-md p-1.5 text-mute hover:bg-panel2 hover:text-ink"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          {sub.status !== "canceled" && (
            <button
              type="button"
              onClick={onToggle}
              aria-label={sub.status === "active" ? `Pause ${sub.name}` : `Resume ${sub.name}`}
              className="rounded-md p-1.5 text-mute hover:bg-panel2 hover:text-ink"
            >
              {sub.status === "active" ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${sub.name}`}
            className="rounded-md p-1.5 text-mute hover:bg-panel2 hover:text-debit"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-baseline gap-2">
        <span className="font-mono text-lg text-ink">−{money(sub.price, sub.currency)}</span>
        <span className="text-xs text-faint">{cycleLabel(sub.billing_every, sub.billing_interval)}</span>
        {raisedSinceStart && (
          <span
            className="ml-auto flex items-center gap-1 font-mono text-[11px] text-debit"
            title={`${sub.price_history.length} price ${
              sub.price_history.length === 1 ? "change" : "changes"
            } recorded`}
          >
            <TrendingUp className="h-3 w-3" aria-hidden />
            {raisedSinceStart}
          </span>
        )}
      </div>
      {showNormalized && (
        <p className="mt-0.5 font-mono text-[11px] text-mute">
          ≈ {money(sub.monthly_cost_base, sub.base_currency)}/mo
        </p>
      )}

      <div className="mt-3 border-t border-line pt-2.5 text-xs">
        {sub.status === "active" && sub.next_renewal ? (
          <span className={renewSoon ? "text-brass" : "text-mute"}>
            renews {shortDate(sub.next_renewal)} · {relativeDays(sub.next_renewal)}
          </span>
        ) : sub.status === "paused" ? (
          <span className="text-brass/80">paused — not counted in totals</span>
        ) : (
          <span className="text-faint">canceled</span>
        )}
      </div>
    </div>
  );
}
