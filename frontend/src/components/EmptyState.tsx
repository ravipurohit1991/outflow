import { Plus, Sprout } from "lucide-react";

import { useLoadDemoData } from "../lib/queries";
import { useToast } from "../lib/toast";

export default function EmptyState({ onAdd }: { onAdd: () => void }) {
  const loadDemo = useLoadDemoData();
  const toast = useToast();

  return (
    <div className="rise flex flex-col items-center rounded-xl border border-dashed border-line bg-panel/50 px-6 py-16 text-center">
      <p className="font-display text-2xl text-ink">Nothing recurring yet.</p>
      <p className="mt-2 max-w-sm text-sm text-mute">
        Add your first subscription to start the ledger, or load sample data to look around
        first — you can erase it in one click from Settings.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        <button
          type="button"
          onClick={onAdd}
          className="flex items-center gap-1.5 rounded-md bg-brass px-4 py-2 text-sm font-medium text-onbrass transition-colors hover:bg-brasshi"
        >
          <Plus className="h-4 w-4" /> Add subscription
        </button>
        <button
          type="button"
          disabled={loadDemo.isPending}
          onClick={() =>
            loadDemo.mutate(undefined, {
              onSuccess: (result) => toast.success(`Loaded ${result.created} sample subscriptions`),
              onError: (error) => toast.error(error.message),
            })
          }
          className="flex items-center gap-1.5 rounded-md border border-line px-4 py-2 text-sm text-ink transition-colors hover:bg-panel2 disabled:opacity-50"
        >
          <Sprout className="h-4 w-4" />
          {loadDemo.isPending ? "Loading…" : "Load sample data"}
        </button>
      </div>
    </div>
  );
}
