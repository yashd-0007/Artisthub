import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { OrnamentalDivider } from '../components/common/OrnamentalDivider';
import { useLanguage } from '../context/LanguageContext';
import { 
  Sparkles, 
  ArrowRight, 
  CheckCircle2, 
  Clapperboard, 
  Film, 
  Users, 
  Layers, 
  ShieldCheck, 
  Award,
  Search,
  MessageSquare,
  Lock
} from 'lucide-react';

export const HowItWorks = () => {
  const [roleTab, setRoleTab] = useState('artist');
  const { t, formatNumber } = useLanguage();

  return (
    <div className="py-12 md:py-20 space-y-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-surface border border-line text-xs font-semibold text-accent-text shadow-sm">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{t('pages.howKicker', 'कार्यपद्धती • The ArtistHub Standard')}</span>
        </div>
        <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl font-bold text-ink tracking-tight">
          {t('pages.howHeadingPrefix', 'Casting built for')}{' '}
          <span className="italic font-normal text-accent-text">{t('pages.howHeadingHighlight', 'the Indian stage & screen.')}</span>
        </h1>
        <p className="text-base sm:text-lg text-muted font-light leading-relaxed">
          {t('pages.howIntro', 'From Bharat Natya Mandir in Pune to Film City in Mumbai, ArtistHub replaces chaotic middlemen and unverified claims with verifiable credit histories, structured casting pipelines, and direct artistic collaborations.')}
        </p>

        {/* Persona Switcher Tabs */}
        <div className="pt-6">
          <div className="inline-flex p-1 bg-surface-2 rounded-2xl border border-line shadow-xs">
            <button
              onClick={() => setRoleTab('artist')}
              className={`px-6 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all ${
                roleTab === 'artist'
                  ? 'bg-accent text-ink shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {t('home.tabForArtists', 'For Performing Artists & Crew')}
            </button>
            <button
              onClick={() => setRoleTab('producer')}
              className={`px-6 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all ${
                roleTab === 'producer'
                  ? 'bg-accent text-ink shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {t('home.tabForProducers', 'For Producers & Casting Directors')}
            </button>
          </div>
        </div>
      </div>

      <OrnamentalDivider label={t('pages.howDivider', 'प्रक्रिया')} />

      {/* Role-Specific Steps */}
      {roleTab === 'artist' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="p-8 rounded-card bg-surface border border-line shadow-warm space-y-4 relative">
            <div className="w-12 h-12 rounded-2xl bg-accent text-ink flex items-center justify-center font-serif font-bold text-2xl shadow-sm">
              {formatNumber(1)}
            </div>
            <h3 className="font-serif text-2xl font-bold text-ink">
              {t('pages.howA1Title', 'Curate Your Verified Repertoire')}
            </h3>
            <p className="text-sm text-muted leading-relaxed font-normal">
              {t('pages.howA1Desc', 'List verifiable stage credits (Natak academy performances, state awards), screen productions, dialect fluencies (Puneri, Kolhapuri, Varhadi, Konkani), and high-resolution showreels.')}
            </p>
            <ul className="space-y-2 pt-2 text-xs text-muted">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{t('pages.howA1Bullet1', 'Multi-step profile builder with live completeness meter')}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{t('pages.howA1Bullet2', 'Audition showreels & theatrical monologue video embeds')}</span>
              </li>
            </ul>
          </div>

          <div className="p-8 rounded-card bg-surface border border-line shadow-warm space-y-4 relative">
            <div className="w-12 h-12 rounded-2xl bg-accent text-ink flex items-center justify-center font-serif font-bold text-2xl shadow-sm">
              {formatNumber(2)}
            </div>
            <h3 className="font-serif text-2xl font-bold text-ink">
              {t('pages.howA2Title', 'Matched to Authentic Auditions')}
            </h3>
            <p className="text-sm text-muted leading-relaxed font-normal">
              {t('pages.howA2Desc', 'Casting directors across Maharashtra search by craft, regional hub, dialect fluency, and specific theatre experience—not social media algorithms or follower vanity metrics.')}
            </p>
            <ul className="space-y-2 pt-2 text-xs text-muted">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{t('pages.howA2Bullet1', 'Discoverable in Casting Copilot structured talent queries')}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{t('pages.howA2Bullet2', 'Granular visibility control (Public or Audition-Only)')}</span>
              </li>
            </ul>
          </div>

          <div className="p-8 rounded-card bg-surface border border-line shadow-warm space-y-4 relative">
            <div className="w-12 h-12 rounded-2xl bg-accent text-ink flex items-center justify-center font-serif font-bold text-2xl shadow-sm">
              {formatNumber(3)}
            </div>
            <h3 className="font-serif text-2xl font-bold text-ink">
              {t('pages.howA3Title', 'Direct Contact & Audition Sides')}
            </h3>
            <p className="text-sm text-muted leading-relaxed font-normal">
              {t('pages.howA3Desc', 'Receive verified casting invitations, script sides, and schedule callbacks directly in your private inbox without intermediary commission deductions.')}
            </p>
            <ul className="space-y-2 pt-2 text-xs text-muted">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{t('pages.howA3Bullet1', 'Private producer-to-artist messaging inbox')}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{t('pages.howA3Bullet2', 'Live status alerts when your portfolio is shortlisted')}</span>
              </li>
            </ul>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="p-8 rounded-card bg-surface border border-line shadow-warm space-y-4 relative">
            <div className="w-12 h-12 rounded-2xl bg-accent text-ink flex items-center justify-center font-serif font-bold text-2xl shadow-sm">
              {formatNumber(1)}
            </div>
            <h3 className="font-serif text-2xl font-bold text-ink">
              {t('pages.howP1Title', 'Define Production Requirements')}
            </h3>
            <p className="text-sm text-muted leading-relaxed font-normal">
              {t('pages.howP1Desc', 'Post character roles with exact artistic criteria: age brackets, dialect mastery, stage combat, Natyasangeet vocal capability, and city availability.')}
            </p>
            <ul className="space-y-2 pt-2 text-xs text-muted">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{t('pages.howP1Bullet1', 'Structured requirements with must-have & nice-to-have filters')}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{t('pages.howP1Bullet2', 'Casting Copilot AI natural-language requirement parser')}</span>
              </li>
            </ul>
          </div>

          <div className="p-8 rounded-card bg-surface border border-line shadow-warm space-y-4 relative">
            <div className="w-12 h-12 rounded-2xl bg-accent text-ink flex items-center justify-center font-serif font-bold text-2xl shadow-sm">
              {formatNumber(2)}
            </div>
            <h3 className="font-serif text-2xl font-bold text-ink">
              {t('pages.howP2Title', 'Evaluate Real Credits & Tapes')}
            </h3>
            <p className="text-sm text-muted leading-relaxed font-normal">
              {t('pages.howP2Desc', 'Search vetted talent across Pune, Mumbai, Kolhapur, and Nashik. Review authentic stage recordings, monologue videos, and verified directorial references.')}
            </p>
            <ul className="space-y-2 pt-2 text-xs text-muted">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{t('pages.howP2Bullet1', 'Side-by-side candidate comparison matrix')}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{t('pages.howP2Bullet2', 'Explanations derived strictly from real verified profile fields')}</span>
              </li>
            </ul>
          </div>

          <div className="p-8 rounded-card bg-surface border border-line shadow-warm space-y-4 relative">
            <div className="w-12 h-12 rounded-2xl bg-accent text-ink flex items-center justify-center font-serif font-bold text-2xl shadow-sm">
              {formatNumber(3)}
            </div>
            <h3 className="font-serif text-2xl font-bold text-ink">
              {t('pages.howP3Title', 'Organize on Casting Kanban')}
            </h3>
            <p className="text-sm text-muted leading-relaxed font-normal">
              {t('pages.howP3Desc', 'Track candidates effortlessly across 4 audition milestones: Considering, Shortlisted, Contacted, and Hired, complete with internal casting notes.')}
            </p>
            <ul className="space-y-2 pt-2 text-xs text-muted">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{t('pages.howP3Bullet1', 'Dynamic status synchronization backed by MongoDB')}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{t('pages.howP3Bullet2', '1-click outreach draft generator for respectful correspondence')}</span>
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Trust & Safety Highlights */}
      <div className="rounded-card bg-surface-2 border border-line p-8 sm:p-12">
        <div className="max-w-3xl mx-auto text-center space-y-4">
          <Badge variant="saffron" size="sm">{t('pages.howTrustBadge', 'Authenticity Guarantee')}</Badge>
          <h2 className="font-serif text-3xl font-bold text-ink">
            {t('pages.howTrustTitle', 'Ethical Casting & Zero Exploitation')}
          </h2>
          <p className="text-sm text-muted leading-relaxed font-normal">
            {t('pages.howTrustDesc', 'ArtistHub operates under strict community guidelines: self-declared optional identity details, zero harassment tolerance, verified production houses, and prompt moderation of flagged listings.')}
          </p>
          <div className="pt-4 flex flex-wrap justify-center gap-4">
            <Link to="/register">
              <Button variant="primary" size="md">
                {t('pages.createFreeProfile', 'Create Free Profile')}
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </Link>
            <Link to="/discover">
              <Button variant="secondary" size="md">
                {t('pages.browseVerifiedDir', 'Browse Verified Directory')}
              </Button>
            </Link>
          </div>
        </div>
      </div>

    </div>
  );
};
