// src/components/Settings.tsx
import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { usePushNotifications } from "../hooks/usePushNotifications";
import { toast } from "react-hot-toast";

const SHIFT_HOURS_OPTIONS = [
  { value: "morning", label: "Manhã" },
  { value: "evening", label: "Tarde" },
  { value: "night", label: "Noite" },
  { value: "mixed", label: "Misto" },
];

export default function Settings() {
  const { user, profile, updateProfile } = useAuth();
  const { registerPush } = usePushNotifications({ userId: user?.id });

  const [saving, setSaving] = useState(false);
  const [prefs, setPrefs] = useState({
    preferred_shifts: (profile?.preferences?.preferred_shifts as string[]) ?? [],
    shift_hours: (profile?.preferences?.shift_hours as string) ?? "mixed",
    preference_weight: (profile?.preferences?.preference_weight as number) ?? 0.5,
  });

  async function save() {
    setSaving(true);
    try {
      await updateProfile({
        push_enabled: profile?.push_enabled,
        email_enabled: profile?.email_enabled,
        preferences: prefs,
      });
      toast.success("Definições guardadas");
    } catch {
      toast.error("Erro ao guardar");
    } finally {
      setSaving(false);
    }
  }

  async function enablePush() {
    const token = await registerPush();
    if (token) toast.success("Push notifications ativadas");
    else toast.error("Não foi possível ativar push notifications");
  }

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-slate-100">Definições</h1>

      {/* Conta */}
      <div className="card space-y-3">
        <h2 className="font-semibold text-slate-300">Conta</h2>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white font-bold">
            {profile?.name?.[0]?.toUpperCase() ?? "?"}
          </div>
          <div>
            <div className="text-slate-200 font-medium">{profile?.name}</div>
            <div className="text-slate-500 text-sm">{profile?.email}</div>
          </div>
          <span className={`ml-auto badge ${profile?.role === "admin" ? "badge-purple" : "badge-blue"}`}>
            {profile?.role}
          </span>
        </div>
      </div>

      {/* Notificações */}
      <div className="card space-y-4">
        <h2 className="font-semibold text-slate-300">Notificações</h2>

        <div className="space-y-3">
          <ToggleRow
            label="Push notifications"
            description="Receber alertas no browser/dispositivo"
            enabled={profile?.push_enabled ?? false}
            onToggle={() => updateProfile({ push_enabled: !profile?.push_enabled }).catch(() => {})}
          />
          <ToggleRow
            label="Notificações por email"
            description="Receber emails para cada evento"
            enabled={profile?.email_enabled ?? false}
            onToggle={() => updateProfile({ email_enabled: !profile?.email_enabled }).catch(() => {})}
          />
        </div>

        <button className="btn-ghost text-sm" onClick={enablePush}>
          🔔 Ativar/atualizar push token
        </button>
      </div>

      {/* Preferências de turno (para AI) */}
      <div className="card space-y-4">
        <h2 className="font-semibold text-slate-300">
          Preferências de turno
          <span className="ml-2 text-slate-500 text-xs font-normal">
            usadas pelo algoritmo AI
          </span>
        </h2>

        <div>
          <label className="label">Período preferido</label>
          <div className="flex flex-wrap gap-2 mt-1">
            {SHIFT_HOURS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setPrefs({ ...prefs, shift_hours: opt.value })}
                className={`px-3 py-1.5 rounded-lg text-sm border transition ${
                  prefs.shift_hours === opt.value
                    ? "bg-indigo-600 border-indigo-500 text-white"
                    : "border-slate-600 text-slate-400 hover:border-slate-400"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="label">
            Peso das preferências —{" "}
            <span className="text-indigo-400">{Math.round(prefs.preference_weight * 100)}%</span>
          </label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={prefs.preference_weight}
            onChange={(e) => setPrefs({ ...prefs, preference_weight: Number(e.target.value) })}
            className="w-full accent-indigo-500 mt-1"
          />
          <div className="flex justify-between text-xs text-slate-600 mt-0.5">
            <span>0% (ignorar)</span>
            <span>100% (prioritário)</span>
          </div>
        </div>

        <div>
          <label className="label">Turnos preferidos (nomes exatos, separados por vírgula)</label>
          <input
            className="input"
            placeholder="Manhã, Tarde"
            value={prefs.preferred_shifts.join(", ")}
            onChange={(e) =>
              setPrefs({
                ...prefs,
                preferred_shifts: e.target.value
                  .split(",")
                  .map((x) => x.trim())
                  .filter(Boolean),
              })
            }
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button className="btn-primary px-6" onClick={save} disabled={saving}>
          {saving ? "A guardar…" : "Guardar definições"}
        </button>
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  enabled,
  onToggle,
}: {
  label: string;
  description: string;
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between py-2">
      <div>
        <div className="text-sm font-medium text-slate-200">{label}</div>
        <div className="text-xs text-slate-500">{description}</div>
      </div>
      <button
        onClick={onToggle}
        className={`w-11 h-6 rounded-full relative transition-colors ${
          enabled ? "bg-indigo-600" : "bg-slate-600"
        }`}
      >
        <div
          className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${
            enabled ? "translate-x-5" : ""
          }`}
        />
      </button>
    </div>
  );
}
