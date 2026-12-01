import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PhoneIncoming, Search, ChevronRight, Clock, User, PhoneCall } from 'lucide-react';
import { api } from '../api.js';
import { useToast, Spinner, Empty, SentimentTag, StatusTag } from '../components/ui.jsx';

function fmtDur(s) {
  s = Math.round(s || 0);
  const m = Math.floor(s / 60);
  return m ? `${m}m ${s % 60}s` : `${s}s`;
}

export default function Calls() {
  const toast = useToast();
  const nav = useNavigate();
  const [calls, setCalls] = useState(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.get('/calls').then((d) => setCalls(d.calls)).catch((e) => toast(e.message, 'err'));
  }, []);

  if (!calls) return <Spinner label="Loading calls…" />;

  const filtered = calls.filter((c) => {
    const q = search.toLowerCase();
    return (
      (c.caller_name || '').toLowerCase().includes(q) ||
      (c.caller_number || '').toLowerCase().includes(q) ||
      (c.sentiment || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 fade pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <span className="text-[11px] font-mono tracking-widest text-emerald-400 uppercase font-semibold">
            History &amp; Recordings
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
            Customer Calls
          </h1>
        </div>

        {/* Search Bar */}
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by caller, number..."
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 transition-colors"
          />
        </div>
      </div>

      {calls.length === 0 ? (
        <div className="p-8 rounded-2xl bg-black/40 border border-white/10">
          <Empty
            icon="☎"
            title="No calls recorded yet"
            hint="Try starting a test call from the sidebar or connect your phone number."
          />
        </div>
      ) : (
        <div className="rounded-2xl bg-black/40 border border-white/10 overflow-hidden shadow-xl backdrop-blur-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02] text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 px-5">Caller</th>
                  <th className="py-3.5 px-5">Timestamp</th>
                  <th className="py-3.5 px-5">Duration</th>
                  <th className="py-3.5 px-5">Sentiment</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs">
                {filtered.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => nav(`/app/calls/${c.id}`)}
                    className="hover:bg-white/[0.03] transition-colors cursor-pointer group"
                  >
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                          <PhoneIncoming className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-white group-hover:text-emerald-300 transition-colors">
                            {c.caller_name || 'Unknown Caller'}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                            {c.caller_number}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-5 text-slate-300 font-sans">
                      {new Date(c.started_at).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-4 px-5 font-mono text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-500" />
                        {fmtDur(c.duration_sec)}
                      </span>
                    </td>
                    <td className="py-4 px-5">
                      {c.sentiment ? (
                        <SentimentTag value={c.sentiment} />
                      ) : (
                        <span className="text-slate-600 font-mono">—</span>
                      )}
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {c.escalated ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-950/60 border border-amber-500/40 text-amber-300">
                            ESCALATED
                          </span>
                        ) : (
                          <StatusTag value={c.status === 'in-progress' ? 'active' : c.status} />
                        )}
                        {c.legal_hold && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-950/70 border border-rose-500/40 text-rose-300">
                            LEGAL HOLD
                          </span>
                        )}
                        {c.dpdp_consent_at && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-mono bg-emerald-950/60 border border-emerald-500/30 text-emerald-300">
                            DPDP CONSENT
                          </span>
                        )}
                        {c.deleted_audio_at && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-mono bg-slate-800 border border-slate-600 text-slate-300">
                            AUDIO ERASED
                          </span>
                        )}
                        {c.deletion_request?.status === 'pending' && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-mono bg-cyan-950/70 border border-cyan-500/40 text-cyan-300">
                            ERASURE PENDING
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-5 text-right">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-white/5 group-hover:bg-emerald-500/20 group-hover:text-emerald-300 transition-colors text-slate-400">
                        <ChevronRight className="w-4 h-4" />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
