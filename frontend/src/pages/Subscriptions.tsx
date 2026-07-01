import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Search } from "lucide-react";

import type { Subscription, SubscriptionInput, SubscriptionStatus } from "../types";
import {
  useCategories,
  useCreateSubscription,
  useDeleteSubscription,
  useSettings,
  useSubscriptions,
  useUpdateSubscription,
} from "../lib/queries";
import { money } from "../lib/format";
import { useToast } from "../lib/toast";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import SubscriptionCard from "../components/SubscriptionCard";
import SubscriptionForm from "../components/SubscriptionForm";

const STATUS_PILLS: Array<{ label: string; value: SubscriptionStatus | undefined }> = [
  { label: "All", value: undefined },
  { label: "Active", value: "active" },
  { label: "Paused", value: "paused" },
  { label: "Canceled", value: "canceled" },
];

function toInput(sub: Subscription): SubscriptionInput {
  return {
    name: sub.name,
    url: sub.url,
    price: sub.price,
    currency: sub.currency,
    billing_every: sub.billing_every,
    billing_interval: sub.billing_interval,
    start_date: sub.start_date,
    status: sub.status,
    payment_method: sub.payment_method,
    notes: sub.notes,
    category_id: sub.category_id,
  };
}

export default function Subscriptions() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<SubscriptionStatus | undefined>(undefined);
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const [sort, setSort] = useState<"next_renewal" | "name" | "price" | "created">("next_renewal");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [deleting, setDeleting] = useState<Subscription | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const filters = useMemo(
    () => ({
      status,
      category_id: categoryId,
      search: search || undefined,
      sort,
    }),
    [status, categoryId, search, sort],
  );

  const { data: subs, isLoading } = useSubscriptions(filters);
  const { data: categories } = useCategories();
  const { data: settings } = useSettings();
  const createSub = useCreateSubscription();
  const updateSub = useUpdateSubscription();
  const deleteSub = useDeleteSubscription();

  function openCreate() {
    createSub.reset();
    updateSub.reset();
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(sub: Subscription) {
    createSub.reset();
    updateSub.reset();
    setEditing(sub);
    setFormOpen(true);
  }

  useEffect(() => {
    if (searchParams.has("new")) {
      openCreate();
      const next = new URLSearchParams(searchParams);
      next.delete("new");
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const hasFilters = Boolean(status || categoryId || search);
  const activeShownTotal = (subs ?? [])
    .filter((sub) => sub.status === "active")
    .reduce((sum, sub) => sum + sub.monthly_cost_base, 0);
  const baseCurrency = settings?.base_currency ?? "USD";

  function handleSubmit(body: SubscriptionInput) {
    if (editing) {
      updateSub.mutate(
        { id: editing.id, body },
        {
          onSuccess: () => {
            setFormOpen(false);
            toast.success(`Saved changes to ${body.name}`);
          },
        },
      );
    } else {
      createSub.mutate(body, {
        onSuccess: () => {
          setFormOpen(false);
          toast.success(`Added ${body.name}`);
        },
      });
    }
  }

  function handleToggle(sub: Subscription) {
    const nextStatus: SubscriptionStatus = sub.status === "active" ? "paused" : "active";
    updateSub.mutate(
      { id: sub.id, body: { ...toInput(sub), status: nextStatus } },
      {
        onSuccess: () =>
          toast.success(nextStatus === "paused" ? `Paused ${sub.name}` : `Resumed ${sub.name}`),
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function handleDelete() {
    if (!deleting) return;
    deleteSub.mutate(deleting.id, {
      onSuccess: () => {
        toast.success(`Deleted ${deleting.name}`);
        setDeleting(null);
      },
      onError: (error) => {
        toast.error(error.message);
        setDeleting(null);
      },
    });
  }

  const inputClass =
    "rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-brass focus:outline-none";

  return (
    <div className="flex flex-col gap-4">
      <div className="rise flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl text-ink">Subscriptions</h1>
        <button
          type="button"
          onClick={openCreate}
          className="flex items-center gap-1.5 rounded-md bg-brass px-4 py-2 text-sm font-medium text-onbrass transition-colors hover:bg-brasshi"
        >
          <Plus className="h-4 w-4" /> Add subscription
        </button>
      </div>

      <div className="rise flex flex-wrap items-center gap-2" style={{ animationDelay: "60ms" }}>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
          <input
            className={`${inputClass} w-52 pl-8`}
            placeholder="Search by name"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            aria-label="Search subscriptions"
          />
        </div>

        <div className="flex rounded-md border border-line bg-panel p-0.5">
          {STATUS_PILLS.map((pill) => (
            <button
              key={pill.label}
              type="button"
              onClick={() => setStatus(pill.value)}
              className={`rounded px-2.5 py-1.5 text-xs transition-colors ${
                status === pill.value
                  ? "bg-panel2 font-medium text-brass"
                  : "text-mute hover:text-ink"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <select
          className={inputClass}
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

        <select
          className={inputClass}
          value={sort}
          onChange={(event) => setSort(event.target.value as typeof sort)}
          aria-label="Sort"
        >
          <option value="next_renewal">Next renewal first</option>
          <option value="price">Most expensive first</option>
          <option value="name">Name A–Z</option>
          <option value="created">Recently added</option>
        </select>
      </div>

      {subs && subs.length > 0 && (
        <p className="font-mono text-xs text-faint">
          {subs.length} shown · active ones total −{money(activeShownTotal, baseCurrency)}/mo
        </p>
      )}

      {isLoading ? (
        <p className="font-mono text-sm text-faint">Opening the ledger…</p>
      ) : subs && subs.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {subs.map((sub) => (
            <SubscriptionCard
              key={sub.id}
              sub={sub}
              onEdit={() => openEdit(sub)}
              onToggle={() => handleToggle(sub)}
              onDelete={() => setDeleting(sub)}
            />
          ))}
        </div>
      ) : hasFilters ? (
        <div className="rounded-xl border border-dashed border-line px-6 py-12 text-center">
          <p className="text-sm text-mute">
            Nothing matches these filters. Clear them to see the whole ledger.
          </p>
        </div>
      ) : (
        <EmptyState onAdd={openCreate} />
      )}

      {formOpen && (
        <SubscriptionForm
          initial={editing}
          categories={categories ?? []}
          currencies={Object.keys(settings?.exchange_rates ?? { USD: 1 }).sort()}
          defaultCurrency={baseCurrency}
          busy={createSub.isPending || updateSub.isPending}
          error={(editing ? updateSub.error : createSub.error)?.message ?? null}
          onSubmit={handleSubmit}
          onClose={() => setFormOpen(false)}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          body="This removes the subscription and its price history from the ledger. There is no undo."
          confirmLabel="Delete subscription"
          busy={deleteSub.isPending}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
