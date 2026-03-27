// src/components/AnalyticsDashboard.tsx
import { useEffect, useState } from "react";
import { supabase, GenerationLog } from "../lib/supabase";
import { useAuth } from "../hooks/useAuth";

export default function AnalyticsDashboard() {
  const { profile } = useAuth();
  const [logs, setLogs] = useState<GenerationLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.team_id) return;
    supabase
      .from("schedule_generation_logs")
      .select("*")
      .eq("team_id", profile.team_id)
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => {
        setLogs((data as GenerationLog[]) ?? []);
        setLoading(false);
      });
  }, [profile?.team_id]);

  if (loading) {
    return <div className="p-8 text-slate-500 animate-pulse">A carregar analytics…</div>;
  }

  const avgBalance =
    logs.length > 0
      ? (logs.reduce((s, l) => s + l.balance_score, 0) / logs.length).toFixed(1)
      : "—";
  const totalViolations = logs.reduce((s, l) => s + l.rule_violations, 0);
  const bestFitness = logs.reduce(
    (b, l) => (l.fitness_score > b ? l.fitness_score : b),
    0
  );

  const algoCounts: Record<string, number> = {};
  for (const l of logs) {
    algoCounts[l.algorithm] = (algoCounts[l.algorithm] ?? 0) + 1;
  }

  const algoColors: Record<string, string> = {
    balanced: "#3b82f6",
    preferences: "#22c55e",
    availability: "#f59e0b",
    genetic: "#8b5cf6",
  };

  // Bar helper
  function Bar({
    value,
    max,
    color,
    label,
  }: {
    value: number;
    max: number;
    color: string;
    label: string;
  }) {
    const pct = max > 0 ? (value / max) * 100 : 0;
    return (
      <div className="flex items-center gap-2">
        <div className="w-20 text-xs text-slate-400 text-right shrink-0">{label}</div>
        <div className="flex-1 bg-slate-700 rounded-full h-3 relative overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${pct}%`, backgroundColor: color }}
          />
        </div>
        <div className="w-10 text-xs text-slate-400 shrink-0">{value.toFixed(1)}</div>
      </div>
    );
  }

  // Max values for bars
  const maxBalance = Math.max(...logs.map((l) => l.balance_score), 1);
  const maxFitness = Math.max(...logs.map((l) => l.fitness_score), 1);
  const maxViolations = Math.max(...logs.map((l) => l.rule_violations), 1);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Analytics de Escalas</h1>
        <p className="text-slate-500 text-sm mt-1">{logs.length} gerações registadas</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Gerações totais", value: logs.length, icon: "🔄", color: "indigo" },
          { label: "Balance score médio", value: avgBalance, icon: "⚖️", color: "green" },
          { label: "Total violações", value: totalViolations, icon: "⚠️", color: "yellow" },
          { label: "Melhor fitness", value: bestFitness.toFixed(1), icon: "🏆", color: "purple" },
        ].map((kpi) => (
          <div key={kpi.label} className={`card border border-slate-700`}>
            <div className="text-2xl mb-1">{kpi.icon}</div>
            <div className="text-xl font-bold text-slate-100">{kpi.value}</div>
            <div className="text-xs text-slate-500">{kpi.label}</div>
          </div>
        ))}
      </div>

      {/* Distribuição por algoritmo */}
      <div className="card">
        <h2 className="font-semibold text-slate-300 mb-4">Distribuição por algoritmo</h2>
        <div className="space-y-2">
          {Object.entries(algoCounts).map(([algo, count]) => (
            <Bar
              key={algo}
              label={algo}
              value={count}
              max={logs.length}
              color={algoColors[algo] ?? "#6366f1"}
            />
          ))}
        </div>
      </div>

      {/* Balance score ao longo do tempo */}
      {logs.length > 1 && (
        <div className="card">
          <h2 className="font-semibold text-slate-300 mb-4">Balance score por geração</h2>
          <div className="space-y-1.5">
            {[...logs].reverse().slice(0, 20).map((l) => (
              <Bar
                key={l.id}
                label={l.algorithm.slice(0, 8)}
                value={l.balance_score}
                max={maxBalance}
                color={algoColors[l.algorithm] ?? "#6366f1"}
              />
            ))}
          </div>
        </div>
      )}

      {/* Tabela detalhada */}
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400 text-xs uppercase">
              <th className="text-left px-4 py-3">Data</th>
              <th className="text-left px-4 py-3">Algoritmo</th>
              <th className="text-left px-4 py-3">Turnos</th>
              <th className="text-left px-4 py-3">Cobertura</th>
              <th className="text-left px-4 py-3">Balance</th>
              <th className="text-left px-4 py-3">Violações</th>
              <th className="text-left px-4 py-3">Fitness</th>
              <th className="text-left px-4 py-3">Estado</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr
                key={l.id}
                className="border-b border-slate-700/50 hover:bg-slate-700/20 transition"
              >
                <td className="px-4 py-3 text-slate-400 text-xs whitespace-nowrap">
                  {new Date(l.created_at).toLocaleString("pt-PT")}
                </td>
                <td className="px-4 py-3">
                  <span
                    className="badge font-mono text-xs"
                    style={{
                      backgroundColor: (algoColors[l.algorithm] ?? "#6366f1") + "33",
                      color: algoColors[l.algorithm] ?? "#6366f1",
                      border: `1px solid ${(algoColors[l.algorithm] ?? "#6366f1")}66`,
                    }}
                  >
                    {l.algorithm}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-300">{l.total_shifts}</td>
                <td className="px-4 py-3 text-slate-300">
                  {(l.coverage_rate * 100).toFixed(1)}%
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <div className="w-16 bg-slate-700 rounded-full h-1.5">
                      <div
                        className="h-full rounded-full bg-green-500"
                        style={{ width: `${Math.min((l.balance_score / 100) * 100, 100)}%` }}
                      />
                    </div>
                    <span className="text-xs text-slate-400">{l.balance_score.toFixed(1)}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={l.rule_violations === 0 ? "badge-green" : "badge-red"}
                  >
                    {l.rule_violations}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-300">{l.fitness_score.toFixed(1)}</td>
                <td className="px-4 py-3">
                  <span className={l.is_published ? "badge-green" : "badge-yellow"}>
                    {l.is_published ? "publicada" : "draft"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {logs.length === 0 && (
          <div className="text-center py-10 text-slate-500">
            Nenhuma geração registada ainda.
          </div>
        )}
      </div>
    </div>
  );
}
