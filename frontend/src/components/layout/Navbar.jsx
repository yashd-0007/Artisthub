import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import api from '../../services/api';
import {
  Menu,
  X,
  LogOut,
  ChevronDown,
  MessageSquare,
  ShieldCheck,
  Clapperboard,
  Sparkles,
  Bell,
  User,
  Settings,
  FolderOpen,
  Bookmark,
  Calendar,
  CreditCard,
  Search,
  Award,
  GraduationCap,
  MapPin,
  Users,
  Globe,
} from 'lucide-react';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { GlobalSearchModal } from '../common/GlobalSearchModal';

export const Navbar = () => {
  const { user, token, logout, unreadCount } = useAuth();
  const { lang, setLang, t, translateLabel } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [moreDropdownOpen, setMoreDropdownOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  const dropdownRef = useRef(null);
  const moreDropdownRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setUserDropdownOpen(false);
      }
      if (moreDropdownRef.current && !moreDropdownRef.current.contains(e.target)) {
        setMoreDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
    setMoreDropdownOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!token || !user) return;
    api.getNotifications()
      .then((res) => setUnreadNotifs(res?.unread_count || 0))
      .catch(() => {});
  }, [token, user, location.pathname]);

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  const navLinkCls = (path) =>
    `px-2.5 py-1.5 text-xs xl:text-sm font-medium whitespace-nowrap transition-all ${
      isActive(path)
        ? 'text-accent-text border-b-2 border-accent font-semibold'
        : 'text-muted hover:text-ink hover:bg-surface-2 rounded-xl'
    }`;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const role = user?.role;
  const isPaidMember = user?.membership_tier && user.membership_tier !== 'free';

  const getMoreLinks = () => {
    if (role === 'artist') {
      return [
        { to: '/me/profile', label: t('nav.myProfile'), icon: User },
        { to: '/auditions', label: t('nav.auditions'), icon: Calendar },
        { to: '/messages', label: t('nav.messages'), icon: MessageSquare },
        { to: '/billing', label: t('nav.billing'), icon: CreditCard },
        { to: '/pricing', label: t('nav.pricing'), icon: Sparkles },
      ];
    }
    if (role === 'producer') {
      return [
        { to: '/meetups', label: t('nav.meetups'), icon: Users },
        { to: '/locations', label: t('nav.locations'), icon: MapPin },
        { to: '/learn', label: t('nav.learn'), icon: GraduationCap },
        { to: '/saved-artists', label: t('nav.savedArtists'), icon: Bookmark },
        { to: '/auditions', label: t('nav.auditions'), icon: Calendar },
        { to: '/billing', label: t('nav.billing'), icon: CreditCard },
        { to: '/pricing', label: t('nav.pricing'), icon: Sparkles },
      ];
    }
    if (role === 'admin') {
      return [
        { to: '/projects', label: t('nav.projects'), icon: FolderOpen },
        { to: '/meetups', label: t('nav.meetups'), icon: Users },
        { to: '/locations', label: t('nav.locations'), icon: MapPin },
        { to: '/learn', label: t('nav.learn'), icon: GraduationCap },
        { to: '/pricing', label: t('nav.pricing'), icon: Sparkles },
      ];
    }
    return [];
  };

  const moreLinks = getMoreLinks();

  return (
    <>
      <header className="sticky top-0 z-50 bg-bg/90 backdrop-blur-md border-b border-line shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20 gap-2">
            {/* Logo & Cultural Brand Identity */}
            <Link to="/" className="flex items-center gap-2 sm:gap-3 group focus-visible:outline-none flex-shrink-0">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-surface border border-accent/50 flex items-center justify-center text-accent-text group-hover:border-accent transition-colors shadow-sm flex-shrink-0">
                <span className="font-serif font-bold text-lg sm:text-xl leading-none">A</span>
              </div>
              <div className="flex-shrink-0">
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-ink group-hover:text-accent-text transition-colors">
                    Artist<span className="text-accent-text">Hub</span>
                  </span>
                  <span className="text-[9px] sm:text-[10px] text-accent-text/80 font-serif italic">{t('common.devanagariLabel')}</span>
                </div>
                <span className="block text-[8.5px] sm:text-[10px] tracking-wide sm:tracking-widest uppercase text-muted font-medium whitespace-nowrap">
                  {t('common.brandTagline')}
                </span>
              </div>
            </Link>

            {/* Desktop Navigation Links */}
            <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
              {role === 'artist' && (
                <>
                  <Link to="/dashboard/artist" className={navLinkCls('/dashboard/artist')}>{t('nav.studio')}</Link>
                  <Link to="/casting-calls" className={navLinkCls('/casting-calls')}>{t('nav.castingCalls')}</Link>
                  <Link to="/learn" className={navLinkCls('/learn')}>{t('nav.learn')}</Link>
                  <Link to="/meetups" className={navLinkCls('/meetups')}>{t('nav.meetups')}</Link>
                  <Link to="/locations" className={navLinkCls('/locations')}>{t('nav.locations')}</Link>
                </>
              )}

              {role === 'producer' && (
                <>
                  <Link to="/dashboard/producer" className={navLinkCls('/dashboard/producer')}>{t('nav.dashboard')}</Link>
                  <Link to="/discover" className={navLinkCls('/discover')}>{t('nav.browseCopilot')}</Link>
                  <Link to="/projects" className={navLinkCls('/projects')}>{t('nav.projects')}</Link>
                  <Link to="/casting-calls" className={navLinkCls('/casting-calls')}>{t('nav.castingCalls')}</Link>
                </>
              )}

              {role === 'teacher' && (
                <>
                  <Link to="/dashboard/teacher" className={navLinkCls('/dashboard/teacher')}>{t('nav.studio')}</Link>
                  <Link to="/learn" className={navLinkCls('/learn')}>{t('nav.learn')}</Link>
                  <Link to="/meetups" className={navLinkCls('/meetups')}>{t('nav.meetups')}</Link>
                  <Link to="/locations" className={navLinkCls('/locations')}>{t('nav.locations')}</Link>
                  <Link to="/pricing" className={navLinkCls('/pricing')}>{t('nav.pricing')}</Link>
                </>
              )}

              {role === 'venue_owner' && (
                <>
                  <Link to="/dashboard/venue" className={navLinkCls('/dashboard/venue')}>{t('nav.studio')}</Link>
                  <Link to="/locations" className={navLinkCls('/locations')}>{t('nav.locations')}</Link>
                  <Link to="/meetups" className={navLinkCls('/meetups')}>{t('nav.meetups')}</Link>
                  <Link to="/learn" className={navLinkCls('/learn')}>{t('nav.learn')}</Link>
                  <Link to="/pricing" className={navLinkCls('/pricing')}>{t('nav.pricing')}</Link>
                </>
              )}

              {role === 'admin' && (
                <>
                  <Link to="/admin" className={navLinkCls('/admin')}>{t('nav.adminPanel')}</Link>
                  <Link to="/discover" className={navLinkCls('/discover')}>{t('nav.browseCopilot')}</Link>
                  <Link to="/casting-calls" className={navLinkCls('/casting-calls')}>{t('nav.castingCalls')}</Link>
                </>
              )}

              {!user && (
                <>
                  <Link to="/casting-calls" className={navLinkCls('/casting-calls')}>{t('nav.castingCalls')}</Link>
                  <Link to="/learn" className={navLinkCls('/learn')}>{t('nav.learn')}</Link>
                  <Link to="/locations" className={navLinkCls('/locations')}>{t('nav.locations')}</Link>
                  <Link to="/meetups" className={navLinkCls('/meetups')}>{t('nav.meetups')}</Link>
                  <Link to="/pricing" className={navLinkCls('/pricing')}>{t('nav.pricing')}</Link>
                </>
              )}

              {moreLinks.length > 0 && (
                <div className="relative" ref={moreDropdownRef}>
                  <button
                    onClick={() => setMoreDropdownOpen(!moreDropdownOpen)}
                    className="flex items-center gap-1 px-2.5 py-1.5 text-xs xl:text-sm font-medium whitespace-nowrap rounded-xl text-muted hover:text-ink hover:bg-surface-2 cursor-pointer"
                    aria-expanded={moreDropdownOpen}
                    aria-haspopup="true"
                  >
                    <span>{t('nav.more')}</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${moreDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {moreDropdownOpen && (
                    <div className="absolute left-0 mt-2 w-56 rounded-2xl bg-surface border border-line shadow-warm-hover p-1.5 z-50">
                      {moreLinks.map((item) => {
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.to}
                            to={item.to}
                            className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl whitespace-nowrap ${
                              isActive(item.to) ? 'bg-accent/15 text-accent-text font-semibold' : 'text-muted hover:text-ink hover:bg-surface-2'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 text-accent-text" />
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </nav>

            {/* Right Utilities */}
            <div className="hidden lg:flex items-center gap-1.5 flex-shrink-0">
              <button
                onClick={() => setSearchOpen(true)}
                aria-label={t('nav.globalSearchTitle')}
                title={t('nav.searchPlaceholder')}
                className="p-2 rounded-xl text-muted hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>

              <div className="flex items-center rounded-xl bg-surface border border-line p-0.5 text-[11px] font-semibold">
                {[
                  { code: 'en', label: 'EN', title: 'English' },
                  { code: 'mr', label: 'म', title: 'मराठी' },
                  { code: 'hi', label: 'हि', title: 'हिंदी' },
                ].map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLang(opt.code)}
                    className={`px-1.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      lang === opt.code ? 'bg-accent text-ink font-bold' : 'text-muted hover:text-ink'
                    }`}
                    title={opt.title}
                    aria-label={opt.title}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {token && user ? (
                <div className="flex items-center gap-1.5">
                  <Link
                    to="/messages"
                    aria-label={t('nav.messages')}
                    className={`relative p-2 rounded-xl text-muted hover:text-ink hover:bg-surface-2 transition-colors ${
                      isActive('/messages') ? 'text-accent-text bg-accent/10' : ''
                    }`}
                  >
                    <MessageSquare className="w-4 h-4" />
                    {unreadCount > 0 && <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-accent animate-pulse" />}
                  </Link>

                  <Link
                    to="/notifications"
                    aria-label={t('nav.notifications')}
                    className={`relative p-2 rounded-xl text-muted hover:text-ink hover:bg-surface-2 transition-colors ${
                      isActive('/notifications') ? 'text-accent-text bg-accent/10' : ''
                    }`}
                  >
                    <Bell className="w-4 h-4" />
                    {unreadNotifs > 0 && <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-maroon" />}
                  </Link>

                  {/* User Dropdown */}
                  <div className="relative" ref={dropdownRef}>
                    <button
                      onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                      className="flex items-center gap-2 p-1 pr-2.5 rounded-full bg-surface border border-line hover:border-accent shadow-xs transition-colors cursor-pointer"
                      aria-expanded={userDropdownOpen}
                      aria-haspopup="true"
                    >
                      <div className="w-7 h-7 rounded-full bg-surface-2 border border-accent/40 text-accent-text flex items-center justify-center font-serif font-bold text-xs uppercase">
                        {user.name?.charAt(0) || 'U'}
                      </div>
                      <div className="text-left text-xs max-w-[105px] truncate">
                        <div className="font-bold text-ink truncate flex items-center gap-1">
                          <span className="truncate">{user.name}</span>
                          {isPaidMember && <Award className="w-3 h-3 text-amber-600 flex-shrink-0" />}
                        </div>
                        <div className="text-[10px] text-muted truncate">{translateLabel(role)}</div>
                      </div>
                      <ChevronDown className="w-3.5 h-3.5 text-muted" />
                    </button>

                    {userDropdownOpen && (
                      <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-surface border border-line shadow-warm-hover p-2 z-50">
                        <div className="px-3 py-2 border-b border-line mb-1">
                          <div className="font-serif font-bold text-sm text-ink truncate">{user.name}</div>
                          <div className="text-[11px] text-muted truncate">{user.email}</div>
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            <Badge variant="saffron" size="xs">{translateLabel(role)}</Badge>
                            {isPaidMember && (
                              <Badge variant="pill" size="xs" className="bg-amber-100 text-amber-900 border-amber-400">
                                <Award className="w-2.5 h-2.5 mr-0.5 text-amber-700" />
                                {user.membership_tier === 'premium'
                                  ? t('common.premiumMember')
                                  : user.membership_tier === 'studio'
                                  ? translateLabel('studio')
                                  : t('common.proMember')}
                              </Badge>
                            )}
                          </div>
                        </div>

                        <div className="space-y-0.5 text-xs">
                          {role === 'artist' && (
                            <>
                              <Link to="/me/profile" className="flex items-center gap-2 px-3 py-2 rounded-xl text-muted hover:text-ink hover:bg-surface-2">
                                <User className="w-4 h-4 text-accent-text" /> {t('nav.myProfile')}
                              </Link>
                              <Link to="/dashboard/artist" className="flex items-center gap-2 px-3 py-2 rounded-xl text-muted hover:text-ink hover:bg-surface-2">
                                <Clapperboard className="w-4 h-4 text-accent-text" /> {t('nav.studio')}
                              </Link>
                              <Link to="/artist/availability" className="flex items-center gap-2 px-3 py-2 rounded-xl text-muted hover:text-ink hover:bg-surface-2">
                                <Calendar className="w-4 h-4 text-accent-text" /> {t('nav.availability')}
                              </Link>
                              <Link to="/artist/settings" className="flex items-center gap-2 px-3 py-2 rounded-xl text-muted hover:text-ink hover:bg-surface-2">
                                <Settings className="w-4 h-4 text-accent-text" /> {t('nav.settings')}
                              </Link>
                            </>
                          )}
                          {role === 'producer' && (
                            <>
                              <Link to="/dashboard/producer" className="flex items-center gap-2 px-3 py-2 rounded-xl text-muted hover:text-ink hover:bg-surface-2">
                                <Clapperboard className="w-4 h-4 text-accent-text" /> {t('producer.dashboardTitle')}
                              </Link>
                              <Link to="/projects" className="flex items-center gap-2 px-3 py-2 rounded-xl text-muted hover:text-ink hover:bg-surface-2">
                                <FolderOpen className="w-4 h-4 text-accent-text" /> {t('nav.projects')}
                              </Link>
                              <Link to="/producer/settings" className="flex items-center gap-2 px-3 py-2 rounded-xl text-muted hover:text-ink hover:bg-surface-2">
                                <Settings className="w-4 h-4 text-accent-text" /> {t('nav.settings')}
                              </Link>
                            </>
                          )}
                          {role === 'teacher' && (
                            <Link to="/dashboard/teacher" className="flex items-center gap-2 px-3 py-2 rounded-xl text-muted hover:text-ink hover:bg-surface-2">
                              <GraduationCap className="w-4 h-4 text-accent-text" /> {t('teacher.studioBadge')}
                            </Link>
                          )}
                          {role === 'venue_owner' && (
                            <Link to="/dashboard/venue" className="flex items-center gap-2 px-3 py-2 rounded-xl text-muted hover:text-ink hover:bg-surface-2">
                              <MapPin className="w-4 h-4 text-accent-text" /> {t('venue.studioBadge')}
                            </Link>
                          )}
                          {role === 'admin' && (
                            <Link to="/admin" className="flex items-center gap-2 px-3 py-2 rounded-xl text-muted hover:text-ink hover:bg-surface-2">
                              <ShieldCheck className="w-4 h-4 text-accent-text" /> {t('nav.adminPanel')}
                            </Link>
                          )}

                          <Link to="/billing" className="flex items-center gap-2 px-3 py-2 rounded-xl text-muted hover:text-ink hover:bg-surface-2 border-t border-line/50 mt-1">
                            <CreditCard className="w-4 h-4 text-accent-text" /> {t('nav.billing')}
                          </Link>
                        </div>

                        <div className="pt-1 mt-1 border-t border-line">
                          <button
                            onClick={handleLogout}
                            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-red-600 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                          >
                            <LogOut className="w-4 h-4" /> {t('nav.logout')}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link to="/login"><Button variant="ghost" size="sm" className="whitespace-nowrap">{t('nav.signIn')}</Button></Link>
                  <Link to="/register"><Button variant="primary" size="sm" className="whitespace-nowrap">{t('nav.joinEnsemble')}</Button></Link>
                </div>
              )}
            </div>

            {/* Mobile Utilities + Hamburger */}
            <div className="flex items-center gap-1 lg:hidden flex-shrink-0">
              <button onClick={() => setSearchOpen(true)} className="p-2 text-muted hover:text-ink" aria-label={t('nav.searchTrigger')}>
                <Search className="w-5 h-5" />
              </button>
              {token && user && (
                <Link to="/notifications" className="p-2 text-muted hover:text-ink relative" aria-label={t('nav.notifications')}>
                  <Bell className="w-5 h-5" />
                  {unreadNotifs > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-maroon" />}
                </Link>
              )}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-xl text-muted hover:text-ink hover:bg-surface-2"
                aria-label={t('nav.more')}
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-line bg-surface p-4 space-y-4">
            <div className="flex items-center justify-between px-2">
              <span className="text-xs font-semibold text-muted flex items-center gap-1">
                <Globe className="w-3.5 h-3.5" /> {t('nav.footer.languageLabel')}
              </span>
              <div className="flex gap-1">
                {['en', 'mr', 'hi'].map((c) => (
                  <button
                    key={c}
                    onClick={() => setLang(c)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${lang === c ? 'bg-accent text-ink' : 'bg-surface-2 text-muted'}`}
                  >
                    {c === 'en' ? 'English' : c === 'mr' ? 'मराठी' : 'हिंदी'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1 text-sm">
              {role === 'artist' && (
                <>
                  <Link to="/dashboard/artist" className="block px-3 py-2 rounded-xl font-semibold text-accent-text">{t('nav.studio')}</Link>
                  <Link to="/me/profile" className="block px-3 py-2 rounded-xl text-ink">{t('nav.myProfile')}</Link>
                  <Link to="/casting-calls" className="block px-3 py-2 rounded-xl text-muted">{t('nav.castingCalls')}</Link>
                  <Link to="/auditions" className="block px-3 py-2 rounded-xl text-muted">{t('nav.auditions')}</Link>
                  <Link to="/learn" className="block px-3 py-2 rounded-xl text-muted">{t('nav.learn')}</Link>
                  <Link to="/meetups" className="block px-3 py-2 rounded-xl text-muted">{t('nav.meetups')}</Link>
                  <Link to="/locations" className="block px-3 py-2 rounded-xl text-muted">{t('nav.locations')}</Link>
                  <Link to="/messages" className="block px-3 py-2 rounded-xl text-muted">{t('nav.messages')}</Link>
                  <Link to="/billing" className="block px-3 py-2 rounded-xl text-muted">{t('nav.billing')}</Link>
                </>
              )}
              {role === 'producer' && (
                <>
                  <Link to="/dashboard/producer" className="block px-3 py-2 rounded-xl font-semibold text-accent-text">{t('nav.dashboard')}</Link>
                  <Link to="/discover" className="block px-3 py-2 rounded-xl text-ink">{t('nav.browseCopilot')}</Link>
                  <Link to="/projects" className="block px-3 py-2 rounded-xl text-muted">{t('nav.projects')}</Link>
                  <Link to="/casting-calls" className="block px-3 py-2 rounded-xl text-muted">{t('nav.castingCalls')}</Link>
                  <Link to="/auditions" className="block px-3 py-2 rounded-xl text-muted">{t('nav.auditions')}</Link>
                  <Link to="/meetups" className="block px-3 py-2 rounded-xl text-muted">{t('nav.meetups')}</Link>
                  <Link to="/locations" className="block px-3 py-2 rounded-xl text-muted">{t('nav.locations')}</Link>
                  <Link to="/learn" className="block px-3 py-2 rounded-xl text-muted">{t('nav.learn')}</Link>
                  <Link to="/saved-artists" className="block px-3 py-2 rounded-xl text-muted">{t('nav.savedArtists')}</Link>
                  <Link to="/messages" className="block px-3 py-2 rounded-xl text-muted">{t('nav.messages')}</Link>
                  <Link to="/billing" className="block px-3 py-2 rounded-xl text-muted">{t('nav.billing')}</Link>
                </>
              )}
              {role === 'teacher' && (
                <>
                  <Link to="/dashboard/teacher" className="block px-3 py-2 rounded-xl font-semibold text-accent-text">{t('nav.studio')}</Link>
                  <Link to="/learn" className="block px-3 py-2 rounded-xl text-muted">{t('nav.learn')}</Link>
                  <Link to="/meetups" className="block px-3 py-2 rounded-xl text-muted">{t('nav.meetups')}</Link>
                  <Link to="/locations" className="block px-3 py-2 rounded-xl text-muted">{t('nav.locations')}</Link>
                  <Link to="/messages" className="block px-3 py-2 rounded-xl text-muted">{t('nav.messages')}</Link>
                  <Link to="/billing" className="block px-3 py-2 rounded-xl text-muted">{t('nav.billing')}</Link>
                </>
              )}
              {role === 'venue_owner' && (
                <>
                  <Link to="/dashboard/venue" className="block px-3 py-2 rounded-xl font-semibold text-accent-text">{t('nav.studio')}</Link>
                  <Link to="/locations" className="block px-3 py-2 rounded-xl text-muted">{t('nav.locations')}</Link>
                  <Link to="/meetups" className="block px-3 py-2 rounded-xl text-muted">{t('nav.meetups')}</Link>
                  <Link to="/billing" className="block px-3 py-2 rounded-xl text-muted">{t('nav.billing')}</Link>
                </>
              )}
              {role === 'admin' && (
                <>
                  <Link to="/admin" className="block px-3 py-2 rounded-xl font-semibold text-accent-text">{t('nav.adminPanel')}</Link>
                  <Link to="/discover" className="block px-3 py-2 rounded-xl text-muted">{t('nav.browseCopilot')}</Link>
                  <Link to="/casting-calls" className="block px-3 py-2 rounded-xl text-muted">{t('nav.castingCalls')}</Link>
                  <Link to="/learn" className="block px-3 py-2 rounded-xl text-muted">{t('nav.learn')}</Link>
                  <Link to="/locations" className="block px-3 py-2 rounded-xl text-muted">{t('nav.locations')}</Link>
                  <Link to="/meetups" className="block px-3 py-2 rounded-xl text-muted">{t('nav.meetups')}</Link>
                </>
              )}
              {!user && (
                <>
                  <Link to="/casting-calls" className="block px-3 py-2 rounded-xl text-muted">{t('nav.castingCalls')}</Link>
                  <Link to="/learn" className="block px-3 py-2 rounded-xl text-muted">{t('nav.learn')}</Link>
                  <Link to="/locations" className="block px-3 py-2 rounded-xl text-muted">{t('nav.locations')}</Link>
                  <Link to="/meetups" className="block px-3 py-2 rounded-xl text-muted">{t('nav.meetups')}</Link>
                  <Link to="/pricing" className="block px-3 py-2 rounded-xl text-muted">{t('nav.pricing')}</Link>
                </>
              )}
            </div>

            <div className="pt-3 border-t border-line">
              {token && user ? (
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-50 text-red-600 text-xs font-bold"
                >
                  <LogOut className="w-4 h-4" /> {t('nav.logout')} ({user.name})
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link to="/login" className="w-full"><Button variant="secondary" size="sm" className="w-full justify-center">{t('nav.signIn')}</Button></Link>
                  <Link to="/register" className="w-full"><Button variant="primary" size="sm" className="w-full justify-center">{t('nav.joinEnsemble')}</Button></Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
};
