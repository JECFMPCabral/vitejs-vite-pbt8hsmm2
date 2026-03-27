// src/components/TeamSettings.tsx
import { useEffect, useState } from "react";
import { supabase, Team, CustomConstraint } from "../lib/supabase";
import { useAuth } from "../hooks/useAuth";
import { toast } from "react-hot-toast";

export default function TeamSettings() {
  const { profile } = useAuth();
  const [team, setTeam] = useState<Team | null>(null);
  const [saving, setSaving] = useState(false);
  const [newConstraint, setNewConstraint] = useState<Partial<CustomConstraint>>({
    type: "min_certification",
    value: "",
    hard: true,
    label: "",
  });

  useEffect(() => {
    if (!profile?.team_id) return;
    supabase
      .from("teams")
      .select("*")
      .eq("id", profile.team_id)
      .single()
      .then(({ data, error }) => {
        if (error) toast.error(error.message);
        else setTeam(data as Team);
      });
  }, [profile?.team_id]);

  async function saveTeam() {
    if (!team) return;
    setSaving(true);
    const { error } = await supabase
      .from("teams")
      .update({
        name: team.name,
        description: team.description,
        descanso_min_horas: team.descanso_min_horas,
        max_horas_semana: team.max_horas_semana,
        max_noites_seguidas: team.max_noites_seguidas,
        approval_required: team.approval_required,
        custom_constraints: team.custom_constraints,
      })
      .eq("id", team.id);

    setSaving(false);
    if (error) toast.error(error.message);
    else toast.success("Equipa atualizada");
  }

  function addConstraint() {
    if (!team || !newConstraint.value) return;
    const c: CustomConstraint = {
      type: newConstraint.type as CustomConstraint["type"],
      value: newConstraint.type === "min_seniority"
        ? Number(newConstraint.value)
        : String(newConstraint.value),
      hard: newConstraint.hard ?? true,
      label: newConstraint.label || undefined,
    };
    setTeam({ ...team, custom_constraints: [...(team.custom_constraints ?? []), c] });
    setNewConstraint({ type: "min_certification", value: "", hard: true, label: "" });
  }

  function removeConstraint(idx: number) {
    if (!team) return;
    setTeam({
      ...team,
      custom_constraints: team.custom_constraints.filter((_, i) => i !== idx),
    });
  }

  if (!team) return <div className="p-8 text-slate-500 animate-pulse">A carregar…</div>;

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-slate-100">Configurações da Equipa</h1>

      {/* Info básica */}
      <div className="card space-y-4">
        <h2 className="font-semibold text-slate-300">Informação geral</h2>
        <div>
          <label className="label">Nome da equipa</label>
          <input
            className="input"
            value={team.name}
            onChange={(e) => setTeam({ ...team, name: e.target.value })}
          />
        </div>
        <div>
          <label className="label">Descrição</label>
          <textarea
            className="input resize-none"
            rows={2}
            value={team.description ?? ""}
            onChange={(e) => setTeam({ ...team, description: e.target.value })}
          />
        </div>
        <div className="flex items-center gap-2">
          <input
            id="approval"
            type="checkbox"
            checked={team.approval_required}
            onChange={(e) => setTeam({ ...team, approval_required: e.target.checked })}
            className="w-4 h-4 accent-indigo-500"
          />
          <label htmlFor="approval" className="text-sm text-slate-300">
            Trocas de turno requerem aprovação
          </label>
        </div>
      </div>

      {/* Regras de trabalho */}
      <div className="card space-y-4">
        <h2 className="font-semibold text-slate-300">Regras de trabalho</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="label">Descanso mínimo (h)</label>
            <input
              className="input"
              type="number"
              min={0}
              value={team.descanso_min_horas}
              onChange={(e) => setTeam({ ...team, descanso_min_horas: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="label">Max horas/semana</label>
            <input
              className="input"
              type="number"
              min={0}
              value={team.max_horas_semana}
              onChange={(e) => setTeam({ ...team, max_horas_semana: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="label">Max noites seguidas</label>
            <input
              className="input"
              type="number"
              min={0}
              value={team.max_noites_seguidas}
              onChange={(e) => setTeam({ ...team, max_noites_seguidas: Number(e.target.value) })}
            />
          </div>
        </div>
      </div>

      {/* Custom Constraints */}
      <div className="card space-y-4">
        <h2 className="font-semibold text-slate-300">
          Constraints personalizados
          <span className="ml-2 text-slate-500 text-xs font-normal">
            (usados pelo algoritmo genético)
          </span>
        </h2>

        {/* Lista */}
        {(team.custom_constraints ?? []).length === 0 ? (
          <p className="text-slate-500 text-sm">Nenhum constraint configurado.</p>
        ) : (
          <div className="space-y-2">
            {team.custom_constraints.map((c, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-3 bg-slate-700/30 rounded-lg border border-slate-700"
              >
                <div>
                  <span className={c.hard ? "badge-red" : "badge-yellow"}>
                    {c.hard ? "HARD" : "SOFT"}
                  </span>
                  <span className="ml-2 text-sm text-slate-300">
                    {c.type === "min_certification" && `Certificação obrigatória: ${c.value}`}
                    {c.type === "min_skill" && `Skill obrigatória: ${c.value}`}
                    {c.type === "min_seniority" && `Antiguidade mínima por turno: ${c.value}`}
                    {c.label && ` — ${c.label}`}
                  </span>
                </div>
                <button
                  className="btn-danger text-xs py-1 px-2"
                  onClick={() => removeConstraint(i)}
                >
                  Remover
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Adicionar novo */}
        <div className="border border-slate-700 rounded-lg p-4 space-y-3 bg-slate-800/30">
          <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wide">
            Adicionar constraint
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Tipo</label>
              <select
                className="input"
                value={newConstraint.type}
                onChange={(e) =>
                  setNewConstraint({ ...newConstraint, type: e.target.value as CustomConstraint["type"] })
                }
              >
                <option value="min_certification">Certificação mínima</option>
                <option value="min_skill">Skill mínima</option>
                <option value="min_seniority">Antiguidade mínima</option>
              </select>
            </div>
            <div>
              <label className="label">Valor</label>
              <input
                className="input"
                placeholder={
                  newConstraint.type === "min_seniority" ? "ex: 3" : "ex: ACLS"
                }
                value={String(newConstraint.value ?? "")}
                onChange={(e) => setNewConstraint({ ...newConstraint, value: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Etiqueta (opcional)</label>
              <input
                className="input"
                placeholder="Descrição legível"
                value={newConstraint.label ?? ""}
                onChange={(e) => setNewConstraint({ ...newConstraint, label: e.target.value })}
              />
            </div>
            <div className="flex items-end pb-1">
              <div className="flex items-center gap-2">
                <input
                  id="hard"
                  type="checkbox"
                  checked={newConstraint.hard ?? true}
                  onChange={(e) => setNewConstraint({ ...newConstraint, hard: e.target.checked })}
                  className="w-4 h-4 accent-indigo-500"
                />
                <label htmlFor="hard" className="text-sm text-slate-300">
                  Hard constraint (nunca violar)
                </label>
              </div>
            </div>
          </div>
          <button
            className="btn-primary"
            onClick={addConstraint}
            disabled={!newConstraint.value}
          >
            + Adicionar
          </button>
        </div>
      </div>

      <div className="flex justify-end">
        <button className="btn-primary px-6" onClick={saveTeam} disabled={saving}>
          {saving ? "A guardar…" : "Guardar configurações"}
        </button>
      </div>
    </div>
  );
}
