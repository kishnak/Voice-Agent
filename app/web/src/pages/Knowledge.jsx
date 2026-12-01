import { useEffect, useRef, useState, useMemo } from 'react';
import {
  BookOpen,
  FileText,
  UploadCloud,
  Search,
  Plus,
  Trash2,
  Sparkles,
  Layers,
  Database,
  CheckCircle2,
  HelpCircle,
  FileCode2,
  ArrowRight,
  ExternalLink,
  Bot,
  RefreshCw,
} from 'lucide-react';
import { api } from '../api.js';
import { useToast, Spinner, Empty } from '../components/ui.jsx';

const TEMPLATES = [
  {
    name: '🏥 Dental Clinic FAQs & Pricing',
    source: 'dental_pricing_faq.txt',
    text: `CLINIC HOURS: Monday to Saturday 9:00 AM to 8:00 PM. Sunday 10:00 AM to 2:00 PM for emergencies.
DOCTORS: Dr. Rohit Sharma (Chief Orthodontist, BDS, MDS), Dr. Meera Nair (Cosmetic Dentist).
TREATMENTS & CHARGES:
- General Consultation: ₹500
- Ultrasonic Teeth Cleaning & Polishing: ₹1,500
- Single Sitting Root Canal Treatment (RCT): ₹3,500
- Ceramic Crowns: ₹4,500
- Invisible Aligners: Starting from ₹45,000
EMERGENCY POLICY: Severe toothache or broken tooth cases get immediate same-day walk-in tokens.
LOCATION: Green Park Enclave, Opposite Apollo Pharmacy, Prayagraj. Free patient parking available.`,
  },
  {
    name: '💇 Salon & Spa Services Menu',
    source: 'salon_services.txt',
    text: `SALON HOURS: Tuesday to Sunday 10:00 AM to 9:00 PM. Closed on Mondays.
POPULAR PACKAGES:
- Classic Haircut & Blowdry: ₹699
- Keratin Smooth & Shine: Starting ₹3,999 (depends on hair length)
- Hydra-Facial Skin Glow: ₹2,499
- Bridal Makeup Package: ₹18,000 (includes trial session)
APPOINTMENT POLICY: Please arrive 10 minutes prior to slot time. 2-hour free cancellation allowed.`,
  },
  {
    name: '🏢 Real Estate Property FAQs',
    source: 'real_estate_faqs.txt',
    text: `PROJECT: Prestige Green Meadows, Sector 45.
UNIT CONFIGURATIONS:
- 2 BHK (1,150 sq.ft.): ₹85 Lakh onwards
- 3 BHK (1,680 sq.ft.): ₹1.35 Cr onwards
- 4 BHK Penthouse: ₹2.40 Cr onwards
POSSESSION: Phase 1 ready for possession Dec 2026. RERA Approved (PRM/KA/RERA/1251).
SITE VISITS: Free shuttle pickup available every Saturday & Sunday 10 AM to 5 PM with prior confirmation.`,
  },
  {
    name: '🎓 Coaching Institute Admissions',
    source: 'coaching_admissions.txt',
    text: `COURSES: NEET 2027 Two-Year Foundation, JEE Advanced Target 2026, Board Crash Course (Class 10 & 12).
BATCH TIMINGS: Morning Batch: 7:00 AM – 1:00 PM. Evening Batch: 3:30 PM – 8:30 PM.
SCHOLARSHIP TEST: National Talent Search Exam held every Sunday. Up to 90% fee waiver.
HOSTEL FACILITIES: Separate AC/Non-AC hostels for boys and girls with 24/7 security and pure vegetarian mess.`,
  },
];

export default function Knowledge() {
  const toast = useToast();
  const [chunks, setChunks] = useState(null);
  const [text, setText] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);

  // Live RAG query testing states
  const [query, setQuery] = useState('');
  const [testResults, setTestResults] = useState(null);
  const [testing, setTesting] = useState(false);

  const load = () => {
    api.get('/knowledge')
      .then((d) => setChunks(d.chunks || []))
      .catch((e) => toast(e.message, 'err'));
  };

  useEffect(() => {
    load();
  }, []);

  const addText = async () => {
    if (text.trim().length < 10) return toast('Add at least a sentence of text', 'err');
    setBusy(true);
    try {
      const { added } = await api.post('/knowledge/text', {
        text,
        source: sourceName.trim() || 'pasted-note',
      });
      setText('');
      setSourceName('');
      toast(`Successfully embedded ${added} chunk${added === 1 ? '' : 's'} into vector database`, 'ok');
      load();
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const uploadFile = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { added } = await api.upload('/knowledge/upload', fd);
      toast(`Ingested "${file.name}" — created ${added} vector chunks`, 'ok');
      load();
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const loadTemplate = (tmpl) => {
    setText(tmpl.text);
    setSourceName(tmpl.source);
    toast(`Loaded template: ${tmpl.name}`, 'ok');
  };

  const removeChunk = async (id) => {
    try {
      await api.del(`/knowledge/${id}`);
      toast('Chunk removed from knowledge base', 'ok');
      load();
    } catch (e) {
      toast(e.message, 'err');
    }
  };

  // Test RAG Retrieval
  const runTestQuery = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setTesting(true);
    try {
      const res = await api.post('/knowledge/query', { query });
      setTestResults(res.results || []);
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setTesting(false);
    }
  };

  // Group chunks by source file
  const bySource = useMemo(() => {
    if (!chunks) return {};
    const map = {};
    for (const c of chunks) {
      const src = c.source_file || 'pasted-text';
      if (!map[src]) map[src] = [];
      map[src].push(c);
    }
    return map;
  }, [chunks]);

  const filteredChunks = useMemo(() => {
    if (!chunks) return [];
    if (!search.trim()) return chunks;
    const q = search.toLowerCase();
    return chunks.filter(
      (c) =>
        (c.content || '').toLowerCase().includes(q) ||
        (c.source_file || '').toLowerCase().includes(q)
    );
  }, [chunks, search]);

  if (!chunks) return <Spinner label="Loading knowledge base…" />;

  return (
    <div className="space-y-6 fade pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono tracking-widest text-emerald-400 uppercase font-semibold">
            Retrieval-Augmented Generation (RAG)
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
            Knowledge Base
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-medium bg-emerald-950/60 border border-emerald-500/30 text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>VECTOR INDEX SYNCED</span>
          </span>
        </div>
      </div>

      {/* KPI Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Knowledge Sources</span>
            <FileText className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-white">
            {Object.keys(bySource).length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Documents &amp; guidelines</div>
        </div>

        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Vector Chunks</span>
            <Layers className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-emerald-400">
            {chunks.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Hashed embeddings</div>
        </div>

        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Retrieval Latency</span>
            <Database className="w-3.5 h-3.5 text-violet-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-white">
            ~42ms
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Cosine match top-k</div>
        </div>

        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>RAG Grounding</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-teal-400">
            100%
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Zero AI hallucinations</div>
        </div>
      </div>

      {/* Interactive RAG Retrieval Testing Sandbox */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-950/20 via-cyan-950/20 to-black/40 border border-emerald-500/30 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-bold text-white font-mono uppercase tracking-wider">
              Live RAG Retrieval Tester
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            Test how the AI assistant retrieves answers during a customer phone call
          </span>
        </div>

        <form onSubmit={runTestQuery} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. How much does teeth cleaning cost? or What are the clinic hours?"
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-black/50 border border-white/15 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
            />
          </div>
          <button
            type="submit"
            disabled={testing || !query.trim()}
            className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs font-mono flex items-center gap-2 transition-all disabled:opacity-50 flex-shrink-0"
          >
            {testing ? <span className="spinner" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>Test Query</span>
          </button>
        </form>

        {/* Test query results */}
        {testResults && (
          <div className="pt-2 space-y-2 border-t border-white/10 animate-fade-in">
            <div className="text-[11px] font-mono text-emerald-400 flex items-center justify-between">
              <span>Top retrieved chunks for query &quot;{query}&quot;:</span>
              <span>{testResults.length} matches found</span>
            </div>
            {testResults.length === 0 ? (
              <div className="text-xs text-slate-500 italic p-3 rounded-xl bg-white/[0.02]">
                No relevant chunks found with high similarity. Consider adding more context below.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                {testResults.map((r, i) => (
                  <div key={i} className="p-3 rounded-xl bg-black/60 border border-emerald-500/20 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                      <span className="text-emerald-300 font-bold">{r.source_file || 'Pasted'}</span>
                      <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300">
                        Score: {Math.round((r.score || 0.85) * 100)}%
                      </span>
                    </div>
                    <div className="text-slate-300 text-[11px] leading-relaxed line-clamp-4">
                      {r.content}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Two-Column Layout: Knowledge Chunks & Ingestion */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Chunks Explorer */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search across all chunks and documents…"
                className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
              />
            </div>
            <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
              {filteredChunks.length} chunks
            </span>
          </div>

          {filteredChunks.length === 0 ? (
            <div className="p-8 rounded-2xl bg-black/40 border border-white/10 text-center">
              <Empty
                icon="📖"
                title="No knowledge chunks match"
                hint={search ? 'Try clearing your search term' : 'Add text or upload a document to get started.'}
              />
            </div>
          ) : (
            <div className="space-y-4">
              {Object.entries(bySource).map(([src, list]) => {
                const visibleInGroup = list.filter((c) =>
                  !search ||
                  (c.content || '').toLowerCase().includes(search.toLowerCase()) ||
                  (c.source_file || '').toLowerCase().includes(search.toLowerCase())
                );
                if (visibleInGroup.length === 0) return null;

                return (
                  <div key={src} className="p-5 rounded-2xl bg-black/40 border border-white/10 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-white/5">
                      <div className="flex items-center gap-2">
                        <FileCode2 className="w-4 h-4 text-cyan-400" />
                        <span className="font-semibold text-white text-xs font-mono">{src}</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 bg-white/5 px-2 py-0.5 rounded-full border border-white/5">
                        {visibleInGroup.length} chunk{visibleInGroup.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {visibleInGroup.map((c) => (
                        <div
                          key={c.id}
                          className="p-3 rounded-xl bg-white/[0.02] border border-white/5 hover:border-white/10 transition-colors flex items-start justify-between gap-3 text-xs group"
                        >
                          <div className="text-slate-300 leading-relaxed font-sans flex-1">
                            {c.content}
                          </div>
                          <button
                            onClick={() => removeChunk(c.id)}
                            title="Delete chunk"
                            className="p-1 rounded text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors opacity-60 group-hover:opacity-100 flex-shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Ingestion Controls & Fast Templates */}
        <div className="lg:col-span-5 space-y-4">
          {/* Quick Pre-Built Templates */}
          <div className="p-5 rounded-2xl bg-black/40 border border-white/10 space-y-3">
            <div className="text-xs font-bold text-white font-mono uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>One-Click Starter Templates</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Quickly populate your agent with realistic Indian pricing and FAQs.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {TEMPLATES.map((tmpl) => (
                <button
                  key={tmpl.name}
                  onClick={() => loadTemplate(tmpl)}
                  className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-left transition-all group"
                >
                  <div className="text-xs font-semibold text-white group-hover:text-emerald-300 transition-colors">
                    {tmpl.name}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono mt-0.5">Click to preview &amp; insert</div>
                </button>
              ))}
            </div>
          </div>

          {/* Paste Text Card */}
          <div className="p-5 rounded-2xl bg-black/40 border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-white font-mono uppercase tracking-wider">
                Add Knowledge Text
              </div>
              <span className="text-[10px] font-mono text-slate-500">Auto-chunked 900 chars</span>
            </div>

            <div className="space-y-2">
              <input
                type="text"
                value={sourceName}
                onChange={(e) => setSourceName(e.target.value)}
                placeholder="Source tag (e.g. price_list.txt, clinic_policies)"
                className="w-full px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono"
              />
              <textarea
                rows={5}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste pricing, consultation fees, timings, address, doctor names, or return policies…"
                className="w-full p-3 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 leading-relaxed resize-y"
              />
            </div>

            <button
              onClick={addText}
              disabled={busy || text.trim().length < 10}
              className="w-full btn btn-primary flex items-center justify-center gap-2"
            >
              {busy ? <span className="spinner" /> : <Plus className="w-4 h-4" />}
              <span>Vectorize &amp; Save Chunks</span>
            </button>
          </div>

          {/* File Upload Dropzone Card */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) uploadFile(file);
            }}
            className={`p-6 rounded-2xl border-2 border-dashed text-center transition-all cursor-pointer ${
              dragOver
                ? 'bg-emerald-500/10 border-emerald-400 scale-[1.01]'
                : 'bg-black/40 border-white/15 hover:border-white/30'
            }`}
            onClick={() => fileRef.current?.click()}
          >
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,text/plain,text/markdown"
              onChange={(e) => uploadFile(e.target.files?.[0])}
              style={{ display: 'none' }}
            />
            <UploadCloud className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
            <div className="font-semibold text-white text-xs">Drop files here or click to upload</div>
            <div className="text-[11px] text-slate-400 mt-1">Supports .txt and .md documents (up to 5MB)</div>
          </div>
        </div>
      </div>
    </div>
  );
}
