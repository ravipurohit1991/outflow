import { useEffect, useReducer } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { api, getToken } from "./lib/api";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Subscriptions from "./pages/Subscriptions";
import CalendarPage from "./pages/CalendarPage";
import PriceCreepPage from "./pages/PriceCreepPage";
import TrendsPage from "./pages/TrendsPage";
import SettingsPage from "./pages/SettingsPage";
import Login from "./pages/Login";

export default function App() {
  const [authVersion, bumpAuth] = useReducer((x: number) => x + 1, 0);

  const { data: authStatus, isLoading } = useQuery({
    queryKey: ["auth-status"],
    queryFn: () => api<{ enabled: boolean }>("/api/auth/status"),
    staleTime: Infinity,
  });

  useEffect(() => {
    const onUnauthorized = () => bumpAuth();
    window.addEventListener("outflow:unauthorized", onUnauthorized);
    return () => window.removeEventListener("outflow:unauthorized", onUnauthorized);
  }, []);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <span className="font-display text-2xl italic text-mute">Outflow</span>
      </div>
    );
  }

  // authVersion forces this check to re-run after login/logout events.
  void authVersion;
  if (authStatus?.enabled && !getToken()) {
    return <Login onSuccess={bumpAuth} />;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/subscriptions" element={<Subscriptions />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/creep" element={<PriceCreepPage />} />
        <Route path="/trends" element={<TrendsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
