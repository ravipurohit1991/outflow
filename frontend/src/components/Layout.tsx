import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import {
  CalendarDays,
  CreditCard,
  Github,
  LayoutDashboard,
  LineChart,
  Moon,
  Settings2,
  Sun,
  TrendingUp,
} from "lucide-react";

import { useTheme } from "../lib/theme";
import { useSummary } from "../lib/queries";
import { money } from "../lib/format";
import { GITHUB_URL } from "../lib/constants";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/subscriptions", label: "Subscriptions", icon: CreditCard },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/trends", label: "Spend trends", icon: LineChart },
  { to: "/creep", label: "Price creep", icon: TrendingUp },
  { to: "/settings", label: "Settings", icon: Settings2 },
];

function navClass({ isActive }: { isActive: boolean }): string {
  return [
    "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors",
    isActive
      ? "bg-panel2 font-medium text-brass"
      : "text-mute hover:bg-panel2 hover:text-ink",
  ].join(" ");
}

function Wordmark() {
  return (
    <span className="font-display text-[26px] italic leading-none tracking-tight text-ink">
      Outflow
    </span>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const { theme, toggle } = useTheme();
  const { data: summary } = useSummary();

  const themeButton = (
    <button
      type="button"
      onClick={toggle}
      className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-mute transition-colors hover:bg-panel2 hover:text-ink"
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
    >
      {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      <span className="hidden md:inline">{theme === "dark" ? "Light theme" : "Dark theme"}</span>
    </button>
  );

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-56 flex-col border-r border-line bg-panel md:flex">
        <div className="px-5 pb-6 pt-6">
          <Wordmark />
          <p className="mt-1 font-mono text-[11px] text-faint">recurring, reckoned.</p>
        </div>
        <nav className="flex flex-col gap-1 px-3" aria-label="Main">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === "/"} className={navClass}>
              <Icon className="h-4 w-4" aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-1 px-3 pb-5">
          {summary && summary.active_count > 0 && (
            <div className="mb-2 rounded-md border border-line bg-ledger px-3 py-2.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-faint">
                monthly outflow
              </p>
              <p className="mt-0.5 font-mono text-sm text-debit">
                −{money(summary.monthly_total, summary.base_currency)}
              </p>
            </div>
          )}
          {themeButton}
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-mute transition-colors hover:bg-panel2 hover:text-ink"
          >
            <Github className="h-4 w-4" aria-hidden />
            GitHub
          </a>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-panel px-4 py-3 md:hidden">
        <Wordmark />
        <div className="flex items-center gap-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              aria-label={label}
              className={({ isActive }) =>
                `rounded-md p-2 ${isActive ? "bg-panel2 text-brass" : "text-mute"}`
              }
            >
              <Icon className="h-5 w-5" aria-hidden />
            </NavLink>
          ))}
          {themeButton}
        </div>
      </header>

      <div className="md:pl-56">
        <main className="mx-auto max-w-[1120px] px-4 py-6 md:px-10 md:py-10">{children}</main>
      </div>
    </div>
  );
}
