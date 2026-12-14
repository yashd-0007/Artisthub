import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { OrnamentalDivider } from '../components/common/OrnamentalDivider';
import { useLanguage } from '../context/LanguageContext';
import { Sparkles, ArrowRight, Heart, Award, ShieldCheck, MapPin } from 'lucide-react';

export const About = () => {
  const { t } = useLanguage();
  return (
    <div className="py-12 md:py-20 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
      
      {/* Header */}
      <div className="text-center space-y-4">
        <Badge variant="saffron" size="sm">{t('pages.aboutKicker', 'आमच्याबद्दल • About Us')}</Badge>
        <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl font-bold text-ink tracking-tight">
          {t('pages.aboutTitlePrefix', 'Dedicated to the living heritage of')}{' '}
          <span className="italic font-normal text-accent-text">{t('pages.aboutTitleHighlight', "Maharashtra's performers.")}</span>
        </h1>
        <p className="text-base sm:text-lg text-muted font-light leading-relaxed max-w-2xl mx-auto">
          {t('pages.aboutSubtitle', 'ArtistHub is an independent talent discovery platform designed specifically for the unique theatrical and cinematic ecosystem of Pune, Mumbai, Kolhapur, and regional Maharashtra.')}
        </p>
      </div>

      <OrnamentalDivider label={t('pages.aboutDivider', 'दृष्टिकोन')} />

      {/* Story Sections */}
      <div className="space-y-12 text-sm sm:text-base text-muted leading-relaxed font-normal">
        <div className="p-8 rounded-card bg-surface border border-line shadow-warm space-y-4">
          <h2 className="font-serif text-2xl font-bold text-ink">
            {t('pages.aboutImperativeTitle', 'The Regional Imperative')}
          </h2>
          <p>
            {t('pages.aboutImperativeP1', "For decades, Indian casting infrastructure has been monopolized by centralized, generic talent portals tailored to high-volume commercial ads and Hindi cinema extras. Performing artists hailing from Maharashtra's legendary 180-year-old Sangeet Natak academies, experimental theatre repertoires in Pune, and regional character ensembles were forced to condense lifelong artistic discipline into superficial follower tallies.")}
          </p>
          <p>
            {t('pages.aboutImperativeP2', 'ArtistHub was born out of conversations with Marathi theatre veterans, FTII cinematographers, and independent directors who demanded an editorial, dignity-first discovery medium where craft speaks before follower count.')}
          </p>
        </div>

        {/* Core Values */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-card bg-surface border border-line shadow-warm space-y-3">
            <div className="w-10 h-10 rounded-xl bg-accent/15 text-accent-text flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <h3 className="font-serif text-lg font-bold text-ink">{t('pages.aboutValue1Title', 'Credit Authenticity')}</h3>
            <p className="text-xs text-muted leading-relaxed">
              {t('pages.aboutValue1Desc', 'We verify stage productions, state competition accolades, and film credits to ensure producers engage genuine performers.')}
            </p>
          </div>

          <div className="p-6 rounded-card bg-surface border border-line shadow-warm space-y-3">
            <div className="w-10 h-10 rounded-xl bg-accent/15 text-accent-text flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <h3 className="font-serif text-lg font-bold text-ink">{t('pages.aboutValue2Title', 'Dialect Rigor')}</h3>
            <p className="text-xs text-muted leading-relaxed">
              {t('pages.aboutValue2Desc', 'From Puneri standard Marathi to Kolhapuri, Varhadi, and Malvani nuances, language authenticity is treated as a core skill.')}
            </p>
          </div>

          <div className="p-6 rounded-card bg-surface border border-line shadow-warm space-y-3">
            <div className="w-10 h-10 rounded-xl bg-accent/15 text-accent-text flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-serif text-lg font-bold text-ink">{t('pages.aboutValue3Title', 'Zero Exploitation')}</h3>
            <p className="text-xs text-muted leading-relaxed">
              {t('pages.aboutValue3Desc', 'No intermediary agent commission cuts. Producers and artists communicate directly with dignity and transparency.')}
            </p>
          </div>
        </div>
      </div>

      {/* CTA Box */}
      <div className="p-8 sm:p-12 rounded-card bg-surface-2 border border-line text-center space-y-4">
        <h3 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
          {t('pages.aboutCtaTitle', 'Be Part of the Cultural Renaissance')}
        </h3>
        <p className="text-xs sm:text-sm text-muted max-w-xl mx-auto">
          {t('pages.aboutCtaDesc', 'Whether you are an actor preparing your next stage monologue or a director casting a regional feature, the ensemble awaits.')}
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <Link to="/register">
            <Button variant="primary" size="md">{t('pages.joinArtistHub', 'Join ArtistHub')}</Button>
          </Link>
          <Link to="/contact">
            <Button variant="secondary" size="md">{t('pages.getInTouch', 'Get in Touch')}</Button>
          </Link>
        </div>
      </div>

    </div>
  );
};
