// src/components/ScheduleGenerator.tsx
import { useEffect, useState } from "react";
import { supabase, Schedule } from "../lib/supabase";
import { useAuth } from "../hooks/useAuth";
import { toast } from "react-hot-toast";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import Papa from "papaparse";

type Algorithm = "balanced" | "preferences" | "availability" | "genetic";

interface GenerationResult {
  message: string;
  algorithm: string;
  total_shifts: number;
  coverage_rate: number;
  balance_score: number;
  rule_violations: number;
  fitness_score: number;
}

export default function ScheduleGenerator() {
  const { profile } = useAuth();
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [lastResult, setLastResult] = useState<GenerationResult | null>(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    start_date: "",
    end_date: "",
    algorithm: "balanced" as Algorithm,
  });

  const [editingStatus, setEditingStatus] = useState<{ id: number; status: string } | null>(null);

  useEffect(() => { fetchSchedules(); }, [profile?.team_id]);

  async function fetchSchedules() {
    if (!profile?.team_id) return;
    setLoading(true);
    const { data } = await supabase
      .from("schedules")
      .select("*")
      .eq("team_id", profile.team_id)
      .order("created_at", { ascending: false });
    setSchedules((data as Schedule[]) ?? []);
    setLoading(false);
  }

  async function createAndGenerate() {
    if (!profile?.team_id || !form.title || !form.start_date || !form.end_date) {
      toast.error("Preenche todos os campos obrigatórios");
      return;
    }
    setGenerating(true);
    try {
      // 1. Criar schedule
      const { data: sched, error: schedError } = await supabase
        .from("schedules")
        .insert({
          team_id: profile.team_id,
          title: form.title,
          description: form.description,
          start_date: form.start_date,
          end_date: form.end_date,
          status: "draft",
          created_by: profile.user_id,
        })
        .select()
        .single();

      if (schedError) throw schedError;

      // 2. Chamar Edge Function
      const { data: fnData, error: fnError } = await supabase.functions.invoke(
        "generate-schedule-ai",
        {
          body: {
            schedule_id: sched.id,
            team_id: profile.team_id,
            algorithm: form.algorithm,
            start_date: form.start_date,
            end_date: form.end_date,
          },
        }
      );

      if (fnError) throw new Error(fnError.message);

      setLastResult(fnData as GenerationResult);
      toast.success(`Escala gerada: ${fnData.total_shifts} turnos`);
      setForm({ title: "", description: "", start_date: "", end_date: "", algorithm: "balanced" });
      fetchSchedules();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro na geração");
    } finally {
      setGenerating(false);
    }
  }

  async function updateStatus(id: number, status: string) {
    const { error } = await supabase.from("schedules").update({ status }).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success(`Escala marcada como ${status}`);
      if (status === "published") {
        // Notificar workers
        await supabase.functions.invoke("send-notification", {
          body: {
            team_id: profile?.team_id,
            title: "Nova escala publicada",
            body: `A escala foi publicada. Verifica os teus turnos.`,
            type: "shift_assigned",
            sent_by: profile?.user_id,
          },
        });
      }
      fetchSchedules();
    }
    setEditingStatus(null);
  }

  async function deleteSchedule(id: number) {
    if (!confirm("Eliminar escala?")) return;
    await supabase.from("schedules").delete().eq("id", id);
    fetchSchedules();
  }

  async function exportCSV(schedule: Schedule) {
    const { data } = await supabase
      .from("schedule_shifts")
      .select("*, workers(name), shift_types(name, start_time, end_time)")
      .eq("schedule_id", schedule.id)
      .order("shift_date");

    const rows = (data ?? []).map((s: any) => ({
      Data: s.shift_date,
      Worker: s.workers?.name,
      Turno: s.shift_types?.name,
      Início: s.shift_types?.start_time,
      Fim: s.shift_types?.end_time,
      Notas: s.notes ?? "",
    }));

    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${schedule.title.replace(/\s/g, "_")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function exportPDF(schedule: Schedule) {
    const { data } = await supabase
      .from("schedule_shifts")
      .select("*, workers(name), shift_types(name, start_time, end_time)")
      .eq("schedule_id", schedule.id)
      .order("shift_date");

    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(schedule.title, 14, 18);
    doc.setFontSize(10);
    doc.text(`${schedule.start_date} → ${schedule.end_date}`, 14, 26);

    autoTable(doc, {
      startY: 32,
      head: [["Data", "Worker", "Turno", "Início", "Fim"]],
      body: (data ?? []).map((s: any) => [
        s.shift_date,
        s.workers?.name ?? "",
        s.shift_types?.name ?? "",
        s.shift_types?.start_time ?? "",
        s.shift_types?.end_time ?? "",
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [99, 102, 241] },
    });

    doc.save(`${schedule.title.replace(/\s/g, "_")}.pdf`);
  }

  const algorithmInfo: Record<Algorithm, { label: string; desc: string; color: string }> = {
    balanced: { label: "Balanced", desc: "Distribuição equitativa de horas", color: "blue" },
    preferences: { label: "Preferences", desc: "Respeita preferências dos workers", color: "green" },
    availability: { label: "Availability", desc: "Strict disponibilidade + limites semanais", color: "yellow" },
    genetic: { label: "Genetic AI ✨", desc: "Algoritmo evolutivo com constraints", color: "purple" },
  };

  const statusBadge: Record<string, string> = {
    draft: "badge-yellow",
    published: "badge-green",
    archived: "badge-blue",
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-slate-100">Geração de Escalas AI</h1>

      {/* Form de criação */}
      <div className="card space-y-4">
        <h2 className="font-semibold text-slate-300">Nova escala</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Título *</label>
            <input
              className="input"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Escala Março 2026"
            />
          </div>
          <div>
            <label className="label">Descrição</label>
            <input
              className="input"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Data início *</label>
            <input
              className="input"
              type="date"
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Data fim *</label>
            <input
              className="input"
              type="date"
              value={form.end_date}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })}
            />
          </div>
        </div>

        {/* Algoritmo */}
        <div>
          <label className="label">Algoritmo</label>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-1">
            {(Object.entries(algorithmInfo) as [Algorithm, typeof algorithmInfo[Algorithm]][]).map(
              ([key, info]) => (
                <button
                  key={key}
                  onClick={() => setForm({ ...form, algorithm: key })}
                  className={`p-3 rounded-lg border text-left transition ${
                    form.algorithm === key
                      ? "border-indigo-500 bg-indigo-900/20"
                      : "border-slate-700 hover:border-slate-500"
                  }`}
                >
                  <div className="font-medium text-sm text-slate-200">{info.label}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{info.desc}</div>
                </button>
              )
            )}
          </div>
        </div>

        <button
          className="btn-primary"
          onClick={createAndGenerate}
          disabled={generating || !form.title || !form.start_date || !form.end_date}
        >
          {generating ? (
            <>
              <span className="animate-spin">⏳</span> A gerar escala…
            </>
          ) : (
            "🤖 Gerar Escala"
          )}
        </button>
      </div>

      {/* Resultado da última geração */}
      {lastResult && (
        <div className="card border border-indigo-700/50 bg-indigo-900/10 space-y-3">
          <h2 className="font-semibold text-indigo-300">
            ✅ Resultado — algoritmo {lastResult.algorithm}
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              { label: "Turnos gerados", value: lastResult.total_shifts },
              { label: "Cobertura", value: `${(lastResult.coverage_rate * 100).toFixed(1)}%` },
              { label: "Balance score", value: lastResult.balance_score.toFixed(1) },
              { label: "Violações", value: lastResult.rule_violations },
              { label: "Fitness", value: lastResult.fitness_score.toFixed(1) },
            ].map((m) => (
              <div key={m.label} className="bg-slate-800/50 rounded-lg p-3 text-center">
                <div className="text-lg font-bold text-slate-100">{m.value}</div>
                <div className="text-xs text-slate-500">{m.label}</div>
              </div>
            ))}
          </div>
          <p className="text-sm text-slate-400">{lastResult.message}</p>
        </div>
      )}

      {/* Lista de schedules */}
      <div className="card">
        <h2 className="font-semibold text-slate-300 mb-4">Escalas existentes</h2>
        {loading ? (
          <div className="text-slate-500 animate-pulse">A carregar…</div>
        ) : schedules.length === 0 ? (
          <div className="text-center text-slate-500 py-6">Nenhuma escala criada.</div>
        ) : (
          <div className="space-y-3">
            {schedules.map((s) => (
              <div
                key={s.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-700/30 rounded-lg border border-slate-700"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-slate-200">{s.title}</span>
                    <span className={statusBadge[s.status] ?? "badge-blue"}>{s.status}</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {s.start_date} → {s.end_date}
                    {s.description && ` • ${s.description}`}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  {s.status === "draft" && (
                    <button
                      className="btn-primary text-xs py-1.5 px-3"
                      onClick={() => updateStatus(s.id, "published")}
                    >
                      Publicar
                    </button>
                  )}
                  {s.status === "published" && (
                    <button
                      className="btn-ghost text-xs py-1.5 px-3"
                      onClick={() => updateStatus(s.id, "archived")}
                    >
                      Arquivar
                    </button>
                  )}
                  <button className="btn-ghost text-xs py-1.5 px-3" onClick={() => exportCSV(s)}>
                    CSV
                  </button>
                  <button className="btn-ghost text-xs py-1.5 px-3" onClick={() => exportPDF(s)}>
                    PDF
                  </button>
                  <button className="btn-danger text-xs py-1.5 px-3" onClick={() => deleteSchedule(s.id)}>
                    Eliminar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
