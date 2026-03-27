// src/components/Dashboard.tsx
import { useEffect, useState } from "react";
import { supabase, Notification as SRNotification, Schedule } from "../lib/supabase";
import { useAuth } from "../hooks/useAuth";
import { toast } from "react-hot-toast";

interface Props {
  unread: number;
  onReadAll: () => void;
}

export default function Dashboard({ unread, onReadAll }: Props) {
  const { user, profile, isAdmin, updateProfile } = useAuth();
  const [notifications, setNotifications] = useState<SRNotification[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !profile?.team_id) return;
    Promise.all([fetchNotifications(), fetchSchedules()]).finally(() =>
      setLoading(false)
    );
  }, [user, profile?.team_id]);

  async function fetchNotifications() {
    if (!user) return;
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("sent_at", { ascending: false })
      .limit(10);
    setNotifications((data as SRNotification[]) ?? []);
  }

  async function fetchSchedules() {
    if (!profile?.team_id) return;
    const { data } = await supabase
      .from("schedules")
      .select("*")
      .eq("team_id", profile.team_id)
      .eq("status", "published");
    setSchedules((data as Schedule[]) ?? []);
  }

  async function markAllRead() {
    if (!user) return;
    await supabase
      .from("notifications")
      .update({ read: true })
      .eq("user_id", user.id)
      .eq("read", false);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    onReadAll();
    toast.success("Notificações marcadas como lidas");
  }

  async function togglePush() {
    try {
      await updateProfile({ push_enabled: !profile?.push_enabled });
      toast.success("Preferência atualizada");
    } catch {
      toast.error("Erro ao atualizar preferência");
    }
  }

  async function toggleEmail() {
    try {
      await updateProfile({ email_enabled: !profile?.email_enabled });
      toast.success("Preferência atualizada");
    } catch {
      toast.error("Erro ao atualizar preferência");
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-slate-400 animate-pulse">A carregar dashboard…</div>
    );
  }

  const typeIcon: Record<string, string> = {
    shift_assigned: "📋",
    shift_changed: "✏️",
    swap_approved: "✅",
    swap_rejected: "❌",
    broadcast: "📢",
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Dashboard</h1>
        <p className="text-slate-500 text-sm mt-1">
          Bem-vindo/a, {profile?.name ?? user?.email}
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Escalas publicadas"
          value={schedules.length}
          icon="📅"
          color="indigo"
        />
        <StatCard
          label="Notificações"
          value={unread}
          icon="🔔"
          color="yellow"
          highlight={unread > 0}
        />
        <StatCard
          label="Papel"
          value={profile?.role ?? "—"}
          icon={isAdmin ? "👑" : "👤"}
          color={isAdmin ? "purple" : "blue"}
          text
        />
        <StatCard
          label="Equipa ID"
          value={profile?.team_id ?? "—"}
          icon="🏢"
          color="green"
          text
        />
      </div>

      {/* Notification Preferences */}
      <div className="card">
        <h2 className="text-sm font-semibold text-slate-300 mb-3">Preferências de notificação</h2>
        <div className="flex flex-wrap gap-4">
          <Toggle
            label="Push notifications"
            enabled={profile?.push_enabled ?? false}
            onToggle={togglePush}
          />
          <Toggle
            label="Email notifications"
            enabled={profile?.email_enabled ?? false}
            onToggle={toggleEmail}
          />
        </div>
      </div>

      {/* Recent Notifications */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-300">
            Notificações recentes
            {unread > 0 && (
              <span className="ml-2 bg-red-500 text-white text-xs rounded-full px-2 py-0.5">
                {unread} novas
              </span>
            )}
          </h2>
          {unread > 0 && (
            <button onClick={markAllRead} className="btn-ghost text-xs py-1 px-2">
              Marcar todas como lidas
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <p className="text-slate-500 text-sm">Nenhuma notificação.</p>
        ) : (
          <div className="space-y-2">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`flex items-start gap-3 p-3 rounded-lg border transition ${
                  n.read
                    ? "border-slate-700/50 bg-slate-800/30"
                    : "border-indigo-700/50 bg-indigo-900/10"
                }`}
              >
                <span className="text-xl shrink-0">{typeIcon[n.type] ?? "🔔"}</span>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm text-slate-200">{n.title}</div>
                  {n.body && (
                    <div className="text-xs text-slate-400 mt-0.5 line-clamp-2">{n.body}</div>
                  )}
                  <div className="text-xs text-slate-600 mt-1">
                    {new Date(n.sent_at).toLocaleString("pt-PT")}
                  </div>
                </div>
                {!n.read && (
                  <span className="w-2 h-2 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Schedules */}
      {schedules.length > 0 && (
        <div className="card">
          <h2 className="text-sm font-semibold text-slate-300 mb-3">Escalas ativas</h2>
          <div className="space-y-2">
            {schedules.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between p-3 bg-slate-700/30 rounded-lg border border-slate-700"
              >
                <div>
                  <div className="font-medium text-sm text-slate-200">{s.title}</div>
                  <div className="text-xs text-slate-500">
                    {s.start_date} → {s.end_date}
                  </div>
                </div>
                <span className="badge-green">publicada</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---
function StatCard({
  label,
  value,
  icon,
  color,
  highlight,
  text,
}: {
  label: string;
  value: string | number;
  icon: string;
  color: string;
  highlight?: boolean;
  text?: boolean;
}) {
  const colorMap: Record<string, string> = {
    indigo: "border-indigo-800/50 bg-indigo-900/10",
    yellow: "border-yellow-800/50 bg-yellow-900/10",
    purple: "border-purple-800/50 bg-purple-900/10",
    blue: "border-blue-800/50 bg-blue-900/10",
    green: "border-green-800/50 bg-green-900/10",
  };
  return (
    <div
      className={`card flex flex-col gap-1 border ${colorMap[color] ?? ""} ${
        highlight ? "ring-1 ring-yellow-500/30" : ""
      }`}
    >
      <div className="text-2xl">{icon}</div>
      <div className={`font-bold ${text ? "text-base" : "text-2xl"} text-slate-100`}>
        {value}
      </div>
      <div className="text-xs text-slate-500">{label}</div>
    </div>
  );
}

function Toggle({
  label,
  enabled,
  onToggle,
}: {
  label: string;
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className="flex items-center gap-2 text-sm text-slate-300 hover:text-slate-100 transition"
    >
      <div
        className={`w-10 h-5 rounded-full relative transition-colors ${
          enabled ? "bg-indigo-600" : "bg-slate-600"
        }`}
      >
        <div
          className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
            enabled ? "translate-x-5" : ""
          }`}
        />
      </div>
      {label}
    </button>
  );
}
