export type BillingInterval = "day" | "week" | "month" | "year";
export type SubscriptionStatus = "active" | "paused" | "canceled";

export interface Category {
  id: number;
  name: string;
  color: string;
}

export interface PriceChange {
  old_price: number;
  new_price: number;
  changed_at: string;
}

export interface SubscriptionInput {
  name: string;
  url: string | null;
  price: number;
  currency: string;
  billing_every: number;
  billing_interval: BillingInterval;
  start_date: string;
  status: SubscriptionStatus;
  payment_method: string | null;
  notes: string | null;
  category_id: number | null;
}

export interface Subscription extends SubscriptionInput {
  id: number;
  category: Category | null;
  created_at: string;
  next_renewal: string | null;
  monthly_cost: number;
  yearly_cost: number;
  monthly_cost_base: number;
  base_currency: string;
  price_history: PriceChange[];
}

export interface Settings {
  base_currency: string;
  exchange_rates: Record<string, number>;
  auth_enabled: boolean;
  version: string;
}

export interface UpcomingItem {
  subscription_id: number;
  name: string;
  category: Category | null;
  date: string;
  amount: number;
  currency: string;
  amount_base: number;
}

export interface Summary {
  base_currency: string;
  monthly_total: number;
  yearly_total: number;
  active_count: number;
  paused_count: number;
  canceled_count: number;
  upcoming_30d_count: number;
  upcoming_30d_total: number;
  next_renewal: UpcomingItem | null;
}

export interface CategorySpend {
  category_id: number | null;
  name: string;
  color: string;
  monthly_total: number;
  count: number;
}

export interface TimelinePoint {
  month: string;
  total: number;
}

export interface CalendarDay {
  date: string;
  items: UpcomingItem[];
}

export interface CalendarData {
  year: number;
  month: number;
  days: CalendarDay[];
}

export interface ImportResult {
  imported: number;
  skipped: string[];
}

export interface PriceCreepItem {
  subscription_id: number;
  name: string;
  category: Category | null;
  currency: string;
  first_price: number;
  current_price: number;
  first_annual_cost: number;
  current_annual_cost: number;
  annual_impact: number;
  percent_change: number;
  change_count: number;
  last_changed_at: string | null;
  base_currency: string;
}

export interface PriceCreep {
  base_currency: string;
  total_annual_impact: number;
  hiked_count: number;
  biggest_hike: PriceCreepItem | null;
  items: PriceCreepItem[];
}

export interface SpendHistoryPoint {
  month: string;
  total: number;
  subscription_count: number;
}

export interface SpendHistory {
  base_currency: string;
  start_month: string;
  end_month: string;
  average_monthly: number;
  average_recent: number;
  change_pct: number;
  points: SpendHistoryPoint[];
}

export interface SubscriptionFilters {
  status?: SubscriptionStatus;
  category_id?: number;
  search?: string;
  sort?: "next_renewal" | "name" | "price" | "created";
}
