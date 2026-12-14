import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { ArtistCard } from '../components/artist/ArtistCard';
import { CastingAssistantChat } from '../components/browse/CastingAssistantChat';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { ArtistCardSkeleton } from '../components/common/Skeleton';
import { 
  Sparkles, 
  ChevronLeft, 
  ChevronRight, 
  Users, 
  SlidersHorizontal,
  X,
  MessageSquare
} from 'lucide-react';
import api from '../services/api';

export const Discover = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t, formatNumber, translateLabel } = useLanguage();

  // Read initial criteria from URL query params
  const initialCriteria = useMemo(() => {
    const prof = searchParams.get('profession');
    const city = searchParams.get('city');
    const lang = searchParams.get('language');
    const gender = searchParams.get('gender');
    const avail = searchParams.get('availability');
    const exp = searchParams.get('experience_type');

    return {
      profession: prof && prof !== 'All' ? prof : null,
      gender: gender && gender !== 'All' ? gender : null,
      languages: lang && lang !== 'All' ? [lang] : [],
      locations: city && city !== 'All' ? [city] : [],
      experience_types: exp && exp !== 'All' ? [exp] : [],
      skills: [],
      availability: avail && avail !== 'All' ? avail : null,
      must_have: [
        ...(prof && prof !== 'All' ? [prof] : []),
        ...(lang && lang !== 'All' ? [lang] : []),
        ...(exp && exp !== 'All' ? [exp === 'theatre' ? 'Theatre Experience' : `${exp} credit`] : [])
      ],
      nice_to_have: [
        ...(city && city !== 'All' ? [city] : []),
        ...(gender && gender !== 'All' ? [`Gender: ${gender}`] : []),
        ...(avail && avail !== 'All' ? [avail] : [])
      ]
    };
  }, []);

  const [criteria, setCriteria] = useState(initialCriteria);
  const [artists, setArtists] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState(searchParams.get('sort_by') || 'completeness');
  const [page, setPage] = useState(parseInt(searchParams.get('page') || '1', 10));
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [comparisonModalData, setComparisonModalData] = useState(null);

  const limit = 9;

  // Sync criteria to URL query params
  const syncCriteriaToUrl = useCallback((crit, currentSort, currentPage) => {
    const params = new URLSearchParams();
    if (crit.profession) params.set('profession', crit.profession);
    if (crit.gender) params.set('gender', crit.gender);
    if (crit.languages && crit.languages.length > 0) params.set('language', crit.languages[0]);
    if (crit.locations && crit.locations.length > 0) params.set('city', crit.locations[0]);
    if (crit.experience_types && crit.experience_types.length > 0) params.set('experience_type', crit.experience_types[0]);
    if (crit.availability) params.set('availability', crit.availability);
    if (currentSort && currentSort !== 'completeness') params.set('sort_by', currentSort);
    if (currentPage > 1) params.set('page', String(currentPage));
    setSearchParams(params, { replace: true });
  }, [setSearchParams]);

  // Fetch candidates matching structured criteria
  const runMatch = useCallback(async (critToMatch) => {
    setLoading(true);
    try {
      const res = await api.copilotMatch(critToMatch, 36);
      if (res && res.matches) {
        setArtists(res.matches);
        setTotal(res.total_searched || res.matches.length);
      } else {
        setArtists([]);
        setTotal(0);
      }
    } catch (err) {
      console.error("Failed to match artists with copilot:", err);
      // Fallback: browse artists endpoint
      try {
        const fallbackRes = await api.browseArtists({
          profession: critToMatch.profession || undefined,
          city: critToMatch.locations?.[0] || undefined,
          language: critToMatch.languages?.[0] || undefined,
          experience_type: critToMatch.experience_types?.[0] || undefined,
          availability: critToMatch.availability || undefined,
          limit: 36
        });
        if (fallbackRes && fallbackRes.items) {
          setArtists(fallbackRes.items);
          setTotal(fallbackRes.total);
        }
      } catch (fErr) {
        setArtists([]);
        setTotal(0);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Run initial match on mount
  useEffect(() => {
    runMatch(criteria);
  }, []);

  // Handler when criteria changes from chat or chip removal/addition
  const handleCriteriaChange = (newCriteria) => {
    setCriteria(newCriteria);
    setPage(1);
    syncCriteriaToUrl(newCriteria, sortBy, 1);
    runMatch(newCriteria);
  };

  // Handle re-rank action (e.g. theatre credits)
  const handleRerank = (mode) => {
    setArtists(prev => {
      const cloned = [...prev];
      if (mode === 'theatre_credits') {
        cloned.sort((a, b) => (b.theatre_years || 0) - (a.theatre_years || 0));
      } else {
        cloned.sort((a, b) => b.score - a.score);
      }
      return cloned;
    });
  };

  // Handle comparison action
  const handleCompare = (comparisonList) => {
    setComparisonModalData(comparisonList);
  };

  // Sort change handler
  const handleSortChange = (newSort) => {
    setSortBy(newSort);
    syncCriteriaToUrl(criteria, newSort, page);
    setArtists(prev => {
      const cloned = [...prev];
      if (newSort === 'recent') {
        cloned.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
      } else if (newSort === 'experiences') {
        cloned.sort((a, b) => (b.experiences_count || 0) - (a.experiences_count || 0));
      } else {
        cloned.sort((a, b) => b.score - a.score);
      }
      return cloned;
    });
  };

  // Pagination slice
  const paginatedArtists = useMemo(() => {
    const start = (page - 1) * limit;
    return artists.slice(start, start + limit);
  }, [artists, page, limit]);

  const totalPages = Math.ceil((artists.length || 1) / limit);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-line">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs text-accent-text font-semibold uppercase tracking-wider mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('producer.discoverKicker', 'कलाकार शोध • Regional Talent Directory')}</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink">
            {t('producer.discoverTitle', 'Browse Artists & Crew')}
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-1 font-light">
            {t('producer.discoverSubtitle', 'Filter verified performing artists and technicians across Maharashtra’s theatre and screen corridors.')}
          </p>
        </div>

        {/* Sort selector */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span>{t('producer.sortByLabel', 'Sort by:')}</span>
            <select
              value={sortBy}
              onChange={(e) => handleSortChange(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-surface border border-line text-xs text-ink font-semibold focus-visible:outline-none focus-visible:border-accent cursor-pointer shadow-xs"
            >
              <option value="completeness">{t('producer.sortCompleteness', 'Match Score & Completeness')}</option>
              <option value="recent">{t('producer.sortRecent', 'Recently Joined')}</option>
              <option value="experiences">{t('producer.sortExperiences', 'Stage & Screen Experience')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Layout: Conversational AI Assistant (Left) + Ranked Results Grid (Right) */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        
        {/* DESKTOP LEFT COLUMN: Conversational AI Casting Assistant */}
        <div className="hidden md:block md:col-span-1">
          <CastingAssistantChat
            criteria={criteria}
            onCriteriaChange={handleCriteriaChange}
            activeArtistIds={artists.map(a => a.id || a._id)}
            activeArtists={artists}
            onRerank={handleRerank}
            onCompare={handleCompare}
          />
        </div>

        {/* RIGHT COLUMN: Results Grid using the existing ArtistCard component */}
        <main className="md:col-span-3 space-y-6">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>
              {t('producer.showingCandidates', 'Showing {{showing}} of {{total}} verified candidates', {
                showing: formatNumber(paginatedArtists.length),
                total: formatNumber(artists.length),
              })}
              {artists.length > 0 && <span className="ml-1 text-[11px] text-accent-text font-medium">{t('producer.aiRankedTag', '(AI Ranked)')}</span>}
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <ArtistCardSkeleton key={n} />
              ))}
            </div>
          ) : paginatedArtists.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {paginatedArtists.map((artist, idx) => (
                <ArtistCard
                  key={artist.id || artist._id}
                  artist={artist}
                  priority={idx < 3}
                  onSelect={(selected) => {
                    navigate(`/artists/${selected.id || selected._id}`);
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="p-12 text-center rounded-card bg-surface border border-dashed border-line shadow-sm space-y-3">
              <Users className="w-10 h-10 text-muted mx-auto opacity-60" />
              <h3 className="font-serif text-xl text-ink font-semibold">{t('producer.noMatchingTitle', 'No artists match your active criteria')}</h3>
              <p className="text-xs text-muted max-w-sm mx-auto font-light leading-relaxed">
                {t('producer.noMatchingDesc', 'No verified artists fit this strict combination. Try tapping one of the suggestions in the assistant to broaden your criteria.')}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleCriteriaChange({
                  profession: null,
                  gender: null,
                  languages: [],
                  locations: [],
                  experience_types: [],
                  skills: [],
                  availability: null,
                  must_have: [],
                  nice_to_have: []
                })}
              >
                {t('producer.resetCriteriaBtn', 'Reset All Criteria')}
              </Button>
            </div>
          )}

          {/* Pagination Controls */}
          {artists.length > limit && (
            <div className="flex items-center justify-center gap-3 pt-6 border-t border-line">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => {
                  const newPage = page - 1;
                  setPage(newPage);
                  syncCriteriaToUrl(criteria, sortBy, newPage);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <ChevronLeft className="w-4 h-4 mr-1" /> {t('artist.previousBtn', 'Previous')}
              </Button>
              <span className="text-xs text-muted font-serif tabular-nums font-medium">
                {t('producer.pageOfTotal', 'Page {{page}} of {{total}}', { page: formatNumber(page), total: formatNumber(totalPages) })}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => {
                  const newPage = page + 1;
                  setPage(newPage);
                  syncCriteriaToUrl(criteria, sortBy, newPage);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                {t('common.next', 'Next')} <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          )}
        </main>

      </div>

      {/* MOBILE FLOATING "ASK AI" BUTTON */}
      <button
        type="button"
        onClick={() => setMobileDrawerOpen(true)}
        className="md:hidden fixed bottom-6 right-6 z-40 flex items-center gap-2 px-4 py-3 bg-accent text-ink font-bold rounded-full shadow-search hover:bg-accent-hover transition-all cursor-pointer"
        aria-label={t('producer.openCopilotAria', 'Open AI Casting Assistant')}
      >
        <Sparkles className="w-4 h-4 text-maroon" />
        <span>{t('producer.askAiBtn', 'Ask AI')}</span>
      </button>

      {/* MOBILE BOTTOM SHEET DRAWER */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex flex-col justify-end bg-ink/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full h-[88vh] bg-surface rounded-t-3xl overflow-hidden shadow-2xl flex flex-col animate-in slide-in-from-bottom duration-200">
            <CastingAssistantChat
              criteria={criteria}
              onCriteriaChange={handleCriteriaChange}
              activeArtistIds={artists.map(a => a.id || a._id)}
              activeArtists={artists}
              onRerank={handleRerank}
              onCompare={handleCompare}
              isMobileDrawer={true}
              onCloseMobileDrawer={() => setMobileDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* CANDIDATE COMPARISON MODAL */}
      {comparisonModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-4xl bg-surface border border-line rounded-card shadow-warm-hover p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-accent-text" />
                <h3 className="font-serif text-lg font-bold text-ink">{t('producer.comparisonModalTitle', 'Side-by-Side Candidate Comparison')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setComparisonModalData(null)}
                aria-label={t('common.close', 'Close')}
                className="p-1 rounded-lg text-muted hover:text-ink hover:bg-surface-2 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {comparisonModalData.map((cand, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-surface-2 border border-line space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div>
                      <h4 className="font-serif font-bold text-base text-ink">{cand.name}</h4>
                      <p className="text-xs text-accent-text font-medium">{translateLabel(cand.city)} • {cand.professions?.map(p => translateLabel(p)).join(', ')}</p>
                    </div>

                    <div className="text-xs space-y-1">
                      <div className="text-[10px] uppercase font-bold text-muted tracking-wider">{t('producer.languagesLabel', 'Languages')}</div>
                      <div className="text-ink">{cand.languages?.map(l => translateLabel(l)).join(', ')}</div>
                    </div>

                    {cand.theatre_credits?.length > 0 && (
                      <div className="text-xs space-y-1">
                        <div className="text-[10px] uppercase font-bold text-muted tracking-wider">{t('producer.theatricalCreditsLabel', 'Theatrical Credits')}</div>
                        <ul className="list-disc list-inside text-[11px] text-ink/90 space-y-0.5">
                          {cand.theatre_credits.map((tc, tcIdx) => (
                            <li key={tcIdx} className="line-clamp-1">{tc}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {cand.screen_credits?.length > 0 && (
                      <div className="text-xs space-y-1">
                        <div className="text-[10px] uppercase font-bold text-muted tracking-wider">{t('producer.screenCreditsLabel', 'Screen Credits')}</div>
                        <ul className="list-disc list-inside text-[11px] text-ink/90 space-y-0.5">
                          {cand.screen_credits.map((sc, scIdx) => (
                            <li key={scIdx} className="line-clamp-1">{sc}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full justify-center"
                    onClick={() => {
                      setComparisonModalData(null);
                      navigate(`/artists/${cand.id}`);
                    }}
                  >
                    {t('producer.viewFullPortfolioBtn', 'View Full Portfolio')}
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
