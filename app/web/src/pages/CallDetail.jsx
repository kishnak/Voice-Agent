import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Lock, ShieldCheck, Trash2, AlertTriangle } from 'lucide-react';
import { api } from '../api.js';
import { useToast, Spinner, SentimentTag, StatusTag } from '../components/ui.jsx';

export default function CallDetail() {
  const { id } = useParams();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    api.get(`/calls/${id}`).then(setData).catch((e) => toast(e.message, 'err'));
  };

  useEffect(() => {
    load();
  }, [id]);

  const requestDeletion = async () => {
    setBusy(true);
    try {
      const res = await api.post(`/calls/${id}/deletion-request`, {});
      toast(
        res.alreadyPending
          ? 'Deletion request is already queued for admin review.'
          : 'Call erasure request submitted to Admin.',
        'ok'
      );
      load();
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <Spinner label="Loading transcript…" />;
  const { call, messages, deletionRequest } = data;

  return (
    <div className="fade space-y-6 pb-8">
      <div className="page-h flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link to="/app/calls" className="mute" style={{ fontSize: 12 }}>← Back to calls</Link>
          <h1 className="mt-1">{call.caller_name || 'Unknown caller'}</h1>
          <div className="row gap8 mt8 flex-wrap">
            <span className="pill">{call.caller_number}</span>
            {call.sentiment && <SentimentTag value={call.sentiment} />}
            {call.escalated ? <span className="tag warn">ESCALATED</span> : <StatusTag value={call.status === 'in-progress' ? 'active' : call.status} />}
            {call.resolved && <span className="tag pos">RESOLVED</span>}
            {call.legal_hold && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-rose-950/70 border border-rose-500/40 text-rose-300">
                <Lock className="w-3 h-3" />
                LEGAL HOLD
              </span>
            )}
            {call.permission_ref && <span className="text-xs text-teal-300">Carrier permission reference on file · verify scope at source</span>}
            {call.notice_at && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-emerald-950/60 border border-emerald-500/30 text-emerald-300">
                <ShieldCheck className="w-3 h-3" />
                AI notice initiated: {new Date(call.notice_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>
        </div>

        {/* Request-Only Call Deletion Action */}
        <div className="flex flex-col items-start sm:items-end gap-1.5">
          {call.legal_hold ? (
            <div className="px-3 py-2 rounded-xl bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Under Legal Hold — deletion locked pending safety/regulatory retention</span>
            </div>
          ) : call.deleted_audio_at ? (
            <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-slate-300">
              Audio erased on {new Date(call.deleted_audio_at).toLocaleDateString('en-IN')} (CDR retained 2 yrs)
            </div>
          ) : deletionRequest?.status === 'pending' ? (
            <div className="px-3 py-2 rounded-xl bg-cyan-950/50 border border-cyan-500/30 text-xs font-mono text-cyan-300">
              Deletion Request Pending Admin Approval
            </div>
          ) : (
            <button
              type="button"
              onClick={requestDeletion}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/40 text-xs font-semibold text-slate-200 hover:text-rose-200 transition-all"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{busy ? 'Submitting…' : 'Request call erasure'}</span>
            </button>
          )}
          <span className="text-[10px] font-mono text-slate-500">
            CDR timestamps &amp; durations locked 2 years per DoT/TRAI rules
          </span>
        </div>
      </div>

      {call.summary && (
        <div className="card mb24">
          <div className="eyebrow mb8">Summary</div>
          <div className="dim" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6, fontSize: 13 }}>{call.summary}</div>
        </div>
      )}

      <div className="console">
        <div className="console-h row spread">
          <span className="face">Transcript</span>
          <span className="mute" style={{ fontSize: 11 }}>{messages.length} turns</span>
        </div>
        <div className="transcript">
          {messages.map((m) => (
            <div key={m.id} className={`bubble ${m.role === 'caller' ? 'caller' : m.role === 'tool' ? 'tool' : 'assistant'}`}>
              <div className="who">{m.role === 'caller' ? 'Caller' : m.role === 'tool' ? `Action · ${m.tool_name || ''}` : 'Agent'}</div>
              {m.content}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
