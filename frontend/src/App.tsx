// src/App.tsx
import { BrowserRouter, Routes, Route, Navigate, NavLink, useNavigate } from "react-router-dom";
import { Toaster, toast } from "react-hot-toast";
import { useAuth } from "./hooks/useAuth";
import { usePushNotifications } from "./hooks/usePushNotifications";
import { Notification as SRNotification } from "./lib/supabase";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

// Pages
import Login from "./pages/Login";
import AdminHome from "./pages/AdminHome";
import WorkerHome from "./pages/WorkerHome";

// Components
import Dashboard from "./components/Dashboard";
import CalendarView from "./components/CalendarView";
import WorkersAdmin from "./components/WorkersAdmin";
import ShiftTypesAdmin from "./components/ShiftTypesAdmin";
import TeamSettings from "./components/TeamSettings";
import ScheduleGenerator from "./components/ScheduleGenerator";
import AnalyticsDashboard from "./components/AnalyticsDashboard";
import AdminBroadcast from "./components/AdminBroadcast";
import ShiftSwaps from "./components/ShiftSwaps";
import Settings from "./components/Settings";

// ---------------------------------------------------------------
// Layout raiz (com sidebar)
// ---------------------------------------------------------------
function Layout() {
  const { user, profile, signOut, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);

  const handleNotif = useCallback((n: SRNotification) => {
    toast(n.title + (n.body ? ` — ${n.body}` : ""), { icon: "🔔" });
    setUnread((prev) => prev + 1);
  }, []);

  usePushNotifications({ userId: user?.id, onNotification: handleNotif });

  useEffect(() => {
    if (!user) return;
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("read", false)
      .then(({ count }) => setUnread(count ?? 0));
  }, [user]);

  if (!user) return <Navigate to="/login" replace />;

  const navItems = isAdmin
    ? [
        { to: "/dashboard", label: "Dashboard", icon: "⬛" },
        { to: "/calendar", label: "Calendário", icon: "📅" },
        { to: "/workers", label: "Workers", icon: "👥" },
        { to: "/shift-types", label: "Turnos", icon: "🕐" },
        { to: "/schedules", label: "Escalas AI", icon: "🤖" },
        { to: "/swaps", label: "Trocas", icon: "🔄" },
        { to: "/analytics", label: "Analytics", icon: "📊" },
        { to: "/broadcast", label: "Broadcast", icon: "📢" },
        { to: "/team-settings", label: "Equipa", icon: "⚙️" },
        { to: "/settings", label: "Definições", icon: "🔧" },
      ]
    : [
        { to: "/dashboard", label: "Dashboard", icon: "⬛" },
        { to: "/calendar", label: "Calendário", icon: "📅" },
        { to: "/swaps", label: "Trocas", icon: "🔄" },
        { to: "/settings", label: "Definições", icon: "🔧" },
      ];

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-56 bg-slate-950 border-r border-slate-800 flex flex-col shrink-0">
        <div className="px-5 py-5 border-b border-slate-800">
          <div className="text-lg font-bold text-indigo-400">ShiftRoster</div>
          <div className="text-xs text-slate-500 mt-0.5">{profile?.name ?? user.email}</div>
          <span className={`badge mt-1 ${isAdmin ? "badge-purple" : "badge-blue"}`}>
            {profile?.role ?? "worker"}
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all duration-100 ${
                  isActive
                    ? "bg-indigo-600/20 text-indigo-300 font-medium"
                    : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                }`
              }
            >
              <span className="text-base">{item.icon}</span>
              {item.label}
              {item.to === "/dashboard" && unread > 0 && (
                <span className="ml-auto bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-800">
          <button
            onClick={() => { signOut(); navigate("/login"); }}
            className="w-full text-left px-3 py-2 rounded-lg text-sm text-slate-500 hover:bg-slate-800 hover:text-slate-200 transition"
          >
            🚪 Sair
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto bg-slate-900">
        <Routes>
          <Route path="/dashboard" element={<Dashboard unread={unread} onReadAll={() => setUnread(0)} />} />
          <Route path="/calendar" element={<CalendarView />} />
          <Route path="/swaps" element={<ShiftSwaps />} />
          <Route path="/settings" element={<Settings />} />
          {isAdmin && (
            <>
              <Route path="/workers" element={<WorkersAdmin />} />
              <Route path="/shift-types" element={<ShiftTypesAdmin />} />
              <Route path="/schedules" element={<ScheduleGenerator />} />
              <Route path="/analytics" element={<AnalyticsDashboard />} />
              <Route path="/broadcast" element={<AdminBroadcast />} />
              <Route path="/team-settings" element={<TeamSettings />} />
            </>
          )}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
}

// ---------------------------------------------------------------
// Root App
// ---------------------------------------------------------------
export default function App() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: { background: "#1e293b", color: "#e2e8f0", border: "1px solid #334155" },
        }}
      />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/*" element={<AuthGuard />} />
      </Routes>
    </BrowserRouter>
  );
}

function AuthGuard() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center text-slate-400">
        <div className="animate-pulse">A carregar…</div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Layout />;
}
