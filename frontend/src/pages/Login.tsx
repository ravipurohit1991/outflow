import { useState, type FormEvent } from "react";
import { LockKeyhole } from "lucide-react";

import { api, setToken } from "../lib/api";

export default function Login({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ token: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      setToken(result.token);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form
        onSubmit={handleSubmit}
        className="rise w-full max-w-sm rounded-lg border border-line bg-panel p-6 shadow-2xl shadow-black/20"
      >
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-md bg-panel2 text-brass">
            <LockKeyhole className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h1 className="font-display text-3xl italic leading-none text-ink">Outflow</h1>
            <p className="mt-1 font-mono text-[11px] text-faint">private ledger access</p>
          </div>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-mute">Password</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="rounded-md border border-line bg-ledger px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-brass focus:outline-none"
            autoComplete="current-password"
            required
          />
        </label>

        {error && (
          <p className="mt-3 text-sm text-debit" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-5 w-full rounded-md bg-brass px-4 py-2 text-sm font-medium text-onbrass transition-colors hover:bg-brasshi disabled:opacity-50"
        >
          {busy ? "Unlocking..." : "Unlock"}
        </button>
      </form>
    </main>
  );
}
