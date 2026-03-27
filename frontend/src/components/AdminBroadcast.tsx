// src/components/AdminBroadcast.tsx
import { useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../hooks/useAuth";
import { toast } from "react-hot-toast";

interface BroadcastResult {
  message: string;
  sent: number;
  total: number;
}

export default function AdminBroadcast() {
  const { profile } = useAuth();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [lastResult, setLastResult] = useState<BroadcastResult | null>(null);
  const [history, setHistory] = useState<
    { title: string; body: string; result: BroadcastResult; at: Date }[]
  >([]);

  async function sendBroadcast() {
    if (!title.trim() || !body.trim()) {
      toast.error("Preenche título e mensagem");
      return;
    }
    if (!profile?.team_id) {
      toast.error("Sem equipa associada");
      return;
    }

    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-notification", {
        body: {
          team_id: profile.team_id,
          title: title.trim(),
          body: body.trim(),
          type: "broadcast",
          sent_by: profile.user_id,
        },
      });

      if (error) throw new Error(error.message);

      const result = data as BroadcastResult;
      setLastResult(result);
      setHistory((prev) => [{ title, body, result, at: new Date() }, ...prev.slice(0, 9)]);
      toast.success(`Enviado para ${result.sent} utilizadores`);
      setTitle("");
      setBody("");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar");
    } finally {
      setSending(false);
    }
  }

  const charLimit = 300;

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Admin Broadcast</h1>
        <p className="text-slate-500 text-sm mt-1">
          Envia push + email para todos os workers da equipa
        </p>
      </div>

      {/* Form */}
      <div className="card space-y-4">
        <div>
          <label className="label">Título *</label>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Aviso importante — reunião extra"
            maxLength={100}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="label">Mensagem *</label>
            <span
              className={`text-xs ${body.length > charLimit * 0.9 ? "text-yellow-400" : "text-slate-500"}`}
            >
              {body.length}/{charLimit}
            </span>
          </div>
          <textarea
            className="input resize-none"
            rows={5}
            value={body}
            onChange={(e) => setBody(e.target.value.slice(0, charLimit))}
            placeholder="Escreve a mensagem aqui…"
          />
        </div>

        {/* Preview */}
        {(title || body) && (
          <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-4">
            <div className="text-xs text-slate-500 mb-2 uppercase tracking-wide">Preview</div>
            <div className="flex items-start gap-3">
              <div className="text-2xl">📢</div>
              <div>
                <div className="font-medium text-slate-200">{title || "Título…"}</div>
                <div className="text-sm text-slate-400 mt-0.5">{body || "Mensagem…"}</div>
              </div>
            </div>
          </div>
        )}

        <button
          className="btn-primary"
          onClick={sendBroadcast}
          disabled={sending || !title.trim() || !body.trim()}
        >
          {sending ? (
            <>
              <span className="animate-pulse">📡</span> A enviar…
            </>
          ) : (
            "📢 Enviar Broadcast"
          )}
        </button>
      </div>

      {/* Resultado */}
      {lastResult && (
        <div className="card border border-green-700/50 bg-green-900/10">
          <div className="flex items-center gap-2 text-green-400 font-medium">
            <span>✅</span>
            {lastResult.message}
          </div>
          <div className="text-sm text-slate-400 mt-1">
            {lastResult.sent} de {lastResult.total} utilizadores notificados (push + email)
          </div>
        </div>
      )}

      {/* Histórico */}
      {history.length > 0 && (
        <div className="card space-y-3">
          <h2 className="text-sm font-semibold text-slate-300">Histórico recente</h2>
          <div className="space-y-2">
            {history.map((h, i) => (
              <div
                key={i}
                className="flex items-start justify-between gap-3 p-3 bg-slate-700/20 rounded-lg border border-slate-700/50"
              >
                <div>
                  <div className="text-sm font-medium text-slate-300">{h.title}</div>
                  <div className="text-xs text-slate-500 mt-0.5 line-clamp-1">{h.body}</div>
                  <div className="text-xs text-slate-600 mt-1">
                    {h.at.toLocaleString("pt-PT")} — {h.result.sent}/{h.result.total} enviados
                  </div>
                </div>
                <span className="badge-green shrink-0">✓</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
