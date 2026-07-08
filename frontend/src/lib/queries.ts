import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { api } from "./api";
import type {
  CalendarData,
  Category,
  CategorySpend,
  ImportResult,
  PriceCreep,
  Settings,
  SpendHistory,
  Subscription,
  SubscriptionFilters,
  SubscriptionInput,
  Summary,
  TimelinePoint,
  UpcomingItem,
} from "../types";

// ------------------------------------------------------------------ queries

export function useSummary() {
  return useQuery({
    queryKey: ["summary"],
    queryFn: () => api<Summary>("/api/analytics/summary"),
  });
}

export function useSubscriptions(filters: SubscriptionFilters = {}) {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.category_id != null) params.set("category_id", String(filters.category_id));
  if (filters.search) params.set("search", filters.search);
  if (filters.sort) params.set("sort", filters.sort);
  const qs = params.toString();
  return useQuery({
    queryKey: ["subscriptions", filters],
    queryFn: () => api<Subscription[]>(`/api/subscriptions${qs ? `?${qs}` : ""}`),
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: () => api<Category[]>("/api/categories"),
  });
}

export function useByCategory() {
  return useQuery({
    queryKey: ["by-category"],
    queryFn: () => api<CategorySpend[]>("/api/analytics/by-category"),
  });
}

export function useUpcoming(days = 30) {
  return useQuery({
    queryKey: ["upcoming", days],
    queryFn: () => api<UpcomingItem[]>(`/api/analytics/upcoming?days=${days}`),
  });
}

export function useTimeline(months = 12) {
  return useQuery({
    queryKey: ["timeline", months],
    queryFn: () => api<TimelinePoint[]>(`/api/analytics/timeline?months=${months}`),
  });
}

export function useCalendar(year: number, month: number) {
  return useQuery({
    queryKey: ["calendar", year, month],
    queryFn: () => api<CalendarData>(`/api/analytics/calendar?year=${year}&month=${month}`),
  });
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: () => api<Settings>("/api/settings"),
  });
}

export function usePriceCreep() {
  return useQuery({
    queryKey: ["price-creep"],
    queryFn: () => api<PriceCreep>("/api/analytics/price-creep"),
  });
}

export function useSpendHistory(months = 12, categoryId?: number) {
  const params = new URLSearchParams();
  params.set("months", String(months));
  if (categoryId != null) params.set("category_id", String(categoryId));
  return useQuery({
    queryKey: ["spend-history", months, categoryId ?? null],
    queryFn: () =>
      api<SpendHistory>(
        `/api/analytics/spend-history?${params.toString()}`,
      ),
  });
}

// ---------------------------------------------------------------- mutations

function useInvalidatingMutation<TArgs, TResult>(
  mutationFn: (args: TArgs) => Promise<TResult>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

export function useCreateSubscription() {
  return useInvalidatingMutation((body: SubscriptionInput) =>
    api<Subscription>("/api/subscriptions", { method: "POST", body: JSON.stringify(body) }),
  );
}

export function useUpdateSubscription() {
  return useInvalidatingMutation(({ id, body }: { id: number; body: SubscriptionInput }) =>
    api<Subscription>(`/api/subscriptions/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  );
}

export function useDeleteSubscription() {
  return useInvalidatingMutation((id: number) =>
    api<void>(`/api/subscriptions/${id}`, { method: "DELETE" }),
  );
}

export function useCreateCategory() {
  return useInvalidatingMutation((body: { name: string; color: string }) =>
    api<Category>("/api/categories", { method: "POST", body: JSON.stringify(body) }),
  );
}

export function useUpdateCategory() {
  return useInvalidatingMutation(
    ({ id, body }: { id: number; body: { name?: string; color?: string } }) =>
      api<Category>(`/api/categories/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  );
}

export function useDeleteCategory() {
  return useInvalidatingMutation((id: number) =>
    api<void>(`/api/categories/${id}`, { method: "DELETE" }),
  );
}

export function useSaveSettings() {
  return useInvalidatingMutation(
    (body: { base_currency: string; exchange_rates: Record<string, number> }) =>
      api<Settings>("/api/settings", { method: "PUT", body: JSON.stringify(body) }),
  );
}

export function useLoadDemoData() {
  return useInvalidatingMutation(() =>
    api<{ created: number }>("/api/demo-data", { method: "POST" }),
  );
}

export function useWipeData() {
  return useInvalidatingMutation(() =>
    api<{ subscriptions_deleted: number }>("/api/data", { method: "DELETE" }),
  );
}

export function useImportCsv() {
  return useInvalidatingMutation((file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api<ImportResult>("/api/import/csv", { method: "POST", body: form });
  });
}
