// src/components/ShiftTypesAdmin.tsx
import { useEffect, useState } from "react";
import { supabase, ShiftType } from "../lib/supabase";
import { useAuth } from "../hooks/useAuth";
import { toast } from "react-hot-toast";

const EMPTY: Omit<ShiftType, "id" | "team_id"> = {
  name: "",
  start_time: "08:00",
  end_time: "16:00",
  color: "#6366f1",
  is_night_shift: false,
};

const COLORS = [
  "#6366f1", "#3b82f6", "#22c55e", "#f59e0b",
  "#ef4444", "#ec4899", "#14b8a6", "#8b5cf6",
];

export default function ShiftTypesAdmin() {
  const { profile } = useAuth();
  const [shiftTypes, setShiftTypes] = useState<ShiftType[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<ShiftType> | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { fetchShiftTypes(); }, [profile?.team_id]);

  async function fetchShiftTypes() {
    if (!profile?.team_id) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("shift_types")
      .select("*")
      .eq("team_id", profile.team_id)
      .order("start_time");
    if (error) toast.error(error.message);
    else setShiftTypes((data as ShiftType[]) ?? []);
    setLoading(false);
  }

  async function save() {
    if (!editing || !profile?.team_id) return;
    setSaving(true);
    try {
      const payload = { ...editing, team_id: profile.team_id };
      if (editing.id) {
        const { error } = await supabase.from("shift_types").update(payload).eq("id", editing.id);
        if (error) throw error;
        toast.success("Tipo de turno atualizado");
      } else {
        const { error } = await supabase.from("shift_types").insert(payload);
        if (error) throw error;
        toast.success("Tipo de turno criado");
      }
      setEditing(null);
      fetchShiftTypes();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro");
    } finally {
      setSaving(false);
    }
  }

  async function deleteShiftType(id: number) {
    if (!confirm("Eliminar tipo de turno?")) return;
    const { error } = await supabase.from("shift_types").delete().eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Eliminado"); fetchShiftTypes(); }
  }

  // Calcular duração
  function duration(start: string, end: string): string {
    const [sh, sm] = start.split(":").map(Number);
    const [eh, em] = end.split(":").map(Number);
    let h = eh - sh + (em - sm) / 60;
    if (h <= 0) h += 24;
    return `${h.toFixed(1)}h`;
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Tipos de Turno</h1>
          <p className="text-slate-500 text-sm mt-1">{shiftTypes.length} turnos configurados</p>
        </div>
        <button className="btn-primary" onClick={() => setEditing({ ...EMPTY })}>
          + Novo turno
        </button>
      </div>

      {/* Modal */}
      {editing && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md space-y-4">
            <h2 className="font-semibold text-slate-200">
              {editing.id ? "Editar turno" : "Novo turno"}
            </h2>

            <div>
              <label className="label">Nome *</label>
              <input
                className="input"
                value={editing.name ?? ""}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="Manhã, Tarde, Noite…"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Hora início</label>
                <input
                  className="input"
                  type="time"
                  value={editing.start_time ?? "08:00"}
                  onChange={(e) => setEditing({ ...editing, start_time: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Hora fim</label>
                <input
                  className="input"
                  type="time"
                  value={editing.end_time ?? "16:00"}
                  onChange={(e) => setEditing({ ...editing, end_time: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="label">Cor</label>
              <div className="flex gap-2 flex-wrap mt-1">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setEditing({ ...editing, color: c })}
                    className={`w-7 h-7 rounded-full border-2 transition ${
                      editing.color === c ? "border-white scale-110" : "border-transparent"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <input
                  type="color"
                  className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                  value={editing.color ?? "#6366f1"}
                  onChange={(e) => setEditing({ ...editing, color: e.target.value })}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="night"
                type="checkbox"
                checked={editing.is_night_shift ?? false}
                onChange={(e) => setEditing({ ...editing, is_night_shift: e.target.checked })}
                className="w-4 h-4 accent-indigo-500"
              />
              <label htmlFor="night" className="text-sm text-slate-300">
                Turno noturno
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button className="btn-ghost" onClick={() => setEditing(null)}>Cancelar</button>
              <button className="btn-primary" onClick={save} disabled={saving || !editing.name}>
                {saving ? "A guardar…" : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cards */}
      {loading ? (
        <div className="text-slate-500 animate-pulse">A carregar…</div>
      ) : shiftTypes.length === 0 ? (
        <div className="card text-center text-slate-500 py-10">Nenhum turno configurado.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {shiftTypes.map((st) => (
            <div
              key={st.id}
              className="card border-l-4 flex flex-col gap-2"
              style={{ borderLeftColor: st.color }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: st.color }} />
                  <span className="font-semibold text-slate-200">{st.name}</span>
                </div>
                {st.is_night_shift && <span className="badge-purple">🌙 Noite</span>}
              </div>
              <div className="text-sm text-slate-400">
                {st.start_time} → {st.end_time}
                <span className="ml-2 text-slate-500">({duration(st.start_time, st.end_time)})</span>
              </div>
              <div className="flex gap-2 mt-1">
                <button className="btn-ghost text-xs py-1 px-2" onClick={() => setEditing({ ...st })}>
                  Editar
                </button>
                <button className="btn-danger text-xs py-1 px-2" onClick={() => deleteShiftType(st.id)}>
                  Eliminar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
