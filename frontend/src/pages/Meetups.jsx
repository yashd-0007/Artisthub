import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import {
  Users,
  Calendar,
  MapPin,
  Download,
  ExternalLink,
  Plus,
  CheckCircle2,
  Repeat,
  X,
  KeyRound,
} from 'lucide-react';

export const Meetups = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, translateLabel, formatNumber, formatDateTime } = useLanguage();

  const [tab, setTab] = useState('community'); // 'community' | 'project'
  const [meetups, setMeetups] = useState([]);
  const [loading, setLoading] = useState(true);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [venues, setVenues] = useState([]);
  const [projects, setProjects] = useState([]);
  const [form, setForm] = useState({
    meetup_type: 'community',
    project_id: '',
    title: '',
    purpose: '',
    date_time: '',
    recurring_weekly: false,
    recurring_weekday: 'Saturday',
    recurring_end_date: '',
    venue_id: '',
    venue_name: '',
    address: '',
    city: 'Pune',
    agenda: '',
    dress_code: 'Smart Casual',
    max_capacity: 30,
  });
  const [saving, setSaving] = useState(false);

  // Check-in modal
  const [checkinMeetup, setCheckinMeetup] = useState(null);
  const [checkinCodeInput, setCheckinCodeInput] = useState('');

  const loadMeetups = async () => {
    setLoading(true);
    try {
      const res = await api.getMeetups({ meetup_type: tab });
      setMeetups(res?.items || []);
    } catch (err) {
      if (tab === 'project' && !user) {
        setMeetups([]);
      } else {
        showToast(err.message || t('meetups.loadError', 'Unable to load meetups.'), 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeetups();
  }, [tab, user?.id]);

  const openCreateModal = async () => {
    setForm((f) => ({
      ...f,
      meetup_type: user?.role === 'teacher' ? 'community' : tab,
    }));
    setCreateOpen(true);
    api.getVenues({ limit: 20 }).then((r) => setVenues(r?.items || [])).catch(() => {});
    if (user?.role === 'producer' || user?.role === 'admin') {
      api.getProjects().then((r) => setProjects(r || [])).catch(() => {});
    }
  };

  const handleVenuePick = (vid) => {
    const picked = venues.find((v) => v.id === vid);
    if (picked) {
      setForm({
        ...form,
        venue_id: picked.id,
        venue_name: picked.name,
        address: picked.address || picked.area || '',
        city: picked.city || 'Pune',
        latitude: picked.latitude,
        longitude: picked.longitude,
      });
    } else {
      setForm({ ...form, venue_id: '' });
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.createMeetup({
        ...form,
        max_capacity: Number(form.max_capacity) || 30,
      });
      showToast(t('meetups.scheduledSuccess', 'Meetup scheduled and invites sent!'), 'success');
      setCreateOpen(false);
      loadMeetups();
    } catch (err) {
      showToast(err.message || t('meetups.createFailed', 'Failed to create meetup.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRsvp = async (id, statusVal) => {
    if (!user) {
      showToast(t('meetups.signInRsvp', 'Sign in to RSVP to meetups.'), 'info');
      return;
    }
    try {
      await api.rsvpMeetup(id, statusVal);
      showToast(t('meetups.rsvpUpdated', { status: translateLabel(statusVal), defaultValue: `RSVP updated to '${statusVal}'!` }), 'success');
      loadMeetups();
    } catch (err) {
      showToast(err.message || t('meetups.rsvpFailed', 'RSVP failed.'), 'error');
    }
  };

  const handleCheckin = async (e) => {
    e.preventDefault();
    try {
      await api.checkinMeetup(checkinMeetup.id, checkinCodeInput.trim());
      showToast(t('meetups.checkedInSuccess', 'Attendance checked in!'), 'success');
      setCheckinMeetup(null);
      setCheckinCodeInput('');
      loadMeetups();
    } catch (err) {
      showToast(err.message || t('meetups.invalidCode', 'Invalid check-in code.'), 'error');
    }
  };

  const canCreate = user && ['producer', 'teacher', 'admin'].includes(user.role);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 sm:p-8 rounded-card bg-surface border border-line shadow-warm">
        <div>
          <Badge variant="saffron" size="xs" className="mb-2">
            <Users className="w-3 h-3 mr-1" /> {t('meetups.heroBadge', 'Weekly Creative Circles & Project Reads')}
          </Badge>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink">
            {t('meetups.headingPrefix', 'Maharashtra')} <span className="text-accent-text italic">{t('meetups.headingHighlight', 'Meetups')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-1">
            {t('meetups.subtitle', 'Public community workshops & open mics are cleanly separated from invite-only project table reads.')}
          </p>
        </div>

        {canCreate && (
          <Button variant="primary" onClick={openCreateModal}>
            <Plus className="w-4 h-4 mr-1.5" /> {t('meetups.createBtn', 'Create Meetup')}
          </Button>
        )}
      </div>

      {/* Type Tabs */}
      <div className="flex gap-2 p-1.5 rounded-2xl bg-surface border border-line w-fit">
        <button
          onClick={() => setTab('community')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition-all ${
            tab === 'community' ? 'bg-accent text-ink shadow-xs' : 'text-muted hover:text-ink'
          }`}
        >
          {t('meetups.publicTab', 'Public Community Meetups')}
        </button>
        {user && (
          <button
            onClick={() => setTab('project')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition-all ${
              tab === 'project' ? 'bg-accent text-ink shadow-xs' : 'text-muted hover:text-ink'
            }`}
          >
            {t('meetups.privateTab', 'Private Project Meetups')}
          </button>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((n) => <div key={n} className="h-64 rounded-card bg-surface-2 border border-line animate-pulse" />)}
        </div>
      ) : meetups.length === 0 ? (
        <div className="p-12 text-center rounded-card bg-surface border border-dashed border-line">
          <p className="font-serif text-lg text-ink">
            {tab === 'project' ? t('meetups.emptyPrivate', 'No private project meetups for you yet.') : t('meetups.emptyPublic', 'No community meetups scheduled yet.')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {meetups.map((m) => (
            <div key={m.id} className="p-6 rounded-card bg-surface border border-line shadow-warm space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={m.meetup_type === 'project' ? 'saffron' : 'pill'} size="xs">
                      {m.meetup_type === 'project' ? `${t('meetups.privateTag', 'Private')} • ${m.project_title || t('meetups.projectFallback', 'Project')}` : t('meetups.openCommunityTag', 'Open Community')}
                    </Badge>
                    {m.recurring_weekly && (
                      <Badge variant="neutral" size="xs">
                        <Repeat className="w-3 h-3 mr-1 text-accent-text" /> {t('meetups.weeklyTag', { day: translateLabel(m.recurring_weekday || 'Recurring'), defaultValue: `Weekly (${m.recurring_weekday || 'Recurring'})` })}
                      </Badge>
                    )}
                    {m.is_sample && <Badge variant="neutral" size="xs">{t('common.sampleListing', 'Sample listing')}</Badge>}
                  </div>
                  <Badge variant={m.status === 'cancelled' ? 'neutral' : 'success'} size="xs" className="capitalize">
                    {translateLabel(m.status)}
                  </Badge>
                </div>

                <div>
                  <h3 className="font-serif text-xl font-bold text-ink">{m.title}</h3>
                  <p className="text-xs text-accent-text font-medium">{m.purpose}</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-surface-2 border border-line/70 space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 text-ink font-semibold">
                    <Calendar className="w-3.5 h-3.5 text-accent-text" />
                    <span>{m.date_time ? formatDateTime(m.date_time) : t('castingCalls.tbd', 'TBD')}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-muted">
                    <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-accent-text" /> {m.venue_name}, {translateLabel(m.city)}</span>
                    {m.directions_url && (
                      <a href={m.directions_url} target="_blank" rel="noopener noreferrer" className="text-accent-text hover:underline inline-flex items-center gap-0.5 font-semibold">
                        {t('meetups.directions', 'Directions')} <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  {m.agenda && <p className="text-muted pt-1"><strong>{t('meetups.agendaLabel', 'Agenda:')}</strong> {m.agenda}</p>}
                  <p className="text-muted"><strong>{t('meetups.dressCodeLabel', 'Dress Code:')}</strong> {m.dress_code} • <strong>{t('meetups.capacityLabel', 'Capacity:')}</strong> {formatNumber(m.going_count)}/{formatNumber(m.max_capacity)}</p>
                </div>

                {/* Confirmed attendees: Name + Craft ONLY, NO profile links (strict artist privacy) */}
                {m.confirmed_attendees?.length > 0 && (
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block mb-1.5">
                      {t('meetups.confirmedAttendees', { count: formatNumber(m.going_count), defaultValue: `Confirmed Attendees (${m.going_count})` })}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {m.confirmed_attendees.map((att, idx) => (
                        <span key={idx} className="text-[11px] px-2.5 py-0.5 rounded-full bg-surface-2 border border-line text-ink">
                          {att.name} <span className="text-muted">({translateLabel(att.craft)})</span>
                          {att.checked_in && ' ✓'}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {m.checkin_code && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between">
                    <span>{t('meetups.hostCheckinCode', 'Host Check-in Code:')} <strong className="font-mono text-sm">{m.checkin_code}</strong></span>
                    {m.status === 'scheduled' && (
                      <button
                        type="button"
                        onClick={() => api.updateMeetupStatus(m.id, 'cancelled').then(loadMeetups)}
                        className="text-red-700 font-semibold hover:underline cursor-pointer"
                      >
                        {t('meetups.cancelMeetup', 'Cancel Meetup')}
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-line">
                <div className="flex items-center gap-1.5">
                  {['going', 'maybe', 'cant'].map((st) => (
                    <Button
                      key={st}
                      variant={m.my_rsvp === st ? 'primary' : 'outline'}
                      size="xs"
                      onClick={() => handleRsvp(m.id, st)}
                    >
                      {translateLabel(st)}
                    </Button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {user && !m.checked_in && m.status === 'scheduled' && (
                    <Button variant="secondary" size="xs" onClick={() => setCheckinMeetup(m)}>
                      <KeyRound className="w-3 h-3 mr-1" /> {t('meetups.checkIn', 'Check In')}
                    </Button>
                  )}
                  {m.checked_in && (
                    <Badge variant="success" size="xs"><CheckCircle2 className="w-3 h-3 mr-1" /> {t('meetups.checkedInBadge', 'Checked In')}</Badge>
                  )}
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => api.downloadAuthenticatedFile(`/meetups/${m.id}/ics`, `meetup_${m.id}.ics`)}
                  >
                    <Download className="w-3.5 h-3.5 mr-1" /> {t('common.icsFile', '.ics')}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE MEETUP MODAL */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-surface border border-line rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-warm-hover">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="font-serif text-xl font-bold text-ink">{t('meetups.scheduleTitle', 'Schedule Meetup')}</h3>
              <button onClick={() => setCreateOpen(false)} aria-label={t('common.close', 'Close')} className="p-1.5 rounded-lg text-muted"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-ink mb-1">{t('meetups.typeLabel', 'Type')}</label>
                  <select value={form.meetup_type} onChange={(e) => setForm({ ...form, meetup_type: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line">
                    <option value="community">{t('meetups.publicTab', 'Public Community Meetup')}</option>
                    {(user?.role === 'producer' || user?.role === 'admin') && (
                      <option value="project">{t('meetups.privateTab', 'Private Project Meetup')}</option>
                    )}
                  </select>
                </div>
                {form.meetup_type === 'project' && (
                  <div>
                    <label className="block font-semibold text-ink mb-1">{t('meetups.projectLabel', 'Project *')}</label>
                    <select required value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line">
                      <option value="">{t('meetups.selectProject', 'Select Project')}</option>
                      {projects.map((p) => <option key={p.id || p._id} value={p.id || p._id}>{p.title}</option>)}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-ink mb-1">{t('meetups.titleLabel', 'Title *')}</label>
                <input required type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
              </div>
              <div>
                <label className="block font-semibold text-ink mb-1">{t('meetups.purposeLabel', 'Purpose *')}</label>
                <input required type="text" value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-ink mb-1">{t('meetups.dateTimeLabel', 'Date & Time *')}</label>
                  <input required type="datetime-local" value={form.date_time} onChange={(e) => setForm({ ...form, date_time: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                </div>
                <div>
                  <label className="block font-semibold text-ink mb-1">{t('meetups.pickVenueLabel', 'Pick Directory Venue (Optional)')}</label>
                  <select value={form.venue_id} onChange={(e) => handleVenuePick(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line">
                    <option value="">{t('meetups.customSpotOption', '-- Or type custom cafe/spot --')}</option>
                    {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-ink mb-1">{t('meetups.venueNameLabel', 'Venue Name *')}</label>
                  <input required type="text" value={form.venue_name} onChange={(e) => setForm({ ...form, venue_name: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                </div>
                <div>
                  <label className="block font-semibold text-ink mb-1">{t('common.city', 'City')}</label>
                  <input type="text" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-ink mb-1">{t('meetups.agendaFieldLabel', 'Agenda / Notes')}</label>
                <textarea rows={2} value={form.agenda} onChange={(e) => setForm({ ...form, agenda: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.recurring_weekly} onChange={(e) => setForm({ ...form, recurring_weekly: e.target.checked })} />
                <span>{t('meetups.repeatWeekly', { day: translateLabel(form.recurring_weekday), defaultValue: `Repeat weekly on ${form.recurring_weekday}` })}</span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-line">
                <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>{t('common.cancel', 'Cancel')}</Button>
                <Button type="submit" variant="primary" disabled={saving}>{saving ? t('meetups.creating', 'Creating...') : t('meetups.createBtn', 'Create Meetup')}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CHECK-IN MODAL */}
      {checkinMeetup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm">
          <form onSubmit={handleCheckin} className="w-full max-w-sm bg-surface border border-line rounded-3xl p-6 space-y-4 shadow-warm-hover">
            <h3 className="font-serif text-lg font-bold text-ink">{t('meetups.checkinModalTitle', 'Enter Check-in Code')}</h3>
            <p className="text-xs text-muted">{t('meetups.checkinModalHint', { venue: checkinMeetup.venue_name, defaultValue: `Ask the organizer at ${checkinMeetup.venue_name} for the 6-character code.` })}</p>
            <input
              required
              type="text"
              value={checkinCodeInput}
              onChange={(e) => setCheckinCodeInput(e.target.value.toUpperCase())}
              placeholder={t('meetups.checkinCodePlaceholder', 'e.g. PUNE26')}
              className="w-full px-3 py-2.5 rounded-xl bg-surface-2 border border-line font-mono text-center text-base uppercase tracking-widest"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setCheckinMeetup(null)}>{t('common.cancel', 'Cancel')}</Button>
              <Button type="submit" variant="primary" size="sm">{t('meetups.verifyCheckin', 'Verify Check-in')}</Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
