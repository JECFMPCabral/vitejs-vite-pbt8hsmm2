// src/components/ShiftSwaps.tsx
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../hooks/useAuth";
import { toast } from "react-hot-toast";

interface SwapRow {
  id: number;
  status: "pending" | "approved" | "rejected";
  reason: string;
  created_at: string;
  requester_id: string;
  schedule_shift_id: number;
  proposed_worker_id: number;
  proposed_shift_id: number;
  // joined
  schedule_shifts?: {
    shift_date: string;
    workers?: { name: string };
    shift_types?: { name: string; color: string };
  };
  proposed_worker?: { name: string };
}

interface MyShift {
  id: number;
  shift_date: string;
  shift_types?: { name: string; color: string };
}

interface OtherWorker {
  id: number;
  name: string;
}

export default function ShiftSwaps() {
  const { user, profile, isAdmin } = useAuth();
  const [swaps, setSwaps] = useState<SwapRow[]>([]);
  const [myShifts, setMyShifts] = useState<MyShift[]>([]);
  const [workers, setWorkers] = useState<OtherWorker[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    schedule_shift_id: "",
    proposed_worker_id: "",
    reason: "",
  });

  useEffect(() => {
    fetchAll();
  }, [user, profile?.team_id]);

  async function fetchAll() {
    if (!user || !profile?.team_id) return;
    setLoading(true);
    await Promise.all([fetchSwaps(), fetchMyShifts(), fetchWorkers()]);
    setLoading(false);
  }

  async function fetchSwaps() {
    const query = isAdmin
      ? supabase
          .from("shift_swaps")
          .select(`
            *, 
            schedule_shifts(shift_date, workers(name), shift_types(name, color)),
            proposed_worker:workers!proposed_worker_id(name)
          `)
          .order("created_at", { ascending: false })
      : supabase
          .from("shift_swaps")
          .select(`
            *, 
            schedule_shifts(shift_date, workers(name), shift_types(name, color)),
            proposed_worker:workers!proposed_worker_id(name)
          `)
          .eq("requester_id", user!.id)
          .order("created_at", { ascending: false });

    const { data, error } = await query;
    if (error) console.error(error.message);
    else setSwaps((data as SwapRow[]) ?? []);
  }

  async function fetchMyShifts() {
    if (!profile?.team_id) return;
    // Obter worker_id pelo email
    const { data: workerData } = await supabase
      .from("workers")
      .select("id")
      .eq("team_id", profile.team_id)
      .eq("email", profile.email)
      .single();
    if (!workerData) return;

    const { data } = await supabase
      .from("schedule_shifts")
      .select("id, shift_date, shift_types(name, color)")
      .eq("worker_id", workerData.id)
      .gte("shift_date", new Date().toISOString().split("T")[0])
      .order("shift_date")
      .limit(30);
    setMyShifts(((data as any[]) ?? []).map((s: any) => ({
      id: s.id,
      shift_date: s.shift_date,
      shift_types: Array.isArray(s.shift_types) ? s.shift_types[0] : s.shift_types,
    })));
  }

  async function fetchWorkers() {
    if (!profile?.team_id) return;
    const { data } = await supabase
      .from("workers")
      .select("id, name")
      .eq("team_id", profile.team_id)
      .order("name");
    setWorkers((data as OtherWorker[]) ?? []);
  }

  async function submitSwap() {
    if (!user || !form.schedule_shift_id) return;
    setSubmitting(true);
    try {
      const { error } = await supabase.from("shift_swaps").insert({
        schedule_shift_id: Number(form.schedule_shift_id),
        requester_id: user.id,
        proposed_worker_id: form.proposed_worker_id ? Number(form.proposed_worker_id) : null,
        status: "pending",
        reason: form.reason || null,
      });
      if (error) throw error;
      toast.success("Pedido de troca submetido");
      setShowForm(false);
      setForm({ schedule_shift_id: "", proposed_worker_id: "", reason: "" });
      fetchSwaps();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro");
    } finally {
      setSubmitting(false);
    }
  }

  async function approveReject(id: number, status: "approved" | "rejected") {
    const { data: swap } = await supabase
      .from("shift_swaps")
      .select("*")
      .eq("id", id)
      .single();

    const { error } = await supabase
      .from("shift_swaps")
      .update({ status })
      .eq("id", id);

    if (error) { toast.error(error.message); return; }

    // Se aprovado, trocar worker no schedule_shift
    if (status === "approved" && swap?.proposed_worker_id) {
      await supabase
        .from("schedule_shifts")
        .update({ worker_id: swap.proposed_worker_id })
        .eq("id", swap.schedule_shift_id);
    }

    // Notificar
    const notifType = status === "approved" ? "swap_approved" : "swap_rejected";
    const notifMsg = status === "approved" ? "aprovada ✅" : "rejeitada ❌";
    await supabase.functions.invoke("send-notification", {
      body: {
        team_id: profile?.team_id,
        title: `Troca de turno ${notifMsg}`,
        body: `O teu pedido de troca foi ${notifMsg}.`,
        type: notifType,
        user_ids: swap ? [swap.requester_id] : [],
        sent_by: user?.id,
      },
    });

    toast.success(`Troca ${status === "approved" ? "aprovada" : "rejeitada"}`);
    fetchSwaps();
  }

  const statusBadge: Record<string, string> = {
    pending: "badge-yellow",
    approved: "badge-green",
    rejected: "badge-red",
  };

  const statusLabel: Record<string, string> = {
    pending: "Pendente",
    approved: "Aprovada",
    rejected: "Rejeitada",
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Trocas de Turno</h1>
          <p className="text-slate-500 text-sm mt-1">
            {isAdmin ? "Gestão de todos os pedidos" : "Os seus pedidos de troca"}
          </p>
        </div>
        {!isAdmin && (
          <button className="btn-primary" onClick={() => setShowForm(true)}>
            + Pedir troca
          </button>
        )}
      </div>

      {/* Form de pedido */}
      {showForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md space-y-4">
            <h2 className="font-semibold text-slate-200">Novo pedido de troca</h2>

            <div>
              <label className="label">Meu turno a trocar *</label>
              <select
                className="input"
                value={form.schedule_shift_id}
                onChange={(e) => setForm({ ...form, schedule_shift_id: e.target.value })}
              >
                <option value="">Selecionar turno…</option>
                {myShifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shift_date} — {s.shift_types?.name ?? "Turno"}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Worker proposto (opcional)</label>
              <select
                className="input"
                value={form.proposed_worker_id}
                onChange={(e) => setForm({ ...form, proposed_worker_id: e.target.value })}
              >
                <option value="">Sem preferência</option>
                {workers.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Motivo</label>
              <textarea
                className="input resize-none"
                rows={2}
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder="Médico, compromisso pessoal…"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setShowForm(false)}>Cancelar</button>
              <button
                className="btn-primary"
                onClick={submitSwap}
                disabled={submitting || !form.schedule_shift_id}
              >
                {submitting ? "A enviar…" : "Submeter pedido"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lista de swaps */}
      {loading ? (
        <div className="text-slate-500 animate-pulse">A carregar…</div>
      ) : swaps.length === 0 ? (
        <div className="card text-center text-slate-500 py-10">
          Nenhum pedido de troca.
        </div>
      ) : (
        <div className="space-y-3">
          {swaps.map((s) => (
            <div
              key={s.id}
              className="card flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: s.schedule_shifts?.shift_types?.color ?? "#6366f1" }}
                  />
                  <span className="font-medium text-slate-200">
                    {s.schedule_shifts?.workers?.name ?? "Worker desconhecido"}
                  </span>
                  <span className="text-slate-500 text-sm">
                    — {s.schedule_shifts?.shift_date} ({s.schedule_shifts?.shift_types?.name})
                  </span>
                  <span className={statusBadge[s.status]}>{statusLabel[s.status]}</span>
                </div>
                {s.proposed_worker && (
                  <div className="text-xs text-slate-500 mt-1">
                    Proposto: {(s.proposed_worker as any).name}
                  </div>
                )}
                {s.reason && (
                  <div className="text-xs text-slate-500 mt-0.5">Motivo: {s.reason}</div>
                )}
                <div className="text-xs text-slate-600 mt-1">
                  {new Date(s.created_at).toLocaleString("pt-PT")}
                </div>
              </div>

              {isAdmin && s.status === "pending" && (
                <div className="flex gap-2 shrink-0">
                  <button
                    className="btn-primary text-xs py-1.5 px-3"
                    onClick={() => approveReject(s.id, "approved")}
                  >
                    Aprovar
                  </button>
                  <button
                    className="btn-danger text-xs py-1.5 px-3"
                    onClick={() => approveReject(s.id, "rejected")}
                  >
                    Rejeitar
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
