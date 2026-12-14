import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { TranslatableText } from '../components/common/TranslatableText';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import {
  Megaphone,
  MapPin,
  Calendar,
  Sparkles,
  Plus,
  CheckCircle2,
  Users,
  X,
  Briefcase,
  Search,
} from 'lucide-react';

export const CastingCalls = () => {
  const { user, token } = useAuth();
  const { showToast } = useToast();
  const { t, translateLabel, formatNumber } = useLanguage();
  const navigate = useNavigate();

  const [calls, setCalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cityFilter, setCityFilter] = useState('All');
  const [profFilter, setProfFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  // Create modal (producer/admin)
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    project_title: '',
    role_title: '',
    profession: 'Actor',
    city: 'Pune',
    description: '',
    skills_required: '',
    languages_required: 'Marathi, Hindi',
    shoot_dates: '',
    budget: '',
    deadline: '',
  });
  const [savingCall, setSavingCall] = useState(false);

  // Apply modal (artist)
  const [applyCall, setApplyCall] = useState(null);
  const [myPortfolio, setMyPortfolio] = useState([]);
  const [selectedMediaUrls, setSelectedMediaUrls] = useState([]);
  const [applyNote, setApplyNote] = useState('');
  const [applying, setApplying] = useState(false);

  // Applicants drawer (producer only)
  const [applicantsCall, setApplicantsCall] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [loadingApplicants, setLoadingApplicants] = useState(false);

  const loadCalls = async () => {
    setLoading(true);
    try {
      const params = {};
      if (cityFilter !== 'All') params.city = cityFilter;
      if (profFilter !== 'All') params.profession = profFilter;
      if (searchTerm.trim()) params.search = searchTerm.trim();
      const res = await api.getCastingCalls(params);
      setCalls(res?.items || []);
    } catch (err) {
      showToast(err.message || t('castingCalls.loadError', 'Unable to load casting calls.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCalls();
  }, [cityFilter, profFilter]);

  const openApplyModal = async (call) => {
    if (!token || !user) {
      navigate('/login');
      return;
    }
    setApplyCall(call);
    setApplyNote('');
    setSelectedMediaUrls([]);
    try {
      const profile = await api.getMyProfile();
      setMyPortfolio(profile?.media || []);
    } catch (e) {
      setMyPortfolio([]);
    }
  };

  const handleApplySubmit = async (e) => {
    e.preventDefault();
    if (!applyNote.trim() || applyNote.trim().length < 5) {
      showToast(t('castingCalls.noteTooShort', 'Please write a short introduction note (at least 5 characters).'), 'error');
      return;
    }
    setApplying(true);
    try {
      await api.applyToCastingCall(applyCall.id, {
        note: applyNote.trim(),
        portfolio_media_urls: selectedMediaUrls,
      });
      showToast(t('castingCalls.applySuccess', { role: applyCall.role_title, defaultValue: `Applied for ${applyCall.role_title}!` }), 'success');
      setApplyCall(null);
      loadCalls();
    } catch (err) {
      showToast(err.message || t('castingCalls.applyFailed', 'Failed to submit application.'), 'error');
    } finally {
      setApplying(false);
    }
  };

  const handleCreateCall = async (e) => {
    e.preventDefault();
    setSavingCall(true);
    try {
      await api.createCastingCall({
        project_title: createForm.project_title,
        role_title: createForm.role_title,
        profession: createForm.profession,
        city: createForm.city,
        description: createForm.description,
        skills_required: createForm.skills_required.split(',').map((s) => s.trim()).filter(Boolean),
        languages_required: createForm.languages_required.split(',').map((s) => s.trim()).filter(Boolean),
        shoot_dates: createForm.shoot_dates,
        budget: createForm.budget,
        deadline: createForm.deadline || null,
      });
      showToast(t('castingCalls.publishSuccess', 'Casting call published to the board!'), 'success');
      setCreateOpen(false);
      setCreateForm({
        project_title: '',
        role_title: '',
        profession: 'Actor',
        city: 'Pune',
        description: '',
        skills_required: '',
        languages_required: 'Marathi, Hindi',
        shoot_dates: '',
        budget: '',
        deadline: '',
      });
      loadCalls();
    } catch (err) {
      showToast(err.message || t('castingCalls.publishFailed', 'Failed to publish casting call.'), 'error');
    } finally {
      setSavingCall(false);
    }
  };

  const openApplicants = async (call) => {
    setApplicantsCall(call);
    setLoadingApplicants(true);
    try {
      const res = await api.getCastingCallApplicants(call.id);
      setApplicants(res?.items || []);
    } catch (err) {
      showToast(err.message || t('castingCalls.applicantsLoadError', 'Unable to load applicants.'), 'error');
      setApplicantsCall(null);
    } finally {
      setLoadingApplicants(false);
    }
  };

  const handleShortlistApplicant = async (appId) => {
    try {
      const res = await api.shortlistCastingApplicant(applicantsCall.id, appId);
      showToast(t('castingCalls.shortlistSuccess', 'Candidate added to role Kanban shortlist!'), 'success');
      openApplicants(applicantsCall);
      if (res?.project_id && res?.role_id) {
        // optional direct link shown in toast/UI
      }
    } catch (err) {
      showToast(err.message || t('castingCalls.shortlistFailed', 'Could not shortlist applicant.'), 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 sm:p-8 rounded-card bg-surface border border-line shadow-warm">
        <div>
          <Badge variant="saffron" size="xs" className="mb-2">
            <Megaphone className="w-3 h-3 mr-1" /> {t('castingCalls.boardBadge', 'Live Casting Calls Board')}
          </Badge>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink">
            {t('castingCalls.headingPrefix', 'Active Regional')} <span className="text-accent-text italic">{t('castingCalls.headingHighlight', 'Role Calls')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-1">
            {user?.role === 'artist'
              ? t('castingCalls.artistSubtitle', 'Matched against your profile skills & languages. Applicants remain completely private.')
              : t('castingCalls.producerSubtitle', 'Post structured role requirements and shortlist applicants straight into your Kanban pipeline.')}
          </p>
        </div>

        {(user?.role === 'producer' || user?.role === 'admin') && (
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4 mr-1.5" /> {t('castingCalls.postCall', 'Post Casting Call')}
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 p-4 rounded-2xl bg-surface border border-line shadow-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadCalls()}
            placeholder={t('castingCalls.searchPlaceholder', 'Search roles, skills, or production title...')}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface-2 border border-line text-sm text-ink focus:outline-none focus:border-accent"
          />
        </div>
        <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-surface-2 border border-line text-xs font-semibold">
          <option value="All">{t('castingCalls.allHubs', 'All Hubs')}</option>
          <option value="Pune">{translateLabel('Pune')}</option>
          <option value="Mumbai">{translateLabel('Mumbai')}</option>
          <option value="Kolhapur">{translateLabel('Kolhapur')}</option>
          <option value="Nashik">{translateLabel('Nashik')}</option>
        </select>
        <select value={profFilter} onChange={(e) => setProfFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-surface-2 border border-line text-xs font-semibold">
          <option value="All">{t('castingCalls.allCrafts', 'All Crafts')}</option>
          <option value="Actor">{translateLabel('Actor')}</option>
          <option value="Cinematographer">{translateLabel('Cinematographer')}</option>
          <option value="Singer">{translateLabel('Singer')}</option>
          <option value="Dancer">{translateLabel('Dancer')}</option>
          <option value="Writer">{translateLabel('Writer')}</option>
        </select>
        <Button variant="secondary" size="sm" onClick={loadCalls}>{t('common.filter', 'Filter')}</Button>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-56 rounded-card bg-surface-2 border border-line animate-pulse" />
          ))}
        </div>
      ) : calls.length === 0 ? (
        <div className="p-12 text-center rounded-card bg-surface border border-dashed border-line">
          <p className="font-serif text-lg text-ink">{t('castingCalls.emptyTitle', 'No matching casting calls open right now.')}</p>
          <p className="text-xs text-muted mt-1">{t('castingCalls.emptyHint', 'Try widening your city or craft filters.')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {calls.map((c) => {
            const isOwner = user && (user.role === 'admin' || String(c.producer_id) === String(user.id));
            return (
              <div key={c.id} className="p-6 rounded-card bg-surface border border-line shadow-warm hover:border-accent transition-all flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <Badge variant="saffron" size="xs">{translateLabel(c.profession)}</Badge>
                        <Badge variant="neutral" size="xs">
                          <MapPin className="w-3 h-3 mr-1 text-accent-text" /> {translateLabel(c.city)}
                        </Badge>
                        {c.is_sample && <Badge variant="neutral" size="xs">{t('common.sampleListing', 'Sample listing')}</Badge>}
                      </div>
                      <h3 className="font-serif text-xl font-bold text-ink">{c.role_title}</h3>
                      <p className="text-xs font-semibold text-accent-text">{c.project_title} • {c.producer_name}</p>
                    </div>

                    {user?.role === 'artist' && c.match_score !== undefined && (
                      <div className="text-center px-3 py-1.5 rounded-xl bg-surface-2 border border-line flex-shrink-0">
                        <div className="font-serif font-bold text-lg text-accent-text tabular-nums">{formatNumber(c.match_score)}%</div>
                        <div className="text-[10px] uppercase text-muted font-semibold">{t('castingCalls.matchLabel', 'Match')}</div>
                      </div>
                    )}
                  </div>

                  <TranslatableText text={c.description} className="text-xs text-muted leading-relaxed" />

                  {c.skills_required?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {c.skills_required.map((sk) => (
                        <span key={sk} className="text-[11px] px-2 py-0.5 rounded-full bg-surface-2 border border-line text-ink font-medium">{translateLabel(sk)}</span>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 text-[11px] text-muted pt-2 border-t border-line/60">
                    <div><strong className="text-ink">{t('castingCalls.datesLabel', 'Dates:')}</strong> {c.shoot_dates || t('castingCalls.tbd', 'TBD')}</div>
                    <div><strong className="text-ink">{t('castingCalls.budgetLabel', 'Budget:')}</strong> {c.budget || t('castingCalls.standardUnionScale', 'Standard Union Scale')}</div>
                  </div>

                  {user?.role === 'artist' && c.missing_skills?.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-900 flex items-center justify-between gap-2">
                      <span>{t('castingCalls.missingSkills', 'Missing skills:')} <strong>{c.missing_skills.map((s) => translateLabel(s)).join(', ')}</strong></span>
                      <Link to="/dashboard/artist" className="text-accent-text font-bold underline flex-shrink-0">{t('castingCalls.trainWithCoach', 'Train with AI Coach')}</Link>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-line">
                  <span className="text-[11px] text-muted flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-accent-text" />
                    {t('castingCalls.deadlineLabel', 'Deadline:')} {c.deadline || t('castingCalls.rolling', 'Rolling')}
                  </span>

                  {user?.role === 'artist' && (
                    c.has_applied ? (
                      <Badge variant="success" size="sm"><CheckCircle2 className="w-3.5 h-3.5 mr-1" /> {t('castingCalls.applied', 'Applied')}</Badge>
                    ) : (
                      <Button variant="primary" size="sm" onClick={() => openApplyModal(c)}>
                        {t('castingCalls.applyWithPortfolio', 'Apply with Portfolio')}
                      </Button>
                    )
                  )}

                  {isOwner && (
                    <Button variant="secondary" size="sm" onClick={() => openApplicants(c)}>
                      <Users className="w-3.5 h-3.5 mr-1.5" /> {t('castingCalls.viewApplicants', { count: formatNumber(c.applicants_count || 0), defaultValue: `View Applicants (${c.applicants_count || 0})` })}
                    </Button>
                  )}

                  {!user && (
                    <Link to="/login">
                      <Button variant="outline" size="sm">{t('castingCalls.signInToApply', 'Sign In to Apply')}</Button>
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* APPLY MODAL (ARTIST) */}
      {applyCall && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-surface border border-line rounded-3xl shadow-warm-hover p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h3 className="font-serif text-xl font-bold text-ink">{t('castingCalls.applyTitle', { role: applyCall.role_title, defaultValue: `Apply: ${applyCall.role_title}` })}</h3>
                <p className="text-xs text-muted">{applyCall.project_title}</p>
              </div>
              <button onClick={() => setApplyCall(null)} aria-label={t('common.close', 'Close')} className="p-1.5 rounded-lg hover:bg-bg text-muted"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleApplySubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">{t('castingCalls.directorsNoteLabel', "Director's Note *")}</label>
                <textarea
                  rows={3}
                  value={applyNote}
                  onChange={(e) => setApplyNote(e.target.value)}
                  placeholder={t('castingCalls.directorsNotePlaceholder', 'Share your relevant credits, dialect comfort, and dates...')}
                  className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line text-sm text-ink"
                  required
                />
              </div>

              {myPortfolio.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">{t('castingCalls.attachPortfolio', 'Attach Portfolio Items')}</label>
                  <div className="grid grid-cols-3 gap-2 max-h-40 overflow-y-auto">
                    {myPortfolio.map((m, idx) => {
                      const checked = selectedMediaUrls.includes(m.url);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setSelectedMediaUrls((prev) =>
                              checked ? prev.filter((u) => u !== m.url) : [...prev, m.url]
                            );
                          }}
                          className={`p-1.5 rounded-xl border text-left text-[10px] cursor-pointer ${
                            checked ? 'border-accent bg-accent/15 font-bold' : 'border-line bg-surface-2'
                          }`}
                        >
                          {m.type === 'image' ? (
                            <img src={m.url} alt="" className="w-full h-14 object-cover rounded-lg mb-1" />
                          ) : (
                            <div className="w-full h-14 rounded-lg bg-surface flex items-center justify-center mb-1 text-accent-text">{m.type}</div>
                          )}
                          <div className="truncate">{m.title || t('castingCalls.itemNumber', { num: idx + 1, defaultValue: `Item ${idx + 1}` })}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-line">
                <Button type="button" variant="ghost" onClick={() => setApplyCall(null)}>{t('common.cancel', 'Cancel')}</Button>
                <Button type="submit" variant="primary" disabled={applying}>{applying ? t('castingCalls.submitting', 'Submitting...') : t('castingCalls.submitApplication', 'Submit Application')}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE MODAL (PRODUCER) */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-surface border border-line rounded-3xl shadow-warm-hover p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="font-serif text-xl font-bold text-ink">{t('castingCalls.createModalTitle', 'Post New Casting Call')}</h3>
              <button onClick={() => setCreateOpen(false)} aria-label={t('common.close', 'Close')} className="p-1.5 rounded-lg hover:bg-bg text-muted"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateCall} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-ink mb-1">{t('castingCalls.productionLabel', 'Production / Project *')}</label>
                  <input required type="text" value={createForm.project_title} onChange={(e) => setCreateForm({ ...createForm, project_title: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                </div>
                <div>
                  <label className="block font-semibold text-ink mb-1">{t('castingCalls.roleTitleLabel', 'Role Title *')}</label>
                  <input required type="text" value={createForm.role_title} onChange={(e) => setCreateForm({ ...createForm, role_title: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-ink mb-1">{t('castingCalls.disciplineLabel', 'Discipline')}</label>
                  <select value={createForm.profession} onChange={(e) => setCreateForm({ ...createForm, profession: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line">
                    <option value="Actor">{translateLabel('Actor')}</option>
                    <option value="Cinematographer">{translateLabel('Cinematographer')}</option>
                    <option value="Singer">{translateLabel('Singer')}</option>
                    <option value="Dancer">{translateLabel('Dancer')}</option>
                    <option value="Writer">{translateLabel('Writer')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-ink mb-1">{t('castingCalls.cityHubLabel', 'City Hub')}</label>
                  <select value={createForm.city} onChange={(e) => setCreateForm({ ...createForm, city: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line">
                    <option value="Pune">{translateLabel('Pune')}</option>
                    <option value="Mumbai">{translateLabel('Mumbai')}</option>
                    <option value="Kolhapur">{translateLabel('Kolhapur')}</option>
                    <option value="Nashik">{translateLabel('Nashik')}</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-ink mb-1">{t('castingCalls.roleDescriptionLabel', 'Role Description *')}</label>
                <textarea required minLength={10} rows={3} value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
              </div>
              <div>
                <label className="block font-semibold text-ink mb-1">{t('castingCalls.requiredSkillsLabel', 'Required Skills (comma-separated)')}</label>
                <input type="text" value={createForm.skills_required} onChange={(e) => setCreateForm({ ...createForm, skills_required: e.target.value })} placeholder={t('castingCalls.requiredSkillsPlaceholder', 'Marathi Diction, Lavani Dance, Improvisation')} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-ink mb-1">{t('castingCalls.languagesLabel', 'Languages')}</label>
                  <input type="text" value={createForm.languages_required} onChange={(e) => setCreateForm({ ...createForm, languages_required: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                </div>
                <div>
                  <label className="block font-semibold text-ink mb-1">{t('castingCalls.shootDatesLabel', 'Shoot Dates')}</label>
                  <input type="text" value={createForm.shoot_dates} onChange={(e) => setCreateForm({ ...createForm, shoot_dates: e.target.value })} placeholder={t('castingCalls.shootDatesPlaceholder', 'Feb 2027')} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                </div>
                <div>
                  <label className="block font-semibold text-ink mb-1">{t('castingCalls.budgetFieldLabel', 'Budget')}</label>
                  <input type="text" value={createForm.budget} onChange={(e) => setCreateForm({ ...createForm, budget: e.target.value })} placeholder={t('castingCalls.budgetPlaceholder', '₹25,000/day')} className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-line">
                <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>{t('common.cancel', 'Cancel')}</Button>
                <Button type="submit" variant="primary" disabled={savingCall}>{savingCall ? t('castingCalls.publishing', 'Publishing...') : t('castingCalls.publishCall', 'Publish Call')}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* APPLICANTS MODAL (PRODUCER ONLY) */}
      {applicantsCall && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-surface border border-line rounded-3xl shadow-warm-hover p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h3 className="font-serif text-xl font-bold text-ink">{t('castingCalls.applicantsTitle', { role: applicantsCall.role_title, defaultValue: `Applicants — ${applicantsCall.role_title}` })}</h3>
                <p className="text-xs text-muted">{t('castingCalls.applicantsHint', 'Move promising candidates directly into your Casting Kanban.')}</p>
              </div>
              <button onClick={() => setApplicantsCall(null)} aria-label={t('common.close', 'Close')} className="p-1.5 rounded-lg hover:bg-bg text-muted"><X className="w-4 h-4" /></button>
            </div>
            {loadingApplicants ? (
              <p className="text-xs text-muted py-6 text-center">{t('castingCalls.loadingApplicants', 'Loading applicants...')}</p>
            ) : applicants.length === 0 ? (
              <p className="text-xs text-muted py-6 text-center">{t('castingCalls.noApplicants', 'No applications received yet.')}</p>
            ) : (
              <div className="space-y-3">
                {applicants.map((app) => (
                  <div key={app.id} className="p-4 rounded-2xl bg-surface-2 border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Link to={`/artists/${app.artist_profile_id}`} className="font-serif font-bold text-base text-ink hover:text-accent-text">
                          {app.artist_name}
                        </Link>
                        <Badge variant="saffron" size="xs">{t('castingCalls.matchPercent', { score: formatNumber(app.match_score), defaultValue: `${app.match_score}% Match` })}</Badge>
                        <Badge variant={app.status === 'shortlisted' ? 'success' : 'neutral'} size="xs">{translateLabel(app.status)}</Badge>
                      </div>
                      <p className="text-xs text-muted">{(app.artist_professions || []).map((p) => translateLabel(p)).join(', ')} • {translateLabel(app.artist_city)}</p>
                      <p className="text-xs text-ink italic">"{app.note}"</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Button variant="primary" size="sm" onClick={() => handleShortlistApplicant(app.id)}>
                        {app.status === 'shortlisted' ? t('castingCalls.inKanban', 'In Kanban') : t('castingCalls.shortlistToKanban', 'Shortlist to Kanban')}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
