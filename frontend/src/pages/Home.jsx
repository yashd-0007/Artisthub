import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { ArtistCard } from '../components/artist/ArtistCard';
import { HeroCinematicBackground } from '../components/home/HeroCinematicBackground';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { OrnamentalDivider } from '../components/common/OrnamentalDivider';
import { ArtistCardSkeleton } from '../components/common/Skeleton';
import { 
  Search, 
  MapPin, 
  Languages, 
  Sparkles, 
  ArrowRight, 
  Clapperboard, 
  Film,
  Layers,
  CheckCircle2,
  User,
  Calendar
} from 'lucide-react';
import api from '../services/api';

export const Home = () => {
  const navigate = useNavigate();
  const { user, token, loading: authLoading } = useAuth();
  const { t, formatNumber, translateLabel } = useLanguage();
  const [searchProfession, setSearchProfession] = useState('All');
  const [searchCity, setSearchCity] = useState('All');
  const [searchLanguage, setSearchLanguage] = useState('All');
  const [activeCategoryTab, setActiveCategoryTab] = useState('All');
  const [howItWorksTab, setHowItWorksTab] = useState('artist'); // 'artist' | 'producer'
  
  // Real API states
  const [featuredArtists, setFeaturedArtists] = useState([]);
  const [publicTeachers, setPublicTeachers] = useState([]);
  const [publicVenues, setPublicVenues] = useState([]);
  const [loadingArtists, setLoadingArtists] = useState(true);
  const [communityUpdates, setCommunityUpdates] = useState([]);
  const [platformStats, setPlatformStats] = useState({
    active_artists: 32,
    regional_productions: 3,
    roles_open: 5,
    castings_completed: 7,
    hubs: ["Pune", "Mumbai", "Kolhapur", "Nashik"]
  });

  // Fetch platform stats & community updates on mount
  useEffect(() => {
    let isMounted = true;
    const fetchStats = async () => {
      try {
        const [stats, updatesRes] = await Promise.all([
          api.getPlatformStats(),
          api.getCommunityUpdates().catch(() => ({ items: [] })),
        ]);
        if (isMounted && stats) setPlatformStats(stats);
        if (isMounted && updatesRes?.items) setCommunityUpdates(updatesRes.items);
      } catch (err) {
        console.warn("Could not fetch platform stats from API:", err);
      }
    };
    fetchStats();
    return () => { isMounted = false; };
  }, []);

  // Fetch featured artists dynamically ONLY for producers and admins
  useEffect(() => {
    if (authLoading || !user || !['producer', 'admin'].includes(user.role)) {
      if (!authLoading) {
        setFeaturedArtists([]);
        setLoadingArtists(false);
      }
      return;
    }
    let isMounted = true;
    const fetchFeatured = async () => {
      setLoadingArtists(true);
      try {
        const res = await api.getFeaturedArtists({
          profession: activeCategoryTab !== 'All' ? activeCategoryTab : undefined,
          limit: 8
        });
        if (isMounted && res && res.items) {
          setFeaturedArtists(res.items);
        }
      } catch (err) {
        console.error("Error fetching featured artists:", err);
      } finally {
        if (isMounted) setLoadingArtists(false);
      }
    };
    fetchFeatured();
    return () => { isMounted = false; };
  }, [activeCategoryTab, user?.role, authLoading]);

  // Fetch public-safe featured teachers & shoot locations for logged-out visitors
  useEffect(() => {
    if (user) return;
    api.getTeachers({ limit: 3 }).then((r) => setPublicTeachers(r?.items || [])).catch(() => {});
    api.getVenues({ limit: 3 }).then((r) => setPublicVenues(r?.items || [])).catch(() => {});
  }, [user]);

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchProfession !== 'All') params.set('profession', searchProfession);
    if (searchCity !== 'All') params.set('city', searchCity);
    if (searchLanguage !== 'All') params.set('language', searchLanguage);
    
    if (!token || !user) {
      navigate(`/login?role=producer&redirect=${encodeURIComponent(`/discover?${params.toString()}`)}`);
      return;
    }
    navigate(`/discover?${params.toString()}`);
  };

  const handleQuickTag = (tag) => {
    const params = new URLSearchParams();
    if (tag === "Marathi Natak Lead") {
      params.set('language', 'Marathi');
      params.set('profession', 'Actor');
    } else if (tag === "FTII Cinematographer") {
      params.set('profession', 'Cinematographer');
    } else if (tag === "Kirana Gharana Vocalist") {
      params.set('profession', 'Singer');
    } else if (tag === "Malvani Dialect Actor") {
      params.set('profession', 'Actor');
      params.set('search', 'Malvani');
    }
    if (!token || !user) {
      navigate(`/login?role=producer&redirect=${encodeURIComponent(`/discover?${params.toString()}`)}`);
      return;
    }
    navigate(`/discover?${params.toString()}`);
  };

  return (
    <div className="space-y-16 md:space-y-24 pb-20">
      
      {/* HERO SECTION */}
      <section className="relative pt-[158px] md:pt-[224px] pb-10 px-4 sm:px-6 lg:px-8 text-center overflow-hidden">
        {/* Cinematic Animated Background (Stage lights, dust particles, archival film strip, line art) */}
        <HeroCinematicBackground />

        {/* Hero Content Container (Layered above animated set background) */}
        <div className="relative z-10 max-w-7xl mx-auto">
          {/* Heritage Tag */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-surface/90 backdrop-blur-xs border border-line text-xs font-semibold text-accent-text mb-6 shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-accent-text" />
            <span>{t('home.heritageTag', 'महाराष्ट्र रंगभूमी आणि चित्रपट मंच • Premier Performing Arts Directory')}</span>
          </div>

          {/* Editorial Heading with soft contrast backing for WCAG AA readability */}
          <div className="relative inline-block max-w-5xl mx-auto mb-6">
            <div className="absolute -inset-x-8 -inset-y-4 -z-10 rounded-3xl bg-[radial-gradient(ellipse_at_center,_rgba(250,246,238,0.88)_0%,_rgba(250,246,238,0.55)_60%,_transparent_100%)] pointer-events-none" />
            <h1 className="font-serif text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-ink leading-[1.12]">
              {t('home.heroTitlePrefix', 'Where regional craft meets')}{' '}
              <span className="italic font-normal text-accent-text">{t('home.heroTitleHighlight', 'cinematic vision.')}</span>
            </h1>
          </div>

          <div className="relative max-w-2xl mx-auto mb-10">
            <div className="absolute -inset-x-6 -inset-y-2 -z-10 rounded-2xl bg-[radial-gradient(ellipse_at_center,_rgba(250,246,238,0.85)_0%,_transparent_100%)] pointer-events-none" />
            <p className="text-base sm:text-lg md:text-xl text-muted font-light leading-relaxed">
              {t('home.heroSubtitle', 'Discover verified Marathi, Hindi, and regional actors, cinematographers, singers, and writers across Pune, Mumbai, and Maharashtra.')}
            </p>
          </div>

        {/* HERO INTERACTION: Role-Specific Experience */}
        {user?.role === 'artist' ? (
          /* ARTIST HERO CALL TO ACTION */
          <div className="max-w-3xl mx-auto bg-surface p-6 sm:p-8 rounded-3xl border border-line shadow-warm text-center space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/15 text-accent-text text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" /> {t('home.welcomeBackName', 'Welcome back, {{name}}', { name: user.name })}
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
              {t('home.artistHeroTitle', 'Your Artist Studio is Live')}
            </h2>
            <p className="text-sm text-muted max-w-xl mx-auto font-light leading-relaxed">
              {t('home.artistHeroDesc', 'Keep your stage and screen credits up to date, refresh your headshots, and verify your audition availability for regional casting directors.')}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link to="/dashboard/artist">
                <Button variant="primary" size="md" className="shadow-sm">
                  <User className="w-4 h-4 mr-1.5" /> {t('home.completeStudioBtn', 'Complete Your Studio Profile')}
                </Button>
              </Link>
              <Link to="/me/profile">
                <Button variant="outline" size="md">
                  {t('home.viewMyProfileBtn', 'View My Profile')}
                </Button>
              </Link>
              <Link to="/casting-calls">
                <Button variant="secondary" size="md">
                  <Sparkles className="w-4 h-4 mr-1.5" /> {t('home.browseCallsBtn', 'Browse Casting Calls')}
                </Button>
              </Link>
            </div>
          </div>
        ) : (user?.role === 'teacher' || user?.role === 'venue_owner') ? (
          <div className="max-w-3xl mx-auto bg-surface p-6 sm:p-8 rounded-3xl border border-line shadow-warm text-center space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/15 text-accent-text text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" /> {t('home.welcomeBackName', 'Welcome back, {{name}}', { name: user.name })}
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
              {user.role === 'teacher' ? t('home.teacherHeroTitle', 'Your Mentor & Training Studio') : t('home.venueHeroTitle', 'Your Shooting Locations Studio')}
            </h2>
            <p className="text-sm text-muted max-w-xl mx-auto font-light leading-relaxed">
              {user.role === 'teacher'
                ? t('home.teacherHeroDesc', 'Manage training batches, demo class enquiries, and connect with regional performers.')
                : t('home.venueHeroDesc', 'Manage your listed shooting locations, booking requests, and production calendars.')}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link to={user.role === 'teacher' ? '/dashboard/teacher' : '/dashboard/venue'}>
                <Button variant="primary" size="md">{t('home.openStudioBtn', 'Open My Studio Dashboard')}</Button>
              </Link>
              <Link to="/meetups">
                <Button variant="outline" size="md">{t('home.exploreMeetupsBtn', 'Explore Meetups')}</Button>
              </Link>
            </div>
          </div>
        ) : (
          /* PRODUCER / VISITOR SEARCH CARD */
          <div className="max-w-4xl mx-auto bg-surface p-3 sm:p-5 rounded-3xl border border-line shadow-search transition-all duration-300">
            <form onSubmit={handleHeroSearch} className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-left">
              
              {/* Craft/Profession */}
              <div className="p-2.5 rounded-2xl bg-surface-2 border border-line/80 focus-within:border-accent">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1 flex items-center justify-between">
                  <span>{t('home.disciplineLabel', 'Discipline')}</span>
                  <span className="text-[10px] text-accent-text italic font-serif">{t('home.disciplineDeva', 'कला')}</span>
                </label>
                <select
                  value={searchProfession}
                  onChange={(e) => setSearchProfession(e.target.value)}
                  className="w-full bg-transparent text-sm text-ink font-semibold focus:outline-none cursor-pointer"
                >
                  <option value="All">{t('home.allDisciplines', 'All Disciplines')}</option>
                  <option value="Actor">{t('home.optActors', 'Actors (Stage / Screen)')}</option>
                  <option value="Cinematographer">{t('home.optDop', 'Cinematographers (DoP)')}</option>
                  <option value="Singer">{t('home.optSingers', 'Singers / Music Directors')}</option>
                  <option value="Writer">{t('home.optWriters', 'Screenwriters / Playwrights')}</option>
                  <option value="Dancer">{t('home.optDancers', 'Dancers / Choreographers')}</option>
                  <option value="Editor">{t('home.optEditors', 'Film / Video Editors')}</option>
                </select>
              </div>

              {/* City Hub */}
              <div className="p-2.5 rounded-2xl bg-surface-2 border border-line/80 focus-within:border-accent">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1 flex items-center justify-between">
                  <span>{t('home.regionalHubLabel', 'Regional Hub')}</span>
                  <span className="text-[10px] text-accent-text italic font-serif">{t('home.hubDeva', 'स्थान')}</span>
                </label>
                <select
                  value={searchCity}
                  onChange={(e) => setSearchCity(e.target.value)}
                  className="w-full bg-transparent text-sm text-ink font-semibold focus:outline-none cursor-pointer"
                >
                  <option value="All">{t('home.allCities', 'All Cities')}</option>
                  <option value="Pune">{t('home.optPune', 'Pune (Theatre & Indie)')}</option>
                  <option value="Mumbai">{t('home.optMumbai', 'Mumbai (Film City / Studio)')}</option>
                  <option value="Kolhapur">{t('home.optKolhapur', 'Kolhapur (Traditional Cinema)')}</option>
                  <option value="Nashik">{translateLabel('Nashik')}</option>
                </select>
              </div>

              {/* Language */}
              <div className="p-2.5 rounded-2xl bg-surface-2 border border-line/80 focus-within:border-accent">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1 flex items-center justify-between">
                  <span>{t('home.languageLabel', 'Language')}</span>
                  <span className="text-[10px] text-accent-text italic font-serif">{t('home.languageDeva', 'भाषा')}</span>
                </label>
                <select
                  value={searchLanguage}
                  onChange={(e) => setSearchLanguage(e.target.value)}
                  className="w-full bg-transparent text-sm text-ink font-semibold focus:outline-none cursor-pointer"
                >
                  <option value="All">{t('home.allLanguages', 'All Languages')}</option>
                  <option value="Marathi">{translateLabel('Marathi')}</option>
                  <option value="Hindi">{translateLabel('Hindi')}</option>
                  <option value="English">{translateLabel('English')}</option>
                  <option value="Gujarati">{translateLabel('Gujarati')}</option>
                  <option value="Konkani">{translateLabel('Konkani')}</option>
                </select>
              </div>

              {/* Action Button */}
              <div className="sm:col-span-3 lg:col-span-1 flex items-center">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full h-full py-3.5 rounded-2xl text-sm justify-center shadow-md font-bold"
                >
                  <Search className="w-4 h-4 mr-2" />
                  {t('home.findTalentBtn', 'Find Talent')}
                </Button>
              </div>

            </form>

            {/* Quick Trending Tags */}
            <div className="mt-3 pt-3 border-t border-line/70 flex flex-wrap items-center gap-2 text-xs text-muted">
              <span className="text-[11px] font-semibold text-ink">{t('home.popularSearches', 'Popular Searches:')}</span>
              {[
                { raw: "Marathi Natak Lead", key: "home.tagMarathiNatak" },
                { raw: "FTII Cinematographer", key: "home.tagFtiiDop" },
                { raw: "Kirana Gharana Vocalist", key: "home.tagKiranaVocalist" },
                { raw: "Malvani Dialect Actor", key: "home.tagMalvaniActor" }
              ].map((tagObj, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleQuickTag(tagObj.raw)}
                  className="px-2.5 py-1 rounded-lg bg-surface-2 text-muted border border-line/80 hover:text-accent-text hover:border-accent transition-colors cursor-pointer"
                >
                  {t(tagObj.key, tagObj.raw)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Key Metrics Strip with Tabular Serif Numerals */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 max-w-4xl mx-auto mt-14 pt-10 border-t border-line">
          <div>
            <div className="font-serif text-3xl sm:text-4xl font-bold text-ink tabular-nums">
              {formatNumber(platformStats.active_artists)}+
            </div>
            <div className="text-xs text-muted mt-1 font-medium">{t('home.statPerformers', 'Verified Performers & Crew')}</div>
          </div>
          <div>
            <div className="font-serif text-3xl sm:text-4xl font-bold text-accent-text tabular-nums">
              {formatNumber(platformStats.regional_productions)}
            </div>
            <div className="text-xs text-muted mt-1 font-medium">{t('home.statProductions', 'Active Regional Productions')}</div>
          </div>
          <div>
            <div className="font-serif text-3xl sm:text-4xl font-bold text-ink tabular-nums">
              {formatNumber(platformStats.castings_completed)}
            </div>
            <div className="text-xs text-muted mt-1 font-medium">{t('home.statShortlists', 'Audition Shortlists Active')}</div>
          </div>
          <div>
            <div className="font-serif text-3xl sm:text-4xl font-bold text-ink tabular-nums">
              {t('home.coreHubsCount', '{{count}} Core Hubs', { count: formatNumber(platformStats.hubs ? platformStats.hubs.length : 4) })}
            </div>
            <div className="text-xs text-muted mt-1 font-medium">{t('home.statHubsList', 'Pune, Mumbai, Kolhapur, Nashik')}</div>
          </div>
        </div>

        {/* End Hero Content Container */}
        </div>
      </section>

      {/* Ornamental Section Divider */}
      <OrnamentalDivider label={t('home.dividerLabel', 'कलाकार मंच')} />

      {/* COMMUNITY UPDATES FEED & ROLE QUICK ACTIONS */}
      {communityUpdates.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 gap-2">
            <div>
              <div className="text-xs uppercase tracking-widest text-accent-text font-semibold mb-1">
                {t('home.communityUpdatesKicker', 'Community Updates')}
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
                {t('home.communityUpdatesTitle', 'Live Calls, Workshops & Meetups')}
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/casting-calls"><Button variant="outline" size="sm">{t('nav.castingCalls', 'Casting Calls')}</Button></Link>
              <Link to="/learn"><Button variant="outline" size="sm">{t('home.learnMentorsBtn', 'Learn & Mentors')}</Button></Link>
              <Link to="/locations"><Button variant="outline" size="sm">{t('nav.locations', 'Locations')}</Button></Link>
              <Link to="/meetups"><Button variant="outline" size="sm">{t('nav.meetups', 'Meetups')}</Button></Link>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {communityUpdates.slice(0, 4).map((u) => (
              <Link
                key={u.id}
                to={u.link}
                className="p-4 rounded-2xl bg-surface border border-line hover:border-accent shadow-xs hover:shadow-warm transition-all flex flex-col justify-between gap-2"
              >
                <div>
                  <span className="inline-block text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-accent/15 text-accent-text mb-2">
                    {t(`home.updateKind_${u.kind}`, u.kind.replace('_', ' '))}
                  </span>
                  <h3 className="font-serif font-bold text-sm text-ink line-clamp-2">{u.title}</h3>
                </div>
                <p className="text-xs text-muted truncate">{u.subtitle}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* PUBLIC SHOWCASE (Logged-out Visitors: Craft Categories, Featured Teachers, Shoot Locations, Testimonials, Role CTAs) */}
      {!user && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          {/* Craft Categories */}
          <div>
            <div className="text-center max-w-2xl mx-auto mb-8">
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-ink">
                {t('home.craftsTitle', 'Regional Crafts & Disciplines')}
              </h2>
              <p className="text-sm text-muted mt-1">
                {t('home.craftsSubtitle', 'Explore performing arts, film production, training academies, and shoot locations across Maharashtra.')}
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {['Actor', 'Cinematographer', 'Singer', 'Dancer', 'Writer', 'Music Director', 'Editor', 'Theatre Director'].map((craft) => (
                <div key={craft} className="p-4 rounded-2xl bg-surface border border-line shadow-xs flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-accent/15 text-accent-text flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <span className="font-serif font-semibold text-sm text-ink">{translateLabel(craft)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Featured Teachers & Shoot Locations */}
          {(publicTeachers.length > 0 || publicVenues.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-2xl font-bold text-ink">{t('home.featuredTeachersTitle', 'Featured Mentors & Academies')}</h3>
                  <Link to="/learn" className="text-xs font-semibold text-accent-text hover:underline">{t('common.viewAll', 'View All →')}</Link>
                </div>
                <div className="space-y-3">
                  {publicTeachers.map((tc) => (
                    <Link key={tc.id} to={`/learn/${tc.id}`} className="block p-4 rounded-2xl bg-surface border border-line hover:border-accent transition-all">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="font-serif font-bold text-base text-ink">{tc.name}</div>
                          <div className="text-xs text-muted">{translateLabel(tc.category)} • {translateLabel(tc.city)}</div>
                        </div>
                        <Badge variant="saffron" size="xs">{translateLabel(tc.mode)}</Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-2xl font-bold text-ink">{t('home.featuredVenuesTitle', 'Featured Shoot Locations')}</h3>
                  <Link to="/locations" className="text-xs font-semibold text-accent-text hover:underline">{t('common.viewAll', 'View All →')}</Link>
                </div>
                <div className="space-y-3">
                  {publicVenues.map((vn) => (
                    <Link key={vn.id} to={`/locations/${vn.id}`} className="block p-4 rounded-2xl bg-surface border border-line hover:border-accent transition-all">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="font-serif font-bold text-base text-ink">{vn.name}</div>
                          <div className="text-xs text-muted">{translateLabel(vn.category)} • {translateLabel(vn.city)}</div>
                        </div>
                        <Badge variant="neutral" size="xs">₹{(vn.price_per_day || 0).toLocaleString('en-IN')}/day</Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Role Join CTAs */}
          <div className="p-8 rounded-3xl bg-surface border border-line shadow-warm text-center space-y-4">
            <h3 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
              {t('home.joinPlatformTitle', 'Join Maharashtra’s Performing Arts & Film Ecosystem')}
            </h3>
            <p className="text-sm text-muted max-w-xl mx-auto">
              {t('home.joinPlatformSubtitle', 'Choose your dedicated workspace — private Artist Studio, Producer Casting Desk, Teacher Classroom, or Venue Locations Desk.')}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link to="/register?role=artist"><Button variant="primary" size="md">{t('home.joinAsArtist', 'Join as Artist')}</Button></Link>
              <Link to="/register?role=producer"><Button variant="secondary" size="md">{t('home.joinAsProducer', 'Join as Producer')}</Button></Link>
              <Link to="/register?role=teacher"><Button variant="outline" size="md">{t('home.joinAsTeacher', 'Join as Teacher')}</Button></Link>
              <Link to="/register?role=venue_owner"><Button variant="outline" size="md">{t('home.joinAsVenue', 'Join as Venue Owner')}</Button></Link>
            </div>
          </div>
        </section>
      )}

      {/* FEATURED TALENT ROSTER (Producer & Admin ONLY) */}
      {(user?.role === 'producer' || user?.role === 'admin') && (
      <section id="featured-roster" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 pb-4 border-b border-line gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-accent-text font-semibold mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('home.featuredKicker', 'Curated Selection • विशेष कलाकार')}</span>
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-ink">
              {t('home.featuredTitle', 'Featured Regional Talent')}
            </h2>
            <p className="text-sm text-muted mt-1 font-light">
              {t('home.featuredSubtitle', 'Explore artists with proven stage repertory, festival acclaim, and on-camera screen tests.')}
            </p>
          </div>

          {/* Discipline Filters */}
          <div className="flex flex-wrap gap-1.5 p-1 bg-surface-2 rounded-xl border border-line">
            {["All", "Actor", "Cinematographer", "Singer", "Writer"].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveCategoryTab(tab)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  activeCategoryTab === tab
                    ? 'bg-accent text-ink shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {tab === 'All' ? t('home.allCraftTab', 'All Craft') : translateLabel(tab)}
              </button>
            ))}
          </div>
        </div>

        {/* Gallery Grid */}
        {loadingArtists ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map(n => <ArtistCardSkeleton key={n} />)}
          </div>
        ) : featuredArtists.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {featuredArtists.map((artist, idx) => (
              <ArtistCard
                key={artist.id || artist._id}
                artist={artist}
                priority={idx < 4}
                onSelect={(selected) => {
                  navigate(`/artists/${selected.id || selected._id}`);
                }}
              />
            ))}
          </div>
        ) : (
          <div className="p-12 text-center rounded-card bg-surface border border-dashed border-line shadow-sm">
            <h3 className="font-serif text-xl text-ink font-semibold mb-2">{t('home.noMatchingArtists', 'No matching artists found')}</h3>
            <p className="text-sm text-muted mb-4 font-light">
              {t('home.adjustDisciplineHint', 'Try adjusting your discipline filter option.')}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveCategoryTab('All')}
            >
              {t('home.showAllTalent', 'Show All Talent')}
            </Button>
          </div>
        )}
      </section>
      )}

      {/* PUBLIC SHOWCASE (Logged-out Visitors: Craft Categories, Featured Teachers, Shoot Locations, Testimonials, Role CTAs) */}
      {!user && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          {/* Craft Categories */}
          <div>
            <div className="text-center max-w-2xl mx-auto mb-8">
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-ink">
                {t('home.craftsTitle', 'Regional Crafts & Disciplines')}
              </h2>
              <p className="text-sm text-muted mt-1">
                {t('home.craftsSubtitle', 'Explore performing arts, film production, training academies, and shoot locations across Maharashtra.')}
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {['Actor', 'Cinematographer', 'Singer', 'Dancer', 'Writer', 'Music Director', 'Editor', 'Theatre Director'].map((craft) => (
                <div key={craft} className="p-4 rounded-2xl bg-surface border border-line shadow-xs flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-accent/15 text-accent-text flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <span className="font-serif font-semibold text-sm text-ink">{translateLabel(craft)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Featured Teachers & Shoot Locations */}
          {(publicTeachers.length > 0 || publicVenues.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-2xl font-bold text-ink">{t('home.featuredTeachersTitle', 'Featured Mentors & Academies')}</h3>
                  <Link to="/learn" className="text-xs font-semibold text-accent-text hover:underline">{t('common.viewAll', 'View All →')}</Link>
                </div>
                <div className="space-y-3">
                  {publicTeachers.map((tc) => (
                    <Link key={tc.id} to={`/learn/${tc.id}`} className="block p-4 rounded-2xl bg-surface border border-line hover:border-accent transition-all">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="font-serif font-bold text-base text-ink">{tc.name}</div>
                          <div className="text-xs text-muted">{translateLabel(tc.category)} • {translateLabel(tc.city)}</div>
                        </div>
                        <Badge variant="saffron" size="xs">{translateLabel(tc.mode)}</Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-2xl font-bold text-ink">{t('home.featuredVenuesTitle', 'Featured Shoot Locations')}</h3>
                  <Link to="/locations" className="text-xs font-semibold text-accent-text hover:underline">{t('common.viewAll', 'View All →')}</Link>
                </div>
                <div className="space-y-3">
                  {publicVenues.map((vn) => (
                    <Link key={vn.id} to={`/locations/${vn.id}`} className="block p-4 rounded-2xl bg-surface border border-line hover:border-accent transition-all">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="font-serif font-bold text-base text-ink">{vn.name}</div>
                          <div className="text-xs text-muted">{translateLabel(vn.category)} • {translateLabel(vn.city)}</div>
                        </div>
                        <Badge variant="neutral" size="xs">₹{(vn.price_per_day || 0).toLocaleString('en-IN')}/day</Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Role Join CTAs */}
          <div className="p-8 rounded-3xl bg-surface border border-line shadow-warm text-center space-y-4">
            <h3 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
              {t('home.joinPlatformTitle', 'Join Maharashtra’s Performing Arts & Film Ecosystem')}
            </h3>
            <p className="text-sm text-muted max-w-xl mx-auto">
              {t('home.joinPlatformSubtitle', 'Choose your dedicated workspace — private Artist Studio, Producer Casting Desk, Teacher Classroom, or Venue Locations Desk.')}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link to="/register?role=artist"><Button variant="primary" size="md">{t('home.joinAsArtist', 'Join as Artist')}</Button></Link>
              <Link to="/register?role=producer"><Button variant="secondary" size="md">{t('home.joinAsProducer', 'Join as Producer')}</Button></Link>
              <Link to="/register?role=teacher"><Button variant="outline" size="md">{t('home.joinAsTeacher', 'Join as Teacher')}</Button></Link>
              <Link to="/register?role=venue_owner"><Button variant="outline" size="md">{t('home.joinAsVenue', 'Join as Venue Owner')}</Button></Link>
            </div>
          </div>
        </section>
      )}

      {/* ONE DEEP-MAROON FULL-WIDTH FEATURE BAND (How It Works / कार्यपद्धती) */}
      <section id="how-it-works" className="w-full bg-maroon text-maroon-ink py-20 relative overflow-hidden shadow-2xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          
          <div className="text-center max-w-2xl mx-auto mb-14">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-maroon-ink/10 border border-maroon-ink/20 text-accent text-xs font-semibold uppercase tracking-wider mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('home.methodKicker', 'कार्यपद्धती • The ArtistHub Method')}</span>
            </div>
            <h2 className="font-serif text-3xl sm:text-5xl font-bold text-maroon-ink mb-4 leading-tight">
              {t('home.methodTitle', 'Designed for the realities of Indian production')}
            </h2>
            <p className="text-sm sm:text-base text-maroon-ink/80 font-light leading-relaxed">
              {t('home.methodSubtitle', 'No endless middlemen or outdated resume stacks. Clean, structured portfolios and direct audition shortlists.')}
            </p>

            {/* Toggle Switch */}
            <div className="inline-flex mt-8 p-1 bg-black/25 rounded-2xl border border-maroon-ink/20">
              <button
                onClick={() => setHowItWorksTab('artist')}
                className={`px-6 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                  howItWorksTab === 'artist'
                    ? 'bg-accent text-ink shadow-md'
                    : 'text-maroon-ink/70 hover:text-maroon-ink'
                }`}
              >
                {t('home.tabForArtists', 'For Performing Artists & Crew')}
              </button>
              <button
                onClick={() => setHowItWorksTab('producer')}
                className={`px-6 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                  howItWorksTab === 'producer'
                    ? 'bg-accent text-ink shadow-md'
                    : 'text-maroon-ink/70 hover:text-maroon-ink'
                }`}
              >
                {t('home.tabForProducers', 'For Producers & Casting Directors')}
              </button>
            </div>
          </div>

          {/* Tab Content Cards */}
          {howItWorksTab === 'artist' ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="bg-black/20 border border-maroon-ink/15 rounded-card p-7 relative backdrop-blur-sm shadow-lg">
                <div className="w-11 h-11 rounded-xl bg-accent text-ink flex items-center justify-center font-serif font-bold text-xl mb-4 shadow-sm">
                  {formatNumber(1)}
                </div>
                <h3 className="font-serif text-xl font-bold text-maroon-ink mb-2">
                  {t('home.artistStep1Title', 'Build Your Portrait Portfolio')}
                </h3>
                <p className="text-xs text-maroon-ink/80 leading-relaxed font-light">
                  {t('home.artistStep1Desc', 'Present your stage and screen credits, dialect fluencies (Marathi, Konkani, Hindi), showreels, and vocal samples with editorial elegance.')}
                </p>
              </div>

              <div className="bg-black/20 border border-maroon-ink/15 rounded-card p-7 relative backdrop-blur-sm shadow-lg">
                <div className="w-11 h-11 rounded-xl bg-accent text-ink flex items-center justify-center font-serif font-bold text-xl mb-4 shadow-sm">
                  {formatNumber(2)}
                </div>
                <h3 className="font-serif text-xl font-bold text-maroon-ink mb-2">
                  {t('home.artistStep2Title', 'Get Discovered for Curated Roles')}
                </h3>
                <p className="text-xs text-maroon-ink/80 leading-relaxed font-light">
                  {t('home.artistStep2Desc', 'Producers in Pune, Mumbai, and regional film circuits search by exact dialect, theatre repertoire, and screen tests—not superficial follower counts.')}
                </p>
              </div>

              <div className="bg-black/20 border border-maroon-ink/15 rounded-card p-7 relative backdrop-blur-sm shadow-lg">
                <div className="w-11 h-11 rounded-xl bg-accent text-ink flex items-center justify-center font-serif font-bold text-xl mb-4 shadow-sm">
                  {formatNumber(3)}
                </div>
                <h3 className="font-serif text-xl font-bold text-maroon-ink mb-2">
                  {t('home.artistStep3Title', 'Direct Inquiries & Auditions')}
                </h3>
                <p className="text-xs text-maroon-ink/80 leading-relaxed font-light">
                  {t('home.artistStep3Desc', 'Receive audition invitations, script excerpts, and audition updates directly into your unified studio dashboard.')}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="bg-black/20 border border-maroon-ink/15 rounded-card p-7 relative backdrop-blur-sm shadow-lg">
                <div className="w-11 h-11 rounded-xl bg-accent text-ink flex items-center justify-center font-serif font-bold text-xl mb-4 shadow-sm">
                  {formatNumber(1)}
                </div>
                <h3 className="font-serif text-xl font-bold text-maroon-ink mb-2">
                  {t('home.producerStep1Title', 'Post Structured Roles')}
                </h3>
                <p className="text-xs text-maroon-ink/80 leading-relaxed font-light">
                  {t('home.producerStep1Desc', 'Define roles with exact criteria: age bracket, dialect fluency (e.g. Pune Marathi, Varhadi, Malvani), and theatre background.')}
                </p>
              </div>

              <div className="bg-black/20 border border-maroon-ink/15 rounded-card p-7 relative backdrop-blur-sm shadow-lg">
                <div className="w-11 h-11 rounded-xl bg-accent text-ink flex items-center justify-center font-serif font-bold text-xl mb-4 shadow-sm">
                  {formatNumber(2)}
                </div>
                <h3 className="font-serif text-xl font-bold text-maroon-ink mb-2">
                  {t('home.producerStep2Title', 'Filter Authentic Regional Talent')}
                </h3>
                <p className="text-xs text-maroon-ink/80 leading-relaxed font-light">
                  {t('home.producerStep2Desc', 'Browse verified artists by credit history—from Sangeet Natak academy graduates to award-winning independent feature crews.')}
                </p>
              </div>

              <div className="bg-black/20 border border-maroon-ink/15 rounded-card p-7 relative backdrop-blur-sm shadow-lg">
                <div className="w-11 h-11 rounded-xl bg-accent text-ink flex items-center justify-center font-serif font-bold text-xl mb-4 shadow-sm">
                  {formatNumber(3)}
                </div>
                <h3 className="font-serif text-xl font-bold text-maroon-ink mb-2">
                  {t('home.producerStep3Title', 'Kanban Shortlists & Auditions')}
                </h3>
                <p className="text-xs text-maroon-ink/80 leading-relaxed font-light">
                  {t('home.producerStep3Desc', 'Organize talent across pipeline stages: Considering, Shortlisted, Auditioned, and Hired with team notes.')}
                </p>
              </div>
            </div>
          )}

          <div className="mt-14 text-center">
            <Link to="/register">
              <Button variant="primary" size="lg" className="shadow-lg">
                {t('home.startExploringBtn', 'Start Exploring Talent')}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>

        </div>
      </section>

      {/* REGIONAL SPOTLIGHT SECTION */}
      <section id="spotlight" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-accent-text font-semibold">
              <span>{t('home.corridorKicker', 'The Marathi Cultural Corridor • सांस्कृतिक वारसा')}</span>
            </div>
            <h2 className="font-serif text-3xl sm:text-5xl font-bold text-ink leading-tight">
              {t('home.corridorTitle', 'Rooted in Pune’s theatrical rigor, built for Mumbai’s screen scale.')}
            </h2>
            <p className="text-sm sm:text-base text-muted leading-relaxed font-light">
              {t('home.corridorDesc', 'Maharashtra’s storytelling tradition bridges classical Natyasangeet, intellectual parallel cinema, and modern streaming thrillers. ArtistHub celebrates performers who bring genuine nuance, dialect authenticity, and trained craft to every take.')}
            </p>
            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="p-5 rounded-2xl bg-surface border border-line shadow-sm">
                <h4 className="font-serif font-bold text-ink text-lg mb-1">{t('home.puneCircuitTitle', 'Pune Circuit')}</h4>
                <p className="text-xs text-muted font-light leading-relaxed">{t('home.puneCircuitDesc', 'Bharat Natya Mandir, Tilak Smarak, FTII alumni, and experimental theatre repertories.')}</p>
              </div>
              <div className="p-5 rounded-2xl bg-surface border border-line shadow-sm">
                <h4 className="font-serif font-bold text-ink text-lg mb-1">{t('home.mumbaiHubTitle', 'Mumbai Hub')}</h4>
                <p className="text-xs text-muted font-light leading-relaxed">{t('home.mumbaiHubDesc', 'Film City, Dadar theatre sanctums, OTT production houses, and commercial studios.')}</p>
              </div>
            </div>
          </div>

          {/* Visual Showcase Box */}
          <div className="relative rounded-card overflow-hidden border border-line shadow-warm bg-surface p-2">
            <img
              src="https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1200&q=80"
              alt={t('home.spotlightImgAlt', 'Atmospheric theatre lighting')}
              className="w-full h-80 object-cover rounded-2xl"
            />
            <div className="p-6">
              <div className="flex items-center justify-between mb-2">
                <Badge variant="saffron" size="xs">{t('home.spotlightBadge', 'Spotlight Production')}</Badge>
                <span className="text-xs text-muted">{t('home.piffLabel', 'Pune International Film Festival')}</span>
              </div>
              <h3 className="font-serif text-2xl font-bold text-ink mb-2">
                {t('home.spotlightHeading', '"Wada Chirebandi" & The New Regional Wave')}
              </h3>
              <p className="text-xs text-muted leading-relaxed font-light">
                {t('home.spotlightDesc', 'Discover why leading casting directors are looking beyond traditional casting methods to hire actors with classical Marathi theatre discipline.')}
              </p>
            </div>
          </div>

        </div>
      </section>

      {/* CALL TO ACTION BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-card bg-surface border border-line p-8 sm:p-14 text-center overflow-hidden shadow-warm">
          <div className="absolute top-0 right-0 w-96 h-96 bg-accent/5 rounded-full blur-3xl pointer-events-none" />
          
          <h2 className="font-serif text-3xl sm:text-5xl font-bold text-ink max-w-3xl mx-auto mb-4">
            {t('home.ctaTitle', 'The stage is set. Bring your craft to light.')}
          </h2>
          <p className="text-sm sm:text-base text-muted max-w-xl mx-auto mb-8 font-light leading-relaxed">
            {t('home.ctaSubtitle', 'Whether you are an actor preparing your next audition or a producer casting an ensemble piece, your next collaboration starts here.')}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/register">
              <Button variant="primary" size="lg" className="w-full sm:w-auto shadow-md">
                {t('home.ctaCreateArtist', 'Create Artist Profile')}
              </Button>
            </Link>
            <Link to="/register">
              <Button variant="secondary" size="lg" className="w-full sm:w-auto">
                {t('home.ctaPostAudition', 'Post an Audition Call')}
              </Button>
            </Link>
          </div>
        </div>
      </section>

    </div>
  );
};
