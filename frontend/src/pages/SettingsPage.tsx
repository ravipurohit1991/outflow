import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Download,
  LogOut,
  Palette,
  Plus,
  Save,
  Trash2,
  Upload,
  WandSparkles,
} from "lucide-react";

import type { Category } from "../types";
import { clearToken, downloadCsvExport } from "../lib/api";
import {
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useImportCsv,
  useLoadDemoData,
  useSaveSettings,
  useSettings,
  useWipeData,
} from "../lib/queries";
import { useToast } from "../lib/toast";
import ConfirmDialog from "../components/ConfirmDialog";

const inputClass =
  "rounded-md border border-line bg-ledger px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-brass focus:outline-none";

const swatches = [
  "#D4756B",
  "#A98CC8",
  "#6E9BC5",
  "#5FB0A5",
  "#8FBF6F",
  "#D9A554",
  "#CC7B96",
  "#93A29B",
];

function ratesToText(rates: Record<string, number>): string {
  return Object.entries(rates)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, rate]) => `${code}=${rate}`)
    .join("\n");
}

function parseRates(text: string): Record<string, number> {
  const result: Record<string, number> = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const [codeRaw, rateRaw] = line.includes("=") ? line.split("=") : line.split(/\s+/);
    const code = codeRaw?.trim().toUpperCase();
    const rate = Number(rateRaw);
    if (!code || code.length !== 3 || !/^[A-Z]+$/.test(code)) {
      throw new Error(`Invalid currency code in "${line}"`);
    }
    if (!Number.isFinite(rate) || rate <= 0) {
      throw new Error(`Invalid exchange rate for ${code}`);
    }
    result[code] = rate;
  }
  return result;
}

function CategoryManager({ categories }: { categories: Category[] }) {
  const toast = useToast();
  const createCategory = useCreateCategory();
  const deleteCategory = useDeleteCategory();
  const [name, setName] = useState("");
  const [color, setColor] = useState(swatches[0]);
  const [deleting, setDeleting] = useState<Category | null>(null);

  function handleAdd(event: FormEvent) {
    event.preventDefault();
    createCategory.mutate(
      { name: name.trim(), color },
      {
        onSuccess: () => {
          toast.success(`Added ${name.trim()}`);
          setName("");
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function confirmDelete() {
    if (!deleting) return;
    deleteCategory.mutate(deleting.id, {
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

  return (
    <section className="rounded-lg border border-line bg-panel p-5">
      <div className="mb-4 flex items-center gap-2">
        <Palette className="h-4 w-4 text-brass" aria-hidden />
        <h2 className="font-display text-2xl text-ink">Categories</h2>
      </div>

      <form onSubmit={handleAdd} className="mb-4 flex flex-wrap items-end gap-2">
        <label className="flex min-w-48 flex-1 flex-col gap-1.5">
          <span className="text-xs font-medium text-mute">New category</span>
          <input
            className={inputClass}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Household, tools, insurance"
            maxLength={60}
            required
          />
        </label>
        <div className="flex gap-1 rounded-md border border-line bg-ledger p-1">
          {swatches.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setColor(option)}
              className={`h-8 w-8 rounded ${color === option ? "ring-2 ring-brass" : ""}`}
              style={{ backgroundColor: option }}
              aria-label={`Use color ${option}`}
            />
          ))}
        </div>
        <button
          type="submit"
          disabled={createCategory.isPending}
          className="flex items-center gap-1.5 rounded-md bg-brass px-3.5 py-2 text-sm font-medium text-onbrass hover:bg-brasshi disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> Add
        </button>
      </form>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {categories.map((category) => (
          <div
            key={category.id}
            className="flex items-center gap-2 rounded-md border border-line bg-ledger px-3 py-2"
          >
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: category.color }}
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate text-sm text-ink">{category.name}</span>
            <button
              type="button"
              onClick={() => setDeleting(category)}
              className="rounded p-1.5 text-mute hover:bg-panel2 hover:text-debit"
              aria-label={`Delete ${category.name}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          body="Subscriptions in this category will become uncategorized."
          confirmLabel="Delete category"
          busy={deleteCategory.isPending}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </section>
  );
}

export default function SettingsPage() {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const { data: settings } = useSettings();
  const { data: categories } = useCategories();
  const saveSettings = useSaveSettings();
  const loadDemoData = useLoadDemoData();
  const wipeData = useWipeData();
  const importCsv = useImportCsv();

  const [baseCurrency, setBaseCurrency] = useState("USD");
  const [ratesText, setRatesText] = useState("USD=1");
  const [formError, setFormError] = useState<string | null>(null);
  const [wipeOpen, setWipeOpen] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setBaseCurrency(settings.base_currency);
    setRatesText(ratesToText(settings.exchange_rates));
  }, [settings]);

  const currencies = useMemo(() => {
    try {
      return Object.keys(parseRates(ratesText)).sort();
    } catch {
      return Object.keys(settings?.exchange_rates ?? { USD: 1 }).sort();
    }
  }, [ratesText, settings]);

  function handleSave(event: FormEvent) {
    event.preventDefault();
    try {
      const exchange_rates = parseRates(ratesText);
      if (!exchange_rates[baseCurrency]) {
        throw new Error(`Add a rate for ${baseCurrency} before saving`);
      }
      setFormError(null);
      saveSettings.mutate(
        { base_currency: baseCurrency, exchange_rates },
        {
          onSuccess: () => toast.success("Saved settings"),
          onError: (error) => toast.error(error.message),
        },
      );
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Invalid settings");
    }
  }

  function handleImport(file: File | undefined) {
    if (!file) return;
    importCsv.mutate(file, {
      onSuccess: (result) => {
        const skipped = result.skipped.length ? `, ${result.skipped.length} skipped` : "";
        toast.success(`Imported ${result.imported}${skipped}`);
        if (fileRef.current) fileRef.current.value = "";
      },
      onError: (error) => toast.error(error.message),
    });
  }

  function handleExport() {
    downloadCsvExport()
      .then(() => toast.success("CSV export downloaded"))
      .catch((error: Error) => toast.error(error.message));
  }

  function handleDemoData() {
    loadDemoData.mutate(undefined, {
      onSuccess: (result) => toast.success(`Loaded ${result.created} demo subscriptions`),
      onError: (error) => toast.error(error.message),
    });
  }

  function handleWipe() {
    wipeData.mutate(undefined, {
      onSuccess: (result) => {
        toast.success(`Deleted ${result.subscriptions_deleted} subscriptions`);
        setWipeOpen(false);
      },
      onError: (error) => {
        toast.error(error.message);
        setWipeOpen(false);
      },
    });
  }

  function handleLogout() {
    clearToken();
    window.location.reload();
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="rise">
        <p className="font-mono text-[11px] uppercase tracking-wider text-faint">instance</p>
        <h1 className="font-display text-4xl text-ink">Settings</h1>
        <p className="mt-1 text-sm text-mute">
          Outflow {settings?.version ?? "0.1.0"} · auth {settings?.auth_enabled ? "enabled" : "off"}
        </p>
      </section>

      <section className="rise grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
        <form onSubmit={handleSave} className="rounded-lg border border-line bg-panel p-5">
          <h2 className="font-display text-2xl text-ink">Currency</h2>
          <p className="mt-1 text-sm text-mute">
            Rates are relative values used to normalize every subscription into the base currency.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-[180px_1fr]">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-mute">Base currency</span>
              <select
                className={inputClass}
                value={baseCurrency}
                onChange={(event) => setBaseCurrency(event.target.value)}
              >
                {currencies.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-mute">Exchange rates</span>
              <textarea
                className={`${inputClass} min-h-44 font-mono text-xs`}
                value={ratesText}
                onChange={(event) => setRatesText(event.target.value)}
                spellCheck={false}
              />
            </label>
          </div>

          {formError && (
            <p className="mt-3 text-sm text-debit" role="alert">
              {formError}
            </p>
          )}

          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={saveSettings.isPending}
              className="flex items-center gap-1.5 rounded-md bg-brass px-4 py-2 text-sm font-medium text-onbrass hover:bg-brasshi disabled:opacity-50"
            >
              <Save className="h-4 w-4" /> Save settings
            </button>
          </div>
        </form>

        <aside className="rounded-lg border border-line bg-panel p-5">
          <h2 className="font-display text-2xl text-ink">Data</h2>
          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="flex items-center gap-2 rounded-md border border-line px-3.5 py-2 text-sm text-ink hover:bg-panel2"
            >
              <Download className="h-4 w-4 text-brass" /> Export CSV
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={importCsv.isPending}
              className="flex items-center gap-2 rounded-md border border-line px-3.5 py-2 text-sm text-ink hover:bg-panel2 disabled:opacity-50"
            >
              <Upload className="h-4 w-4 text-brass" /> Import CSV
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(event) => handleImport(event.target.files?.[0])}
            />
            <button
              type="button"
              onClick={handleDemoData}
              disabled={loadDemoData.isPending}
              className="flex items-center gap-2 rounded-md border border-line px-3.5 py-2 text-sm text-ink hover:bg-panel2 disabled:opacity-50"
            >
              <WandSparkles className="h-4 w-4 text-brass" /> Load demo data
            </button>
            <button
              type="button"
              onClick={() => setWipeOpen(true)}
              className="flex items-center gap-2 rounded-md border border-line px-3.5 py-2 text-sm text-debit hover:bg-panel2"
            >
              <Trash2 className="h-4 w-4" /> Erase subscriptions
            </button>
            {settings?.auth_enabled && (
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 rounded-md border border-line px-3.5 py-2 text-sm text-ink hover:bg-panel2"
              >
                <LogOut className="h-4 w-4 text-brass" /> Log out
              </button>
            )}
          </div>
        </aside>
      </section>

      <div className="rise" style={{ animationDelay: "80ms" }}>
        <CategoryManager categories={categories ?? []} />
      </div>

      {wipeOpen && (
        <ConfirmDialog
          title="Erase all subscriptions?"
          body="This deletes every subscription and price history entry. Categories and settings stay."
          confirmLabel="Erase data"
          busy={wipeData.isPending}
          onConfirm={handleWipe}
          onCancel={() => setWipeOpen(false)}
        />
      )}
    </div>
  );
}
