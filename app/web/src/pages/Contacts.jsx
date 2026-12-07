import { useEffect, useState, useMemo } from 'react';
import {
  Users,
  Search,
  Plus,
  Phone,
  Mail,
  Download,
  Flame,
  Zap,
  Snowflake,
  MessageSquare,
  Copy,
  Check,
  Trash2,
  Edit2,
  Calendar,
  Clock,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { api } from '../api.js';
import { useToast, Spinner, Empty } from '../components/ui.jsx';

export default function Contacts() {
  const toast = useToast();
  const [contacts, setContacts] = useState(null);
  const [search, setSearch] = useState('');
  const [filterTag, setFilterTag] = useState('all'); // all | hot | warm | cold | recent
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    notes: '',
    lead_score: 'warm', // hot | warm | cold
  });

  const load = () => {
    api.get('/contacts')
      .then((d) => setContacts(d.contacts || []))
      .catch((e) => toast(e.message, 'err'));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCopy = (text, id) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast('Copied to clipboard', 'ok');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name && !form.phone) return toast('Name or phone number is required', 'err');

    setSaving(true);
    try {
      if (editingId) {
        await api.patch(`/contacts/${editingId}`, form);
        toast('Contact updated successfully', 'ok');
      } else {
        await api.post('/contacts', form);
        toast('Contact added to CRM', 'ok');
      }
      setShowModal(false);
      setEditingId(null);
      setForm({ name: '', phone: '', email: '', notes: '', lead_score: 'warm' });
      load();
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (c) => {
    setEditingId(c.id);
    setForm({
      name: c.name || '',
      phone: c.phone || '',
      email: c.email || '',
      notes: c.notes || '',
      lead_score: (c.notes || '').toLowerCase().includes('hot') ? 'hot' : 'warm',
    });
    setShowModal(true);
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete contact "${name || 'Unknown'}"?`)) return;
    try {
      await api.del(`/contacts/${id}`);
      toast('Contact removed', 'ok');
      load();
    } catch (e) {
      toast(e.message, 'err');
    }
  };

  const exportCSV = () => {
    if (!contacts || contacts.length === 0) return toast('No contacts to export', 'err');
    const headers = ['Name', 'Phone', 'Email', 'Notes', 'Last Called'];
    const rows = contacts.map((c) => [
      `"${(c.name || '').replace(/"/g, '""')}"`,
      `"${(c.phone || '').replace(/"/g, '""')}"`,
      `"${(c.email || '').replace(/"/g, '""')}"`,
      `"${(c.notes || '').replace(/"/g, '""')}"`,
      `"${c.last_called ? new Date(c.last_called).toISOString() : ''}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `kishnax_contacts_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('Contacts exported to CSV', 'ok');
  };

  const stats = useMemo(() => {
    if (!contacts) return { total: 0, hot: 0, warm: 0, recent: 0 };
    const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    let hot = 0;
    let warm = 0;
    let recent = 0;

    contacts.forEach((c) => {
      const n = (c.notes || '').toLowerCase();
      if (n.includes('hot') || n.includes('urgent') || n.includes('ready')) hot++;
      else if (n.includes('warm') || n.includes('interested')) warm++;
      if (c.last_called && new Date(c.last_called).getTime() >= oneWeekAgo) recent++;
    });

    return { total: contacts.length, hot, warm, recent };
  }, [contacts]);

  const filtered = useMemo(() => {
    if (!contacts) return [];
    return contacts.filter((c) => {
      const matchSearch =
        !search ||
        (c.name || '').toLowerCase().includes(search.toLowerCase()) ||
        (c.phone || '').includes(search) ||
        (c.email || '').toLowerCase().includes(search.toLowerCase()) ||
        (c.notes || '').toLowerCase().includes(search.toLowerCase());

      if (!matchSearch) return false;

      const n = (c.notes || '').toLowerCase();
      if (filterTag === 'hot') return n.includes('hot') || n.includes('urgent') || n.includes('ready');
      if (filterTag === 'warm') return n.includes('warm') || n.includes('interested');
      if (filterTag === 'recent') return c.last_called;
      return true;
    });
  }, [contacts, search, filterTag]);

  if (!contacts) return <Spinner label="Loading contacts…" />;

  return (
    <div className="space-y-6 fade pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono tracking-widest text-emerald-400 uppercase font-semibold">
            CRM &amp; Lead Qualification
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
            Contacts Directory
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={exportCSV}
            className="px-3.5 py-2 rounded-xl text-xs font-mono font-medium bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 flex items-center gap-1.5 transition-all"
          >
            <Download className="w-3.5 h-3.5 text-slate-400" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={() => {
              setEditingId(null);
              setForm({ name: '', phone: '', email: '', notes: '', lead_score: 'warm' });
              setShowModal(true);
            }}
            className="btn btn-primary flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Add Contact</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Total Contacts</span>
            <Users className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-white">
            {stats.total}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Captured in database</div>
        </div>

        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Hot Leads</span>
            <Flame className="w-3.5 h-3.5 text-red-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-red-400">
            {stats.hot}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Immediate callback priority</div>
        </div>

        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Warm Leads</span>
            <Zap className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-amber-400">
            {stats.warm}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Active evaluation stage</div>
        </div>

        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Recent Callers</span>
            <Clock className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-emerald-400">
            {stats.recent}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Called in last 7 days</div>
        </div>
      </div>

      {/* Control Bar: Filters & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-2 rounded-2xl bg-black/40 border border-white/10">
        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {[
            { id: 'all', label: 'All Contacts', count: stats.total },
            { id: 'hot', label: '🔥 Hot Leads', count: stats.hot },
            { id: 'warm', label: '⚡ Warm Leads', count: stats.warm },
            { id: 'recent', label: 'Recent Callers', count: stats.recent },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setFilterTag(t.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium font-mono transition-all flex items-center gap-1.5 whitespace-nowrap ${
                filterTag === t.id
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <span>{t.label}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/10 text-slate-300">
                {t.count}
              </span>
            </button>
          ))}
        </div>

        <div className="relative min-w-[260px]">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, email, notes…"
            className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
          />
        </div>
      </div>

      {/* Directory Table */}
      <div className="rounded-2xl bg-black/40 border border-white/10 overflow-hidden shadow-xl">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Empty
              icon="👥"
              title="No contacts found"
              hint={search ? 'Try modifying your search filter' : 'Contacts from callers will be listed here automatically.'}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.02] border-b border-white/10 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Contact Profile</th>
                  <th className="py-3.5 px-4 font-semibold">Phone Number</th>
                  <th className="py-3.5 px-4 font-semibold">Email</th>
                  <th className="py-3.5 px-4 font-semibold">Lead Intent / Notes</th>
                  <th className="py-3.5 px-4 font-semibold">Last Interaction</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((c) => {
                  const phoneClean = (c.phone || '').replace(/[^0-9]/g, '');
                  const notesLower = (c.notes || '').toLowerCase();
                  const isHot = notesLower.includes('hot') || notesLower.includes('urgent') || notesLower.includes('ready');
                  const isWarm = notesLower.includes('warm') || notesLower.includes('interested');

                  return (
                    <tr key={c.id} className="hover:bg-white/[0.02] transition-colors group">
                      {/* Name & Avatar */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 font-bold font-mono text-xs flex-shrink-0">
                            {(c.name || 'C')[0]?.toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-white flex items-center gap-2">
                              <span>{c.name || 'Unnamed Caller'}</span>
                              {isHot ? (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold font-mono bg-red-500/20 text-red-300 border border-red-500/30">
                                  HOT
                                </span>
                              ) : isWarm ? (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  WARM
                                </span>
                              ) : null}
                            </div>
                            <div className="text-[10px] text-slate-500 font-mono">ID: {c.id.slice(0, 8)}</div>
                          </div>
                        </div>
                      </td>

                      {/* Phone */}
                      <td className="py-3.5 px-4 font-mono text-slate-300">
                        {c.phone ? (
                          <div className="flex items-center gap-1.5">
                            <span>{c.phone}</span>
                            <button
                              onClick={() => handleCopy(c.phone, `p-${c.id}`)}
                              className="text-slate-500 hover:text-slate-300 transition-colors"
                              title="Copy phone"
                            >
                              {copiedId === `p-${c.id}` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>

                      {/* Email */}
                      <td className="py-3.5 px-4 font-mono text-slate-400">
                        {c.email ? (
                          <div className="flex items-center gap-1.5">
                            <span className="truncate max-w-[140px]">{c.email}</span>
                            <button
                              onClick={() => handleCopy(c.email, `e-${c.id}`)}
                              className="text-slate-500 hover:text-slate-300 transition-colors"
                              title="Copy email"
                            >
                              {copiedId === `e-${c.id}` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>

                      {/* Notes / Tag */}
                      <td className="py-3.5 px-4">
                        {c.notes ? (
                          <div className="text-slate-300 max-w-xs truncate" title={c.notes}>
                            {c.notes}
                          </div>
                        ) : (
                          <span className="text-slate-600 italic">No notes</span>
                        )}
                      </td>

                      {/* Last interaction */}
                      <td className="py-3.5 px-4 font-mono text-slate-400">
                        {c.last_called ? (
                          <div>
                            <div>{new Date(c.last_called).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</div>
                            <div className="text-[10px] text-slate-500">{new Date(c.last_called).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</div>
                          </div>
                        ) : (
                          <span className="text-slate-600">Never</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {phoneClean && (
                            <a
                              href={`https://wa.me/${phoneClean}`}
                              target="_blank"
                              rel="noreferrer"
                              title="Direct WhatsApp"
                              className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 transition-all"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </a>
                          )}

                          {phoneClean && (
                            <a
                              href={`tel:${phoneClean}`}
                              title="Direct Call"
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 transition-all"
                            >
                              <Phone className="w-3.5 h-3.5" />
                            </a>
                          )}

                          <button
                            onClick={() => handleEdit(c)}
                            title="Edit Contact"
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 transition-all"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleDelete(c.id, c.name)}
                            title="Delete Contact"
                            className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Contact Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md p-6 rounded-3xl bg-[#090b14] border border-white/15 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">{editingId ? 'Edit Contact' : 'Add New Contact'}</h3>
                  <p className="text-[11px] text-slate-400">Sync with CRM &amp; telephony caller profiles</p>
                </div>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/5"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium">Full Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Dr. Ananya Verma"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/60"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium">Phone Number</label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/60 font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium">Email Address</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="ananya@example.com"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/60"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium">Lead Temperature / Intent</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'hot', label: '🔥 Hot Lead', desc: 'Ready to close' },
                    { id: 'warm', label: '⚡ Warm', desc: 'Comparing' },
                    { id: 'cold', label: '❄️ Cold', desc: 'General info' },
                  ].map((s) => (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => setForm({ ...form, lead_score: s.id, notes: `${s.id.toUpperCase()} LEAD: ${form.notes.replace(/^(HOT|WARM|COLD) LEAD:\s*/i, '')}` })}
                      className={`p-2.5 rounded-xl border text-center transition-all ${
                        form.lead_score === s.id
                          ? 'bg-white/10 border-white/30 text-white font-bold'
                          : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      <div className="text-xs">{s.label}</div>
                      <div className="text-[10px] text-slate-500">{s.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium">Notes &amp; Context</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="e.g. Budget: ₹1.2 Cr, looking for 3 BHK in Bangalore"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/60"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn btn-primary"
                >
                  {saving ? <span className="spinner" /> : editingId ? 'Update Contact' : 'Save Contact'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
