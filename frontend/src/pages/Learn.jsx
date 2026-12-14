import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import {
  GraduationCap,
  Search,
  MapPin,
  Star,
  Bookmark,
  Video,
  Globe,
  Sparkles,
  IndianRupee,
  Clock,
  CheckCircle2,
} from 'lucide-react';

const MODE_OPTIONS = ['All', 'online', 'offline', 'hybrid'];
const CITY_OPTIONS = ['All', 'Pune', 'Mumbai', 'Kolhapur', 'Nashik', 'Nagpur', 'Thane'];

export const Learn = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, translateLabel, formatNumber, formatCurrency } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [categories, setCategories] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [city, setCity] = useState(searchParams.get('city') || 'All');
  const [mode, setMode] = useState(searchParams.get('mode') || 'All');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [maxFee, setMaxFee] = useState(searchParams.get('max_fee') || '');

  useEffect(() => {
    api.getTeacherCategories()
      .then((res) => setCategories(res.categories || []))
      .catch(() => {});
  }, []);

  const fetchTeachers = async (overrides = {}) => {
    setLoading(true);
    setError(null);
    const activeCat = overrides.category !== undefined ? overrides.category : category;
    const activeCity = overrides.city !== undefined ? overrides.city : city;
    const activeMode = overrides.mode !== undefined ? overrides.mode : mode;
    const activeSearch = overrides.search !== undefined ? overrides.search : search;
    const activeFee = overrides.maxFee !== undefined ? overrides.maxFee : maxFee;

    const params = {};
    if (activeCat && activeCat !== 'All') params.category = activeCat;
    if (activeCity && activeCity !== 'All') params.city = activeCity;
    if (activeMode && activeMode !== 'All') params.mode = activeMode;
    if (activeSearch.trim()) params.search = activeSearch.trim();
    if (activeFee && !Number.isNaN(Number(activeFee))) params.max_fee = Number(activeFee);

    const nextParams = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => nextParams.set(k, String(v)));
    setSearchParams(nextParams, { replace: true });

    try {
      const res = await api.getTeachers(params);
      setTeachers(res.items || []);
    } catch (err) {
      setError(err.message || t('learn.loadError', 'Unable to load teachers directory.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, [category, city, mode]);

  const handleToggleSave = async (e, teacherId) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      showToast(t('learn.signInToSave', 'Please sign in to save mentors.'), 'info');
      return;
    }
    try {
      const res = await api.toggleSaveTeacher(teacherId);
      setTeachers((prev) =>
        prev.map((item) => (item.id === teacherId ? { ...item, is_saved: res.saved } : item))
      );
      showToast(res.saved ? t('learn.mentorSaved', 'Mentor saved to your shortlist.') : t('learn.mentorRemoved', 'Mentor removed from saved.'), 'success');
    } catch (err) {
      showToast(err.message || t('learn.saveFailed', 'Could not update saved status.'), 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-20">
      {/* Header Band */}
      <section className="border-b border-[var(--line)] bg-[var(--surface)]/75 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-xs font-medium text-[var(--accent-text)] mb-3">
                <GraduationCap className="w-3.5 h-3.5" />
                <span>{t('learn.heroTagline', 'कला प्रशिक्षण • Maharashtra Craft Academy')}</span>
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[var(--ink)] tracking-tight">
                {t('learn.headingPrefix', 'Learn & Skills')} <span className="italic text-[var(--accent-text)]">{t('learn.headingHighlight', 'Mentors')}</span>
              </h1>
              <p className="mt-2 text-[var(--muted)] max-w-2xl text-sm sm:text-base">
                {t('learn.subtitle', 'Train with verified gurus, theatre coaches, diction specialists, stunt coordinators, and screen acting mentors across Maharashtra.')}
              </p>
            </div>

            {user?.role === 'teacher' && (
              <Link to="/dashboard/teacher">
                <Button variant="primary" size="md">{t('learn.manageClasses', 'Manage My Classes & Batches')}</Button>
              </Link>
            )}
          </div>

          {/* Search + Filters */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchTeachers();
            }}
            className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-[var(--surface)] p-4 rounded-[20px] border border-[var(--line)] shadow-sm"
          >
            <div className="lg:col-span-2 relative">
              <Search className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('learn.searchPlaceholder', 'Search Lavani, diction, stage acting, mentor name...')}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-text)]"
              />
            </div>

            <select
              aria-label={t('learn.cityFilterAria', 'City filter')}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-text)]"
            >
              {CITY_OPTIONS.map((c) => (
                <option key={c} value={c}>{c === 'All' ? t('common.allCities', 'All Cities') : translateLabel(c)}</option>
              ))}
            </select>

            <select
              aria-label={t('learn.modeFilterAria', 'Mode filter')}
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm text-[var(--ink)] capitalize focus:outline-none focus:ring-2 focus:ring-[var(--accent-text)]"
            >
              {MODE_OPTIONS.map((m) => (
                <option key={m} value={m}>{m === 'All' ? t('learn.allModes', 'All Modes') : translateLabel(m)}</option>
              ))}
            </select>

            <div className="flex gap-2">
              <input
                type="number"
                min="0"
                step="500"
                value={maxFee}
                onChange={(e) => setMaxFee(e.target.value)}
                placeholder={t('learn.maxFeePlaceholder', 'Max ₹/mo')}
                aria-label={t('learn.maxFeeAria', 'Maximum monthly fee')}
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-text)]"
              />
              <Button type="submit" variant="primary" size="md">{t('common.filter', 'Filter')}</Button>
            </div>
          </form>

          {/* Category Pills */}
          <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {['All', ...categories].map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-[var(--maroon)] text-[var(--maroon-ink)] border-[var(--maroon)]'
                      : 'bg-[var(--surface)] text-[var(--muted)] border-[var(--line)] hover:border-[var(--accent-text)] hover:text-[var(--ink)]'
                  }`}
                >
                  {cat === 'All' ? t('common.all', 'All') : translateLabel(cat)}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-80 rounded-[20px] bg-[var(--surface)] border border-[var(--line)] p-5 animate-pulse flex flex-col justify-between"
              >
                <div className="flex gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-[var(--surface-2)]" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-4 w-2/3 bg-[var(--surface-2)] rounded" />
                    <div className="h-3 w-1/2 bg-[var(--surface-2)] rounded" />
                  </div>
                </div>
                <div className="h-20 bg-[var(--surface-2)] rounded-xl" />
                <div className="h-9 bg-[var(--surface-2)] rounded-xl" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-10 text-center">
            <p className="text-[var(--ink)] font-medium mb-2">{error}</p>
            <Button variant="primary" onClick={() => fetchTeachers()}>{t('common.retry', 'Retry')}</Button>
          </div>
        ) : teachers.length === 0 ? (
          <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-12 text-center">
            <GraduationCap className="w-10 h-10 text-[var(--accent-text)] mx-auto mb-3" />
            <h2 className="font-serif text-xl font-semibold text-[var(--ink)]">{t('learn.emptyTitle', 'No mentors match those filters')}</h2>
            <p className="text-sm text-[var(--muted)] mt-1 mb-5">
              {t('learn.emptyHint', 'Try clearing your city, mode, or maximum fee filter to discover all verified instructors.')}
            </p>
            <Button
              variant="secondary"
              onClick={() => {
                setCategory('All');
                setCity('All');
                setMode('All');
                setSearch('');
                setMaxFee('');
                fetchTeachers({ category: 'All', city: 'All', mode: 'All', search: '', maxFee: '' });
              }}
            >
              {t('learn.resetFilters', 'Reset All Filters')}
            </Button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-5 text-sm text-[var(--muted)]">
              <span>{t('learn.showingPrefix', 'Showing')} <strong className="text-[var(--ink)] font-serif tabular-nums">{formatNumber(teachers.length)}</strong> {t('learn.showingSuffix', 'mentors & academies')}</span>
              {user?.role === 'artist' && (
                <Link to="/dashboard/artist" className="text-[var(--accent-text)] hover:underline inline-flex items-center gap-1 font-medium">
                  <Sparkles className="w-3.5 h-3.5" /> {t('learn.tryCoach', 'Try AI Skill-Gap Coach in Studio')}
                </Link>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {teachers.map((teacher) => (
                <Link
                  key={teacher.id}
                  to={`/learn/${teacher.id}`}
                  className="group bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-5 shadow-sm hover:-translate-y-1 hover:border-[var(--accent-text)] hover:shadow-lg transition-all duration-200 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        {teacher.avatar ? (
                          <img
                            src={teacher.avatar}
                            alt={teacher.name}
                            className="w-16 h-16 rounded-2xl object-cover border border-[var(--line)]"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-2xl bg-[var(--maroon)] text-[var(--maroon-ink)] flex items-center justify-center font-serif text-xl font-semibold">
                            {(teacher.name || 'M').slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {teacher.is_featured && (
                              <Badge variant="accent">{t('learn.featuredMentor', 'Featured Mentor')}</Badge>
                            )}
                            {teacher.is_sample && (
                              <Badge variant="default">{t('learn.sampleBadge', 'Sample')}</Badge>
                            )}
                          </div>
                          <h2 className="font-serif text-lg font-semibold text-[var(--ink)] group-hover:text-[var(--accent-text)] transition-colors mt-0.5">
                            {teacher.name}
                          </h2>
                          <p className="text-xs font-medium text-[var(--accent-text)]">{translateLabel(teacher.category)}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleToggleSave(e, teacher.id)}
                        aria-label={t('learn.saveAria', { name: teacher.name, defaultValue: `Save ${teacher.name}` })}
                        className={`p-2 rounded-full border transition-colors ${
                          teacher.is_saved
                            ? 'bg-[var(--accent)]/20 border-[var(--accent-text)] text-[var(--accent-text)]'
                            : 'border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        <Bookmark className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="mt-3.5 text-sm text-[var(--muted)] line-clamp-2 leading-relaxed">
                      {teacher.bio}
                    </p>

                    <div className="mt-3.5 flex flex-wrap gap-1.5">
                      {(teacher.specialties || []).slice(0, 3).map((sp) => (
                        <span
                          key={sp}
                          className="text-[11px] px-2.5 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)]"
                        >
                          {translateLabel(sp)}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-[var(--line)] space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                        {translateLabel(teacher.city)} • <span className="capitalize">{translateLabel(teacher.mode)}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[var(--ink)] font-medium">
                        <Star className="w-3.5 h-3.5 text-[var(--accent)] fill-[var(--accent)]" />
                        {(teacher.rating || 4.8).toFixed(1)}
                        <span className="text-[var(--muted)]">({formatNumber(teacher.reviews_count || 0)})</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-serif text-base font-semibold text-[var(--ink)] tabular-nums">
                          {formatCurrency(teacher.fee_per_month || 0)}
                        </span>
                        <span className="text-xs text-[var(--muted)]"> {t('learn.perMonth', '/ month')}</span>
                      </div>
                      <span className="text-xs font-medium text-[var(--accent-text)] inline-flex items-center gap-1">
                        {t('learn.batchesView', { count: formatNumber((teacher.batches || []).length), defaultValue: `${(teacher.batches || []).length} Batches • View →` })}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Learn;
