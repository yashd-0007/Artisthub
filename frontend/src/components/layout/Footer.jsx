import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, Globe } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export const Footer = () => {
  const { user } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const isProducerOrAdmin = user?.role === 'producer' || user?.role === 'admin';
  const isArtist = user?.role === 'artist';

  return (
    <footer className="bg-surface-2 border-t border-line text-muted pt-16 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-10 mb-12">
          {/* Brand Col */}
          <div className="space-y-4">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-surface border border-accent/40 flex items-center justify-center text-accent-text shadow-sm">
                <span className="font-serif font-bold text-lg leading-none">A</span>
              </div>
              <div>
                <span className="font-serif text-2xl font-bold tracking-tight text-ink">
                  Artist<span className="text-accent-text">Hub</span>
                </span>
                <span className="text-[10px] text-accent-text/80 font-serif italic ml-1">{t('common.devanagariLabel')}</span>
              </div>
            </Link>
            <p className="text-xs text-muted leading-relaxed font-normal">
              {t('nav.footer.tagline')}
            </p>
            <div className="text-xs text-accent-text font-medium">
              {t('nav.footer.regionalHubs')}
            </div>

            {/* Footer Language Switcher */}
            <div className="pt-2">
              <div className="text-[11px] font-semibold text-ink mb-1.5 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-accent-text" />
                <span>{t('nav.footer.languageLabel')}</span>
              </div>
              <div className="inline-flex rounded-xl bg-surface border border-line p-0.5 text-xs">
                {[
                  { code: 'en', label: 'English' },
                  { code: 'mr', label: 'मराठी' },
                  { code: 'hi', label: 'हिंदी' },
                ].map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLang(opt.code)}
                    className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                      lang === opt.code ? 'bg-accent text-ink font-bold' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* For Artists & Learners */}
          <div className="space-y-3">
            <h4 className="font-serif text-sm font-semibold uppercase tracking-wider text-ink">
              {t('nav.footer.forTalent')}
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/how-it-works" className="hover:text-accent-text transition-colors">
                  {t('nav.footer.method')}
                </Link>
              </li>
              <li>
                <Link to="/pricing?role=artist" className="hover:text-accent-text transition-colors">
                  {t('nav.footer.artistPlans')}
                </Link>
              </li>
              <li>
                <Link to="/learn" className="hover:text-accent-text transition-colors">
                  {t('nav.footer.learnMentors')}
                </Link>
              </li>
              <li>
                <Link to="/casting-calls" className="hover:text-accent-text transition-colors">
                  {t('nav.footer.castingCallsBoard')}
                </Link>
              </li>
              <li>
                <Link to={isArtist ? '/dashboard/artist' : '/register?role=artist'} className="hover:text-accent-text transition-colors">
                  {isArtist ? t('nav.footer.artistStudio') : t('auth.registerBtn')}
                </Link>
              </li>
              {isArtist && (
                <>
                  <li>
                    <Link to="/artist/availability" className="hover:text-accent-text transition-colors">
                      {t('nav.availability')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/artist/settings" className="hover:text-accent-text transition-colors">
                      {t('nav.settings')}
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </div>

          {/* For Producers & Venues */}
          <div className="space-y-3">
            <h4 className="font-serif text-sm font-semibold uppercase tracking-wider text-ink">
              {t('nav.footer.forProducers')}
            </h4>
            <ul className="space-y-2 text-xs">
              {isProducerOrAdmin ? (
                <>
                  <li>
                    <Link to="/discover" className="hover:text-accent-text transition-colors">
                      {t('nav.footer.discoverTalent')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/projects" className="hover:text-accent-text transition-colors">
                      {t('nav.projects')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/saved-artists" className="hover:text-accent-text transition-colors">
                      {t('nav.savedArtists')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/dashboard/producer" className="hover:text-accent-text transition-colors">
                      {t('nav.footer.castingSuite')}
                    </Link>
                  </li>
                </>
              ) : isArtist ? (
                <li className="text-[11px] text-muted leading-relaxed">
                  {t('errors.producerAreaToast')}
                </li>
              ) : (
                <>
                  <li>
                    <Link to="/login?role=producer&redirect=/discover" className="hover:text-accent-text transition-colors">
                      {t('nav.footer.discoverTalent')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/register?role=producer" className="hover:text-accent-text transition-colors">
                      {t('auth.roleProducerTitle')}
                    </Link>
                  </li>
                </>
              )}
              <li>
                <Link to="/locations" className="hover:text-accent-text transition-colors">
                  {t('nav.footer.shootingLocations')}
                </Link>
              </li>
              <li>
                <Link to="/meetups" className="hover:text-accent-text transition-colors">
                  {t('nav.footer.weeklyMeetups')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Company & Policies */}
          <div className="space-y-3">
            <h4 className="font-serif text-sm font-semibold uppercase tracking-wider text-ink">
              {t('nav.footer.companyLegal')}
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/about" className="hover:text-accent-text transition-colors">
                  {t('nav.footer.about')}
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-accent-text transition-colors">
                  {t('nav.footer.contact')}
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-accent-text transition-colors">
                  {t('nav.footer.privacy')}
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-accent-text transition-colors">
                  {t('nav.footer.terms')}
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-accent-text transition-colors">
                  {t('nav.pricing')}
                </Link>
              </li>
              <li>
                <Link to="/refund-policy" className="hover:text-accent-text transition-colors">
                  {t('nav.footer.refund')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-line/70 flex flex-col sm:flex-row items-center justify-between text-xs text-muted gap-4">
          <p>{t('nav.footer.copyright', { year: new Date().getFullYear() })}</p>
          <div className="flex items-center gap-1 text-ink font-medium">
            <span>{t('common.brandTagline')}</span>
            <Heart className="w-3.5 h-3.5 text-accent-text inline fill-accent-text ml-1" />
          </div>
        </div>
      </div>
    </footer>
  );
};
