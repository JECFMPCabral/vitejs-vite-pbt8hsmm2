// src/components/WorkersAdmin.tsx
import { useEffect, useState } from "react";
import { supabase, Worker } from "../lib/supabase";
import { useAuth } from "../hooks/useAuth";
import { toast } from "react-hot-toast";

const EMPTY: Omit<Worker, "id" | "team_id"> = {
  name: "",
  email: "",
  phone: "",
  contract_hours: 40,
  seniority: 0,
  certifications: [],
  skills: [],
};

export default function WorkersAdmin() {
  const { profile } = useAuth();
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Worker> | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchWorkers();
  }, [profile?.team_id]);

  async function fetchWorkers() {
    if (!profile?.team_id) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("workers")
      .select("*")
      .eq("team_id", profile.team_id)
      .order("name");
    if (error) toast.error(error.message);
    else setWorkers((data as Worker[]) ?? []);
    setLoading(false);
  }

  async function save() {
    if (!editing || !profile?.team_id) return;
    setSaving(true);
    try {
      const payload = { ...editing, team_id: profile.team_id };
      if (editing.id) {
        const { error } = await supabase
          .from("workers")
          .update(payload)
          .eq("id", editing.id);
        if (error) throw error;
        toast.success("Worker atualizado");
      } else {
        const { error } = await supabase.from("workers").insert(payload);
        if (error) throw error;
        toast.success("Worker criado");
      }
      setEditing(null);
      fetchWorkers();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro");
    } finally {
      setSaving(false);
    }
  }

  async function deleteWorker(id: number) {
    if (!confirm("Eliminar worker?")) return;
    const { error } = await supabase.from("workers").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Worker eliminado");
      fetchWorkers();
    }
  }

  // Helpers para arrays de tags
  const arrToStr = (arr: string[]) => arr.join(", ");
  const strToArr = (s: string) =>
    s
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Workers</h1>
          <p className="text-slate-500 text-sm mt-1">{workers.length} colaboradores</p>
        </div>
        <button
          className="btn-primary"
          onClick={() => setEditing({ ...EMPTY })}
        >
          + Novo worker
        </button>
      </div>

      {/* Modal de edição */}
      {editing && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-lg space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="font-semibold text-slate-200">
              {editing.id ? "Editar worker" : "Novo worker"}
            </h2>

            <FormField label="Nome *">
              <input
                className="input"
                value={editing.name ?? ""}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              />
            </FormField>
            <FormField label="Email">
              <input
                className="input"
                type="email"
                value={editing.email ?? ""}
                onChange={(e) => setEditing({ ...editing, email: e.target.value })}
              />
            </FormField>
            <FormField label="Telefone">
              <input
                className="input"
                value={editing.phone ?? ""}
                onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
              />
            </FormField>

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Horas contrato">
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={editing.contract_hours ?? 40}
                  onChange={(e) =>
                    setEditing({ ...editing, contract_hours: Number(e.target.value) })
                  }
                />
              </FormField>
              <FormField label="Antiguidade">
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={editing.seniority ?? 0}
                  onChange={(e) =>
                    setEditing({ ...editing, seniority: Number(e.target.value) })
                  }
                />
              </FormField>
            </div>

            <FormField label="Certificações (separadas por vírgula)">
              <input
                className="input"
                placeholder="ACLS, ICU, ATLS"
                value={arrToStr(editing.certifications ?? [])}
                onChange={(e) =>
                  setEditing({ ...editing, certifications: strToArr(e.target.value) })
                }
              />
            </FormField>
            <FormField label="Skills (separadas por vírgula)">
              <input
                className="input"
                placeholder="UHD, ER, pediatria"
                value={arrToStr(editing.skills ?? [])}
                onChange={(e) =>
                  setEditing({ ...editing, skills: strToArr(e.target.value) })
                }
              />
            </FormField>

            <div className="flex justify-end gap-2 pt-2">
              <button className="btn-ghost" onClick={() => setEditing(null)}>
                Cancelar
              </button>
              <button className="btn-primary" onClick={save} disabled={saving || !editing.name}>
                {saving ? "A guardar…" : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tabela */}
      {loading ? (
        <div className="text-slate-500 animate-pulse">A carregar…</div>
      ) : workers.length === 0 ? (
        <div className="card text-center text-slate-500 py-10">
          Nenhum worker. Cria o primeiro!
        </div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700 text-slate-400 text-xs uppercase">
                <th className="text-left px-4 py-3">Nome</th>
                <th className="text-left px-4 py-3">Email</th>
                <th className="text-left px-4 py-3">Contrato (h)</th>
                <th className="text-left px-4 py-3">Antig.</th>
                <th className="text-left px-4 py-3">Certif.</th>
                <th className="text-left px-4 py-3">Skills</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {workers.map((w) => (
                <tr
                  key={w.id}
                  className="border-b border-slate-700/50 hover:bg-slate-700/20 transition"
                >
                  <td className="px-4 py-3 font-medium text-slate-200">{w.name}</td>
                  <td className="px-4 py-3 text-slate-400">{w.email || "—"}</td>
                  <td className="px-4 py-3 text-slate-400">{w.contract_hours}h</td>
                  <td className="px-4 py-3 text-slate-400">{w.seniority}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {w.certifications?.map((c) => (
                        <span key={c} className="badge-blue text-xs">{c}</span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {w.skills?.map((s) => (
                        <span key={s} className="badge-purple text-xs">{s}</span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1 justify-end">
                      <button
                        className="btn-ghost text-xs py-1 px-2"
                        onClick={() => setEditing({ ...w })}
                      >
                        Editar
                      </button>
                      <button
                        className="btn-danger text-xs py-1 px-2"
                        onClick={() => deleteWorker(w.id)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function FormField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}
