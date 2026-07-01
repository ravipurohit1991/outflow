import { useState, type FormEvent, type ReactNode } from "react";

import type { BillingInterval, Category, Subscription, SubscriptionInput, SubscriptionStatus } from "../types";
import { longDate, money } from "../lib/format";
import Modal from "./Modal";

const INTERVALS: BillingInterval[] = ["day", "week", "month", "year"];
const STATUSES: SubscriptionStatus[] = ["active", "paused", "canceled"];

function Field({ label, children, span2 = false }: { label: string; children: ReactNode; span2?: boolean }) {
  return (
    <label className={`flex flex-col gap-1.5 ${span2 ? "sm:col-span-2" : ""}`}>
      <span className="text-xs font-medium text-mute">{label}</span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded-md border border-line bg-ledger px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-brass focus:outline-none";

export default function SubscriptionForm({
  initial,
  categories,
  currencies,
  defaultCurrency,
  busy,
  error,
  onSubmit,
  onClose,
}: {
  initial: Subscription | null;
  categories: Category[];
  currencies: string[];
  defaultCurrency: string;
  busy: boolean;
  error: string | null;
  onSubmit: (body: SubscriptionInput) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [url, setUrl] = useState(initial?.url ?? "");
  const [price, setPrice] = useState(initial ? String(initial.price) : "");
  const [currency, setCurrency] = useState(initial?.currency ?? defaultCurrency);
  const [every, setEvery] = useState(initial ? String(initial.billing_every) : "1");
  const [interval, setInterval_] = useState<BillingInterval>(initial?.billing_interval ?? "month");
  const [startDate, setStartDate] = useState(
    initial?.start_date ?? new Date().toISOString().slice(0, 10),
  );
  const [status, setStatus] = useState<SubscriptionStatus>(initial?.status ?? "active");
  const [categoryId, setCategoryId] = useState<string>(
    initial?.category_id != null ? String(initial.category_id) : "",
  );
  const [paymentMethod, setPaymentMethod] = useState(initial?.payment_method ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [localError, setLocalError] = useState<string | null>(null);

  const currencyOptions = currencies.includes(currency)
    ? currencies
    : [currency, ...currencies];

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsedPrice = Number(price);
    if (!name.trim()) {
      setLocalError("Give the subscription a name.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setLocalError("Price must be a number greater than zero.");
      return;
    }
    const parsedEvery = Math.max(1, Math.min(120, Math.round(Number(every) || 1)));
    setLocalError(null);
    onSubmit({
      name: name.trim(),
      url: url.trim() || null,
      price: parsedPrice,
      currency,
      billing_every: parsedEvery,
      billing_interval: interval,
      start_date: startDate,
      status,
      payment_method: paymentMethod.trim() || null,
      notes: notes.trim() || null,
      category_id: categoryId ? Number(categoryId) : null,
    });
  }

  const shownError = localError ?? error;

  return (
    <Modal title={initial ? `Edit ${initial.name}` : "Add subscription"} onClose={onClose} wide>
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Name" span2>
          <input
            className={inputClass}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Netflix, gym, car insurance…"
            maxLength={120}
            required
          />
        </Field>

        <Field label="Price">
          <input
            className={inputClass}
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            inputMode="decimal"
            placeholder="9.99"
            required
          />
        </Field>
        <Field label="Currency">
          <select
            className={inputClass}
            value={currency}
            onChange={(event) => setCurrency(event.target.value)}
          >
            {currencyOptions.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Repeats">
          <div className="flex gap-2">
            <input
              className={`${inputClass} w-20`}
              value={every}
              onChange={(event) => setEvery(event.target.value)}
              inputMode="numeric"
              aria-label="Repeat interval count"
            />
            <select
              className={inputClass}
              value={interval}
              onChange={(event) => setInterval_(event.target.value as BillingInterval)}
              aria-label="Repeat interval unit"
            >
              {INTERVALS.map((option) => (
                <option key={option} value={option}>
                  {Number(every) === 1 ? option : `${option}s`}
                </option>
              ))}
            </select>
          </div>
        </Field>
        <Field label="First billing date">
          <input
            type="date"
            className={inputClass}
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            required
          />
        </Field>

        <Field label="Category">
          <select
            className={inputClass}
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
          >
            <option value="">No category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <div className="flex gap-1 rounded-md border border-line bg-ledger p-1">
            {STATUSES.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setStatus(option)}
                className={`flex-1 rounded px-2 py-1.5 text-xs capitalize transition-colors ${
                  status === option
                    ? "bg-panel2 font-medium text-brass"
                    : "text-mute hover:text-ink"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Payment method">
          <input
            className={inputClass}
            value={paymentMethod}
            onChange={(event) => setPaymentMethod(event.target.value)}
            placeholder="Visa ···· 4242"
            maxLength={80}
          />
        </Field>
        <Field label="Website">
          <input
            className={inputClass}
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://…"
            maxLength={300}
          />
        </Field>

        <Field label="Notes" span2>
          <textarea
            className={`${inputClass} min-h-16 resize-y`}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={2000}
            placeholder="Shared with family, cancel before renewal, …"
          />
        </Field>

        {initial && initial.price_history.length > 0 && (
          <div className="sm:col-span-2">
            <p className="text-xs font-medium text-mute">Price history</p>
            <ul className="mt-1.5 flex flex-col gap-1 rounded-md border border-line bg-ledger px-3 py-2">
              {initial.price_history.map((change, index) => (
                <li key={index} className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-faint">{longDate(change.changed_at)}</span>
                  <span className={change.new_price > change.old_price ? "text-debit" : "text-mint"}>
                    {money(change.old_price, initial.currency)} →{" "}
                    {money(change.new_price, initial.currency)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-[11px] text-faint">
              Changing the price above records a new entry automatically.
            </p>
          </div>
        )}

        {shownError && (
          <p className="text-sm text-debit sm:col-span-2" role="alert">
            {shownError}
          </p>
        )}

        <div className="flex justify-end gap-2 sm:col-span-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-line px-3.5 py-2 text-sm text-ink transition-colors hover:bg-panel2"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-brass px-4 py-2 text-sm font-medium text-onbrass transition-colors hover:bg-brasshi disabled:opacity-50"
          >
            {busy ? "Saving…" : initial ? "Save changes" : "Add subscription"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
