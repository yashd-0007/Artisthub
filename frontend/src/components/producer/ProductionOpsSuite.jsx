import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import {
  Clapperboard,
  Users,
  IndianRupee,
  Calendar,
  MapPin,
  CheckSquare,
  FileText,
  Download,
  Search,
  Plus,
  AlertTriangle,
  Wallet,
  Briefcase,
} from 'lucide-react';

const EXPENSE_CATEGORIES = [
  'Artist payments', 'Director fees', 'Cinematographer fees', 'Crew payments',
  'Venue rentals', 'Equipment rentals', 'Travel expenses', 'Accommodation',
  'Food and catering', 'Costumes and makeup', 'Set design and props',
  'Transportation', 'Post-production expenses', 'Marketing and promotion',
  'Miscellaneous expenses',
];

export const ProductionOpsSuite = () => {
  const { showToast } = useToast();
  const { formatCurrency, formatNumber } = useLanguage();

  const [selectedProdId, setSelectedProdId] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  // Quick Search
  const [searchQ, setSearchQ] = useState('');
  const [searchHits, setSearchHits] = useState(null);

  // Forms
  const [prodForm, setProdForm] = useState({ title: '', production_type: 'Film', director_name: '', estimated_budget: 500000, location: 'Mumbai', status: 'Pre-production' });
  const [castForm, setCastForm] = useState({ artist_name: '', role_name: '', category: 'Actor', agreed_fee: 50000, payment_due_date: '' });
  const [payTarget, setPayTarget] = useState(null);
  const [payForm, setPayForm] = useState({ amount: 10000, payment_date: new Date().toISOString().slice(0, 10), payment_method: 'UPI', reference_id: '' });
  const [schedForm, setSchedForm] = useState({ artist_name: '', shoot_date: new Date().toISOString().slice(0, 10), call_time: '07:30', location: '', scene_numbers: '', character: '' });
  const [venueForm, setVenueForm] = useState({ name: '', venue_type: 'Studio', address: '', booking_start_date: '', booking_end_date: '', booking_status: 'Confirmed', total_cost: 25000, advance_paid: 10000 });
  const [expForm, setExpForm] = useState({ category: 'Food and catering', description: '', amount: 2500, payment_date: new Date().toISOString().slice(0, 10), payment_method: 'UPI', paid_to: '' });
  const [crewForm, setCrewForm] = useState({ name: '', role: 'Assistant Director', contact: '', agreed_fee: 30000, amount_paid: 10000 });
  const [taskForm, setTaskForm] = useState({ title: '', assigned_to: '', priority: 'High', due_date: new Date().toISOString().slice(0, 10) });
  const [docForm, setDocForm] = useState({ title: '', doc_type: 'Contract', entity_name: '', file_url: '' });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getProductionOverview(selectedProdId || undefined);
      setOverview(res);
      if (!selectedProdId && res?.productions?.length > 0) {
        setSelectedProdId(res.productions[0].id || res.productions[0]._id || '');
      }
    } catch (err) {
      showToast(err.message || 'Could not load production workspace.', 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedProdId, showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const activeProdId = selectedProdId || overview?.productions?.[0]?.id || '';

  const handleQuickSearch = async (e) => {
    e.preventDefault();
    if (!searchQ.trim()) return;
    try {
      const res = await api.quickSearchOps(searchQ.trim());
      setSearchHits(res);
    } catch (err) {
      showToast(err.message || 'Search failed.', 'error');
    }
  };

  const summary = overview?.summary || {};
  const productions = overview?.productions || [];
  const cast = overview?.cast || [];
  const schedules = overview?.schedules || [];
  const venues = overview?.venues || [];
  const expenses = overview?.expenses || [];
  const crew = overview?.crew || [];
  const tasks = overview?.tasks || [];
  const documents = overview?.documents || [];
  const alerts = overview?.alerts || [];

  return (
    <div className="space-y-6">
      {/* Workspace Switcher & Quick Search */}
      <div className="p-5 rounded-card bg-surface border border-line shadow-warm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">Active Workspace:</span>
          <select
            value={selectedProdId}
            onChange={(e) => setSelectedProdId(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-surface-2 border border-line text-sm font-semibold text-ink"
          >
            <option value="">All Productions ({productions.length})</option>
            {productions.map((p) => (
              <option key={p.id} value={p.id}>{p.title} ({p.status || 'Active'})</option>
            ))}
          </select>
          <Button variant="secondary" size="sm" onClick={() => setActiveTab('productions')}>
            <Plus className="w-3.5 h-3.5 mr-1" /> New Production
          </Button>
        </div>

        <form onSubmit={handleQuickSearch} className="flex items-center gap-2 w-full lg:w-96">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Quick search artist, role, venue, crew, tx..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface-2 border border-line text-xs"
            />
          </div>
          <Button type="submit" variant="primary" size="sm">Search</Button>
        </form>
      </div>

      {searchHits && (
        <div className="p-4 rounded-2xl bg-surface-2 border border-accent/40 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <strong className="text-ink">Quick Search Results for &ldquo;{searchQ}&rdquo;</strong>
            <button onClick={() => setSearchHits(null)} className="text-accent-text font-semibold">Clear</button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div>Cast: <strong>{searchHits.cast?.length || 0}</strong></div>
            <div>Venues: <strong>{searchHits.venues?.length || 0}</strong></div>
            <div>Crew: <strong>{searchHits.crew?.length || 0}</strong></div>
            <div>Expenses: <strong>{searchHits.expenses?.length || 0}</strong></div>
            <div>Productions: <strong>{searchHits.productions?.length || 0}</strong></div>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-surface border border-line overflow-x-auto">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'productions', label: `Productions (${productions.length})` },
          { id: 'cast', label: `Cast & Payments (${cast.length})` },
          { id: 'schedules', label: `Schedules (${schedules.length})` },
          { id: 'venues', label: `Venues (${venues.length})` },
          { id: 'finances', label: 'Finances & Expenses' },
          { id: 'crew', label: `Crew (${crew.length})` },
          { id: 'tasks', label: `Tasks (${tasks.length})` },
          { id: 'documents', label: `Documents (${documents.length})` },
          { id: 'reports', label: 'Reports & Export' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === tab.id ? 'bg-maroon text-maroon-ink shadow-xs' : 'text-muted hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-48 rounded-card bg-surface border border-line animate-pulse" />
      ) : (
        <>
          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Active Productions', value: formatNumber(summary.total_active_productions || 0), icon: Clapperboard },
                  { label: 'Cast & Artists', value: formatNumber(summary.total_cast_members || 0), icon: Users },
                  { label: 'Total Budget', value: formatCurrency(summary.total_budget || 0), icon: Wallet },
                  { label: 'Amount Paid', value: formatCurrency(summary.total_amount_paid || 0), icon: IndianRupee },
                  { label: 'Outstanding', value: formatCurrency(summary.total_outstanding_payments || 0), icon: AlertTriangle },
                  { label: 'Total Expenses', value: formatCurrency(summary.total_production_expenses || 0), icon: Briefcase },
                  { label: 'Budget Used', value: `${summary.budget_utilization_pct || 0}%`, icon: IndianRupee },
                  { label: 'Upcoming Shoots', value: formatNumber(summary.upcoming_shoot_dates || 0), icon: Calendar },
                  { label: 'Pending Tasks', value: formatNumber(summary.pending_tasks || 0), icon: CheckSquare },
                  { label: 'Venue Bookings', value: formatNumber(summary.upcoming_venue_bookings || 0), icon: MapPin },
                ].map((k) => (
                  <div key={k.label} className="p-4 rounded-2xl bg-surface border border-line shadow-xs">
                    <div className="flex items-center justify-between text-[11px] text-muted mb-1">
                      <span>{k.label}</span>
                      <k.icon className="w-3.5 h-3.5 text-accent-text" />
                    </div>
                    <div className="font-serif text-xl font-bold text-ink tabular-nums">{k.value}</div>
                  </div>
                ))}
              </div>

              {alerts.length > 0 && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5">
                  <h3 className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" /> Production Alerts ({alerts.length})
                  </h3>
                  {alerts.map((a, i) => (
                    <p key={i} className="text-xs text-amber-900">• {a.message}</p>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-5 rounded-card bg-surface border border-line space-y-3">
                  <h3 className="font-serif text-lg font-bold text-ink">Pending Artist Payments</h3>
                  {(overview?.pending_payments || []).length === 0 ? (
                    <p className="text-xs text-muted">No pending artist balances.</p>
                  ) : (
                    overview.pending_payments.map((c) => (
                      <div key={c.id} className="p-3 rounded-xl bg-surface-2 border border-line flex items-center justify-between text-xs">
                        <div>
                          <strong className="text-ink">{c.artist_name}</strong> <span className="text-muted">({c.role_name})</span>
                          <div className="text-muted">Paid: {formatCurrency(c.total_paid)} • Due: {formatCurrency(c.remaining_balance)}</div>
                        </div>
                        <Button size="xs" variant="primary" onClick={() => { setPayTarget(c); setActiveTab('cast'); }}>Record Pay</Button>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-5 rounded-card bg-surface border border-line space-y-3">
                  <h3 className="font-serif text-lg font-bold text-ink">Upcoming Shooting Schedules</h3>
                  {(overview?.upcoming_shoots || []).length === 0 ? (
                    <p className="text-xs text-muted">No upcoming shoots scheduled.</p>
                  ) : (
                    overview.upcoming_shoots.map((s) => (
                      <div key={s.id} className="p-3 rounded-xl bg-surface-2 border border-line flex items-center justify-between text-xs">
                        <div>
                          <strong className="text-ink">{s.artist_name}</strong> — {s.character || 'Cast'}
                          <div className="text-muted">{s.shoot_date} • Call {s.call_time} • {s.location || 'TBD'}</div>
                        </div>
                        <Badge variant="saffron" size="xs">{s.status}</Badge>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* PRODUCTIONS */}
          {activeTab === 'productions' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await api.createProductionOps({ ...prodForm, estimated_budget: Number(prodForm.estimated_budget) || 0 });
                    showToast('Production created!', 'success');
                    setProdForm({ ...prodForm, title: '' });
                    loadOverview();
                  } catch (err) { showToast(err.message, 'error'); }
                }}
                className="p-5 rounded-card bg-surface border border-line space-y-3 text-xs"
              >
                <h3 className="font-serif text-lg font-bold text-ink">Create New Production</h3>
                <input required placeholder="Production Title *" value={prodForm.title} onChange={(e) => setProdForm({ ...prodForm, title: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <select value={prodForm.production_type} onChange={(e) => setProdForm({ ...prodForm, production_type: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line">
                  {['Film', 'Short Film', 'Web Series', 'Serial', 'Theatre', 'Advertisement', 'Music Video'].map((pt) => <option key={pt}>{pt}</option>)}
                </select>
                <input placeholder="Director Name" value={prodForm.director_name} onChange={(e) => setProdForm({ ...prodForm, director_name: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input type="number" placeholder="Estimated Budget ₹" value={prodForm.estimated_budget} onChange={(e) => setProdForm({ ...prodForm, estimated_budget: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input placeholder="Location" value={prodForm.location} onChange={(e) => setProdForm({ ...prodForm, location: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <Button type="submit" variant="primary" className="w-full">Save Production</Button>
              </form>

              <div className="lg:col-span-2 space-y-3">
                {productions.map((p) => (
                  <div key={p.id} className="p-4 rounded-2xl bg-surface border border-line flex items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-serif font-bold text-base text-ink">{p.title}</h4>
                        <Badge variant="saffron" size="xs">{p.production_type || 'Film'}</Badge>
                        <Badge variant="neutral" size="xs">{p.status || 'Active'}</Badge>
                      </div>
                      <p className="text-xs text-muted mt-1">Director: {p.director_name || 'TBD'} • Budget: {formatCurrency(p.estimated_budget || 0)} • {p.location || 'Maharashtra'}</p>
                    </div>
                    <Button size="sm" variant={selectedProdId === p.id ? 'primary' : 'secondary'} onClick={() => setSelectedProdId(p.id)}>
                      {selectedProdId === p.id ? 'Active' : 'Open Workspace'}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CAST & PAYMENTS */}
          {activeTab === 'cast' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!activeProdId) return showToast('Create or select a production first.', 'error');
                  try {
                    await api.addCastMember({ ...castForm, production_id: activeProdId, agreed_fee: Number(castForm.agreed_fee) || 0 });
                    showToast('Cast member added!', 'success');
                    setCastForm({ ...castForm, artist_name: '', role_name: '' });
                    loadOverview();
                  } catch (err) { showToast(err.message, 'error'); }
                }}
                className="p-5 rounded-card bg-surface border border-line grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs"
              >
                <input required placeholder="Artist Name *" value={castForm.artist_name} onChange={(e) => setCastForm({ ...castForm, artist_name: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input required placeholder="Role / Character *" value={castForm.role_name} onChange={(e) => setCastForm({ ...castForm, role_name: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input placeholder="Category (Actor)" value={castForm.category} onChange={(e) => setCastForm({ ...castForm, category: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input type="number" placeholder="Agreed Fee ₹" value={castForm.agreed_fee} onChange={(e) => setCastForm({ ...castForm, agreed_fee: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input type="date" value={castForm.payment_due_date} onChange={(e) => setCastForm({ ...castForm, payment_due_date: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <Button type="submit" variant="primary">Add Cast</Button>
              </form>

              {payTarget && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await api.recordCastPayment(payTarget.id, { ...payForm, amount: Number(payForm.amount) });
                      showToast('Payment recorded!', 'success');
                      setPayTarget(null);
                      loadOverview();
                    } catch (err) { showToast(err.message, 'error'); }
                  }}
                  className="p-4 rounded-2xl bg-amber-50 border border-amber-300 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs items-center"
                >
                  <strong className="text-ink">Pay {payTarget.artist_name} (Bal: {formatCurrency(payTarget.remaining_balance)})</strong>
                  <input type="number" required placeholder="Amount ₹" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} className="px-3 py-2 rounded-xl bg-white border border-line" />
                  <input type="date" required value={payForm.payment_date} onChange={(e) => setPayForm({ ...payForm, payment_date: e.target.value })} className="px-3 py-2 rounded-xl bg-white border border-line" />
                  <input placeholder="Method / Ref ID" value={payForm.reference_id} onChange={(e) => setPayForm({ ...payForm, reference_id: e.target.value })} className="px-3 py-2 rounded-xl bg-white border border-line" />
                  <div className="flex gap-2">
                    <Button type="submit" variant="primary" size="sm">Confirm</Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setPayTarget(null)}>Cancel</Button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {cast.map((c) => (
                  <div key={c.id} className="p-4 rounded-2xl bg-surface border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <strong className="font-serif text-base text-ink">{c.artist_name}</strong>
                        <Badge variant="saffron" size="xs">{c.role_name}</Badge>
                        <Badge variant={c.payment_status === 'Fully Paid' ? 'success' : 'neutral'} size="xs">{c.payment_status}</Badge>
                      </div>
                      <p className="text-muted mt-1">
                        Agreed: <strong>{formatCurrency(c.agreed_fee)}</strong> • Paid: <strong>{formatCurrency(c.total_paid)}</strong> • Remaining: <strong className="text-accent-text">{formatCurrency(c.remaining_balance)}</strong>
                        {c.payment_history?.length > 0 && ` • ${c.payment_history.length} transaction(s)`}
                      </p>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => setPayTarget(c)}>Record Payment</Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SCHEDULES */}
          {activeTab === 'schedules' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!activeProdId) return showToast('Select a production first.', 'error');
                  try {
                    await api.createScheduleOps({ ...schedForm, production_id: activeProdId });
                    showToast('Shoot scheduled!', 'success');
                    loadOverview();
                  } catch (err) { showToast(err.message, 'error'); }
                }}
                className="p-5 rounded-card bg-surface border border-line grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs"
              >
                <input required placeholder="Artist Name *" value={schedForm.artist_name} onChange={(e) => setSchedForm({ ...schedForm, artist_name: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input required type="date" value={schedForm.shoot_date} onChange={(e) => setSchedForm({ ...schedForm, shoot_date: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input placeholder="Call Time (07:30)" value={schedForm.call_time} onChange={(e) => setSchedForm({ ...schedForm, call_time: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input placeholder="Location" value={schedForm.location} onChange={(e) => setSchedForm({ ...schedForm, location: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input placeholder="Scene # / Character" value={schedForm.scene_numbers} onChange={(e) => setSchedForm({ ...schedForm, scene_numbers: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <Button type="submit" variant="primary">Add Shoot</Button>
              </form>
              <div className="space-y-2.5">
                {schedules.map((s) => (
                  <div key={s.id} className="p-4 rounded-2xl bg-surface border border-line flex items-center justify-between text-xs">
                    <div>
                      <strong className="text-ink font-serif text-sm">{s.artist_name}</strong> • {s.shoot_date} (Call: {s.call_time})
                      <p className="text-muted">{s.location || 'TBD'} • Scenes: {s.scene_numbers || 'All'}</p>
                    </div>
                    <Badge variant="saffron" size="xs">{s.status}</Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* VENUES */}
          {activeTab === 'venues' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!activeProdId) return showToast('Select a production first.', 'error');
                  try {
                    await api.createVenueOps({ ...venueForm, production_id: activeProdId, total_cost: Number(venueForm.total_cost), advance_paid: Number(venueForm.advance_paid) });
                    showToast('Venue booking saved!', 'success');
                    loadOverview();
                  } catch (err) { showToast(err.message, 'error'); }
                }}
                className="p-5 rounded-card bg-surface border border-line grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs"
              >
                <input required placeholder="Venue Name *" value={venueForm.name} onChange={(e) => setVenueForm({ ...venueForm, name: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input type="date" value={venueForm.booking_start_date} onChange={(e) => setVenueForm({ ...venueForm, booking_start_date: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input type="date" value={venueForm.booking_end_date} onChange={(e) => setVenueForm({ ...venueForm, booking_end_date: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input type="number" placeholder="Total Cost ₹" value={venueForm.total_cost} onChange={(e) => setVenueForm({ ...venueForm, total_cost: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input type="number" placeholder="Advance ₹" value={venueForm.advance_paid} onChange={(e) => setVenueForm({ ...venueForm, advance_paid: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <Button type="submit" variant="primary">Book Venue</Button>
              </form>
              <div className="space-y-2.5">
                {venues.map((v) => (
                  <div key={v.id} className="p-4 rounded-2xl bg-surface border border-line flex items-center justify-between text-xs">
                    <div>
                      <strong className="text-ink font-serif text-sm">{v.name}</strong> ({v.venue_type})
                      <p className="text-muted">{v.booking_start_date} → {v.booking_end_date} • Cost: {formatCurrency(v.total_cost)} • Paid: {formatCurrency(v.advance_paid)} • Bal: {formatCurrency(v.remaining_payment)}</p>
                    </div>
                    <Badge variant={v.booking_status === 'Confirmed' ? 'success' : 'accent'} size="xs">{v.booking_status}</Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* FINANCES */}
          {activeTab === 'finances' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!activeProdId) return showToast('Select a production first.', 'error');
                  try {
                    await api.addExpenseOps({ ...expForm, production_id: activeProdId, amount: Number(expForm.amount) });
                    showToast('Expense recorded!', 'success');
                    setExpForm({ ...expForm, description: '' });
                    loadOverview();
                  } catch (err) { showToast(err.message, 'error'); }
                }}
                className="p-5 rounded-card bg-surface border border-line grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs"
              >
                <select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line">
                  {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
                <input required placeholder="Description *" value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input required type="number" placeholder="Amount ₹" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input required type="date" value={expForm.payment_date} onChange={(e) => setExpForm({ ...expForm, payment_date: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input placeholder="Paid To" value={expForm.paid_to} onChange={(e) => setExpForm({ ...expForm, paid_to: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <Button type="submit" variant="primary">Add Expense</Button>
              </form>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-5 rounded-card bg-surface border border-line space-y-2.5">
                  <h3 className="font-serif text-lg font-bold text-ink">Expense Distribution</h3>
                  {(overview?.expense_by_category || []).map((row) => (
                    <div key={row.category} className="text-xs space-y-1">
                      <div className="flex justify-between"><span>{row.category}</span><strong>{formatCurrency(row.amount)}</strong></div>
                      <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
                        <div className="h-full bg-accent" style={{ width: `${Math.min(100, (row.amount / Math.max(1, summary.total_production_expenses)) * 100)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-5 rounded-card bg-surface border border-line space-y-2.5 max-h-96 overflow-y-auto">
                  <h3 className="font-serif text-lg font-bold text-ink">Recent Transactions ({expenses.length})</h3>
                  {expenses.map((ex) => (
                    <div key={ex.id} className="p-3 rounded-xl bg-surface-2 border border-line flex justify-between text-xs">
                      <div>
                        <strong className="text-ink">{ex.description}</strong>
                        <div className="text-muted">{ex.category} • {ex.payment_date} • {ex.paid_to || 'Vendor'}</div>
                      </div>
                      <strong className="text-ink tabular-nums">{formatCurrency(ex.amount)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* CREW */}
          {activeTab === 'crew' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!activeProdId) return showToast('Select a production first.', 'error');
                  try {
                    await api.addCrewOps({ ...crewForm, production_id: activeProdId, agreed_fee: Number(crewForm.agreed_fee), amount_paid: Number(crewForm.amount_paid) });
                    showToast('Crew member added!', 'success');
                    setCrewForm({ ...crewForm, name: '' });
                    loadOverview();
                  } catch (err) { showToast(err.message, 'error'); }
                }}
                className="p-5 rounded-card bg-surface border border-line grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs"
              >
                <input required placeholder="Crew Name *" value={crewForm.name} onChange={(e) => setCrewForm({ ...crewForm, name: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input placeholder="Role (DOP, Sound, Makeup...)" value={crewForm.role} onChange={(e) => setCrewForm({ ...crewForm, role: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input type="number" placeholder="Agreed Fee ₹" value={crewForm.agreed_fee} onChange={(e) => setCrewForm({ ...crewForm, agreed_fee: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input type="number" placeholder="Paid ₹" value={crewForm.amount_paid} onChange={(e) => setCrewForm({ ...crewForm, amount_paid: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <Button type="submit" variant="primary">Add Crew</Button>
              </form>
              {crew.map((cr) => (
                <div key={cr.id} className="p-4 rounded-2xl bg-surface border border-line flex justify-between text-xs">
                  <div><strong className="font-serif text-sm text-ink">{cr.name}</strong> ({cr.role})</div>
                  <div>Fee: {formatCurrency(cr.agreed_fee)} • Paid: {formatCurrency(cr.amount_paid)} • Bal: {formatCurrency(cr.remaining_balance)}</div>
                </div>
              ))}
            </div>
          )}

          {/* TASKS */}
          {activeTab === 'tasks' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!activeProdId) return showToast('Select a production first.', 'error');
                  try {
                    await api.addTaskOps({ ...taskForm, production_id: activeProdId });
                    showToast('Task added!', 'success');
                    setTaskForm({ ...taskForm, title: '' });
                    loadOverview();
                  } catch (err) { showToast(err.message, 'error'); }
                }}
                className="p-5 rounded-card bg-surface border border-line grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs"
              >
                <input required placeholder="Task Title *" value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input placeholder="Assigned To" value={taskForm.assigned_to} onChange={(e) => setTaskForm({ ...taskForm, assigned_to: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <select value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line">
                  {['Low', 'Medium', 'High', 'Urgent'].map((p) => <option key={p}>{p}</option>)}
                </select>
                <input type="date" value={taskForm.due_date} onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <Button type="submit" variant="primary">Add Task</Button>
              </form>
              {tasks.map((tk) => (
                <div key={tk.id} className="p-4 rounded-2xl bg-surface border border-line flex items-center justify-between text-xs">
                  <div>
                    <strong className="text-ink">{tk.title}</strong> • {tk.priority} • Due: {tk.due_date}
                  </div>
                  <Button
                    size="xs"
                    variant={tk.status === 'Completed' ? 'secondary' : 'primary'}
                    onClick={async () => {
                      await api.updateTaskStatusOps(tk.id, tk.status === 'Completed' ? 'Pending' : 'Completed');
                      loadOverview();
                    }}
                  >
                    {tk.status}
                  </Button>
                </div>
              ))}
            </div>
          )}

          {/* DOCUMENTS */}
          {activeTab === 'documents' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!activeProdId) return showToast('Select a production first.', 'error');
                  try {
                    await api.addDocumentOps({ ...docForm, production_id: activeProdId });
                    showToast('Document saved!', 'success');
                    setDocForm({ ...docForm, title: '', file_url: '' });
                    loadOverview();
                  } catch (err) { showToast(err.message, 'error'); }
                }}
                className="p-5 rounded-card bg-surface border border-line grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs"
              >
                <input required placeholder="Document Title *" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <select value={docForm.doc_type} onChange={(e) => setDocForm({ ...docForm, doc_type: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line">
                  {['Contract', 'Agreement', 'Receipt', 'Invoice', 'Permission', 'Call Sheet'].map((dt) => <option key={dt}>{dt}</option>)}
                </select>
                <input placeholder="Artist / Venue Name" value={docForm.entity_name} onChange={(e) => setDocForm({ ...docForm, entity_name: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <input placeholder="File URL" value={docForm.file_url} onChange={(e) => setDocForm({ ...docForm, file_url: e.target.value })} className="px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                <Button type="submit" variant="primary">Save Document</Button>
              </form>
              {documents.map((d) => (
                <div key={d.id} className="p-4 rounded-2xl bg-surface border border-line flex items-center justify-between text-xs">
                  <div><FileText className="w-4 h-4 inline mr-1.5 text-accent-text" /><strong>{d.title}</strong> ({d.doc_type}) • {d.entity_name}</div>
                  {d.file_url && <a href={d.file_url} target="_blank" rel="noreferrer" className="text-accent-text font-semibold hover:underline">Open</a>}
                </div>
              ))}
            </div>
          )}

          {/* REPORTS */}
          {activeTab === 'reports' && (
            <div className="p-6 rounded-card bg-surface border border-line space-y-4">
              <h3 className="font-serif text-xl font-bold text-ink">Export Production Reports (Excel / CSV)</h3>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="primary"
                  onClick={() => api.downloadAuthenticatedFile(`/production-ops/reports/export?report_type=artist_payments${selectedProdId ? `&production_id=${selectedProdId}` : ''}`, 'artist_payments_report.csv')}
                >
                  <Download className="w-4 h-4 mr-1.5" /> Artist-wise Payment Report (CSV)
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => api.downloadAuthenticatedFile(`/production-ops/reports/export?report_type=expenses${selectedProdId ? `&production_id=${selectedProdId}` : ''}`, 'production_expenses_report.csv')}
                >
                  <Download className="w-4 h-4 mr-1.5" /> Production Expense Report (CSV)
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
