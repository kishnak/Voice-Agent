import { useEffect, useState, useMemo } from 'react';
import {
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Search,
  Plus,
  Phone,
  MessageSquare,
  Filter,
  User,
  Sparkles,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import { api } from '../api.js';
import { useToast, Spinner, Empty, StatusTag } from '../components/ui.jsx';

import { useLocation } from 'react-router-dom';
export default function Appointments() {
  const source=useLocation().state?.source;
  useEffect(()=>{if(source?.id)openCalendar(null,source);},[source?.id]);
  const toast = useToast();
  const [appts, setAppts] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('upcoming'); // all | upcoming | confirmed | pending | past | cancelled
  const [requestKey,setRequestKey]=useState(()=>crypto.randomUUID());
  const [moving,setMoving]=useState(null);
  const [day,setDay]=useState('');
  const [slots,setSlots]=useState([]);
  useEffect(()=>{
    let stale=false;
    setSlots([]);
    if(day)api.get('/appointments/slots?date='+day).then(r=>{if(!stale)setSlots(r.slots);}).catch(()=>{if(!stale)toast('Calendar unavailable','err');});
    return ()=>{stale=true;};
  },[day]);
  function openCalendar(a=null,call=null){
    setDay('');setRequestKey(crypto.randomUUID());setMoving(a);
    setNewAppt({contact_name:a?.contact?.name||'',call_id:call?.id,contact_phone:call?.phone||a?.contact?.phone||'',service:a?.service||'Appointment',datetime:''});
    setShowModal(true);
  }
  const [showModal, setShowModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newAppt, setNewAppt] = useState({
    contact_name: '',
    contact_phone: '',
    service: 'General Consultation',
    datetime: '',
    notes: '',
  });

  const load = async () => {
    try {
      const [apptsRes, contactsRes] = await Promise.all([
        api.get('/appointments'),
        api.get('/contacts').catch(() => ({ contacts: [] })),
      ]);
      setAppts(apptsRes.appointments || []);
      setContacts(contactsRes.contacts || []);
    } catch (e) {
      toast(e.message, 'err');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id, status) => {
    try {
      const a=appts.find(x=>x.id===id);
      const amount=status==='attended'?prompt('Payment received for this visit in ₹. Use 0 for an unpaid visit.'):'0';
      if(amount===null)return;
      if(!amount.trim()||!Number.isFinite(Number(amount))||Number(amount)<0) return toast('Check amount','err');
      await api.patch(`/appointments/${id}`, {status,version:a.version,paid_inr:Number(amount)});
      toast(`Appointment marked as ${status}`, 'ok');
      load();
    } catch (e) {
      toast(e.message, 'err');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newAppt.datetime) return toast('Please select date and time', 'err');
    if (!moving && (!newAppt.contact_name || !newAppt.contact_phone)) return toast('Please enter contact name and phone', 'err');

    setCreating(true);
    try {
      if(moving)await api.patch('/appointments/'+moving.id,{datetime:newAppt.datetime,status:'confirmed',version:moving.version});
      else await api.post('/appointments',{name:newAppt.contact_name,phone:newAppt.contact_phone,call_id:newAppt.call_id,
        datetime:newAppt.datetime,service:newAppt.service,request_key:requestKey});
      toast('Appointment scheduled successfully!', 'ok');
      setShowModal(false);
      setNewAppt({
        contact_name: '',
        contact_phone: '',
        service: 'General Consultation',
        datetime: '',
        notes: '',
      });
      load();
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setCreating(false);
    }
  };

  const now = Date.now();

  const stats = useMemo(() => {
    if (!appts) return { total: 0, upcoming: 0, today: 0, confirmed: 0, cancelled: 0 };
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const upcoming = appts.filter((a) => new Date(a.datetime).getTime() >= now && a.status !== 'cancelled');
    const today = appts.filter((a) => {
      const t = new Date(a.datetime).getTime();
      return t >= todayStart.getTime() && t <= todayEnd.getTime() && a.status !== 'cancelled';
    });
    const confirmed = appts.filter((a) => a.status === 'confirmed');
    const cancelled = appts.filter((a) => ['cancelled','no-show'].includes(a.status));

    return {
      total: appts.length,
      upcoming: upcoming.length,
      today: today.length,
      confirmed: confirmed.length,
      cancelled: cancelled.length,
    };
  }, [appts, now]);

  const filteredAppts = useMemo(() => {
    if (!appts) return [];
    return appts.filter((a) => {
      const matchSearch =
        !search ||
        (a.contact?.name || '').toLowerCase().includes(search.toLowerCase()) ||
        (a.contact?.phone || '').includes(search) ||
        (a.service || '').toLowerCase().includes(search.toLowerCase());

      if (!matchSearch) return false;

      const t = new Date(a.datetime).getTime();
      if (tab === 'upcoming') return t >= now && a.status !== 'cancelled';
      if (tab === 'confirmed') return a.status === 'confirmed';
      if (tab === 'pending') return a.status === 'pending';
      if (tab === 'past') return t < now && a.status !== 'cancelled';
      if (tab === 'cancelled') return a.status === 'cancelled';
      return true; // 'all'
    });
  }, [appts, search, tab, now]);

  if (!appts) return <Spinner label="Loading appointments…" />;

  return (
    <div className="space-y-6 pb-12 min-w-0">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono tracking-widest text-emerald-400 uppercase font-semibold">
            Internal calendar · India time
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
            Appointments
          </h1>
        </div>
        <button
          onClick={() => openCalendar()}
          className="btn btn-primary self-start sm:self-auto flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>Schedule Appointment</span>
        </button>
      </div>

      {/* High-Efficiency KPI Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Today&apos;s Schedule</span>
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-cyan-400">
            {stats.today}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Live queue for today</div>
        </div>

        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Upcoming</span>
            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-emerald-400">
            {stats.upcoming}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Confirmed &amp; pending</div>
        </div>

        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Confirmed Rate</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-white">
            {stats.total > 0 ? Math.round((stats.confirmed / stats.total) * 100) : 0}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500">{stats.confirmed} of {stats.total} total</div>
        </div>

        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Cancelled / No-Shows</span>
            <XCircle className="w-3.5 h-3.5 text-red-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-red-400">
            {stats.cancelled}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Slot auto-released</div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-2 rounded-2xl bg-black/40 border border-white/10">
        {/* Tab Pills */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {[
            { id: 'upcoming', label: 'Upcoming', count: stats.upcoming },
            { id: 'all', label: 'All', count: stats.total },
            { id: 'confirmed', label: 'Confirmed', count: stats.confirmed },
            { id: 'pending', label: 'Pending', count: appts.filter((a) => a.status === 'pending').length },
            { id: 'past', label: 'Past', count: appts.filter((a) => new Date(a.datetime).getTime() < now).length },
            { id: 'cancelled', label: 'Cancelled', count: stats.cancelled },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium font-mono transition-all flex items-center gap-1.5 whitespace-nowrap ${
                tab === t.id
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

        {/* Search Input */}
        <div className="relative min-w-[240px]">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient, phone, service…"
            className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
          />
        </div>
      </div>

      {/* Main Appointments Table */}
      <div className="rounded-2xl bg-black/40 border border-white/10 overflow-hidden shadow-xl">
        {filteredAppts.length === 0 ? (
          <div className="p-12 text-center">
            <Empty
              icon="📅"
              title="No matching appointments"
              hint={search ? 'Try clearing your search query' : 'AI receptionist will automatically book incoming callers here.'}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.02] border-b border-white/10 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Patient / Customer</th>
                  <th className="py-3.5 px-4 font-semibold">Service</th>
                  <th className="py-3.5 px-4 font-semibold">Date &amp; Time</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredAppts.map((a, i) => {
                  const d = new Date(a.datetime);
                  const isToday = d.toDateString() === new Date().toDateString();
                  const phoneClean = (a.contact?.phone || '').replace(/[^0-9]/g, '');

                  return (
                    <tr key={a.id} className="hover:bg-white/[0.02] transition-colors group">
                      {/* Contact */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold font-mono text-xs flex-shrink-0">
                            {(a.contact?.name || 'P')[0]?.toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-white flex items-center gap-1.5">
                              <span>{a.contact?.name || 'Walk-in / Phone Caller'}</span>
                              <span className="text-[10px] font-mono text-slate-500 bg-white/5 px-1.5 py-0.2 rounded border border-white/5">
                                #{String(i + 1).padStart(2, '0')}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5 mt-0.5">
                              <span>{a.contact?.phone || 'No phone recorded'}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Service */}
                      <td className="py-3.5 px-4 font-medium text-slate-300">
                        <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs">
                          {a.service || 'General Consultation'}
                        </span>
                        {a.notes && (
                          <div className="text-[10px] text-slate-400 mt-1 max-w-xs truncate" title={a.notes}>
                            Note: {a.notes}
                          </div>
                        )}
                      </td>

                      {/* When */}
                      <td className="py-3.5 px-4 font-mono">
                        <div className="flex items-center gap-2">
                          {isToday && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 animate-pulse">
                              TODAY
                            </span>
                          )}
                          <span className="text-white font-medium">
                            {d.toLocaleDateString('en-IN', {timeZone:'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' })}
                          </span>
                        </div>
                        <div className="text-slate-400 text-[11px] mt-0.5">
                          {d.toLocaleTimeString('en-IN', {timeZone:'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <StatusTag value={a.status} />
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {['confirmed','pending'].includes(a.status)&&
                            <button className="btn text-xs" onClick={()=>openCalendar(a)}>Move</button>}
                          {a.status==='confirmed'&&d.getTime()<=Date.now()&&<>
                            <button className="btn text-xs" onClick={()=>updateStatus(a.id,'attended')}>Attended</button>
                            <button className="btn text-xs" onClick={()=>updateStatus(a.id,'no-show')}>No-show</button>
                          </>}
                          {a.status==='attended'&&<span>₹{a.paid_inr}</span>}
                          {/* Direct Phone link */}
                          {phoneClean && (
                            <a
                              href={`tel:${phoneClean}`}
                              title="Call customer"
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 transition-all"
                            >
                              <Phone className="w-3.5 h-3.5" />
                            </a>
                          )}

                          {/* Confirm */}
                          {a.status==='pending' && (
                            <button
                              onClick={() => updateStatus(a.id, 'confirmed')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 text-[11px] font-semibold transition-all"
                            >
                              Confirm
                            </button>
                          )}

                          {/* Cancel */}
                          {['confirmed','pending'].includes(a.status) && (
                            <button
                              onClick={() => updateStatus(a.id, 'cancelled')}
                              className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-400 border border-red-500/30 text-[11px] font-semibold transition-all"
                            >
                              Cancel
                            </button>
                          )}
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

      {/* Manual Booking Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto p-5 rounded-3xl bg-[#090b14] border border-white/15 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">{moving?'Move appointment':'Manual booking'}</h3>
                  <p className="text-[11px] text-slate-400">Save the slot and queue eligible updates</p>
                </div>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/5"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium">Customer / Patient Name</label>
                <input
                  type="text"
                  required
                  disabled={!!moving} value={newAppt.contact_name}
                  onChange={(e) => setNewAppt({ ...newAppt, contact_name: e.target.value })}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/60"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium">Mobile number (no automatic opt-in)</label>
                <input
                  type="tel"
                  required
                  disabled={!!moving} value={newAppt.contact_phone}
                  onChange={(e) => setNewAppt({ ...newAppt, contact_phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/60 font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium">Service / Consultation Type</label>
                <input
                  type="text"
                  required
                  disabled={!!moving} value={newAppt.service}
                  onChange={(e) => setNewAppt({ ...newAppt, service: e.target.value })}
                  placeholder="e.g. Dental Checkup / Hair Styling / Site Visit"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/60"
                />
              </div>

              <div className="space-y-1.5">
                <label>Date in India
                  <input className="block bg-slate-900 border border-slate-600 rounded-lg p-2 w-full" type="date" required value={day}
                    onChange={e=>{setDay(e.target.value);setNewAppt({...newAppt,datetime:''});}}/>
                </label>
                <label>Available slots · IST
                  <select className="block bg-slate-900 border border-slate-600 rounded-lg p-2 w-full" value={newAppt.datetime} required onChange={e=>setNewAppt({...newAppt,datetime:e.target.value})}>
                    <option value="">{day&&!slots.length?'No openings. Check Reception desk → Calendar.':'Choose a time'}</option>
                    {slots.map(x=><option key={x} value={x}>{new Date(x).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit'})}</option>)}
                  </select>
                </label>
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
                  disabled={creating}
                  className="btn btn-primary"
                >
                  {creating ? <span className="spinner" /> : 'Confirm & Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
