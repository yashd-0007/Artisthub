import React from 'react';
import { Badge } from '../components/common/Badge';
import { useLanguage } from '../context/LanguageContext';

export const Privacy = () => {
  const { t } = useLanguage();
  return (
    <div className="py-12 md:py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
      <div className="text-center space-y-2 pb-6 border-b border-line">
        <Badge variant="saffron" size="xs">{t('pages.privacyBadge', 'Privacy Policy • गोपनीयता धोरण')}</Badge>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink">
          {t('pages.privacyHeading', 'Privacy Policy & Talent Data Protections')}
        </h1>
        <p className="text-xs text-muted">{t('pages.privacyMeta', 'Effective Date: November 2026 • Compliant with Indian IT Rules & DPDP Act')}</p>
      </div>

      <div className="p-8 rounded-card bg-surface border border-line shadow-warm space-y-6 text-xs sm:text-sm text-muted leading-relaxed font-normal">
        <section className="space-y-2">
          <h2 className="font-serif text-lg font-bold text-ink">{t('pages.privacyS1Title', '1. Purpose and Scope')}</h2>
          <p>{t('pages.privacyS1Body', 'ArtistHub operates as a specialized talent discovery directory for the Indian performing arts, specifically connecting artists (actors, singers, dancers, cinematographers, writers, editors) with verified producers and directors across Pune, Mumbai, and Maharashtra. This policy governs how we collect, store, and process portfolio and personal data.')}</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg font-bold text-ink">{t('pages.privacyS2Title', '2. Self-Declared & Optional Profile Attributes')}</h2>
          <p>{t('pages.privacyS2Body', 'We strictly believe that personal demographic indicators (such as gender, specific age, or appearance metrics) are entirely optional and self-declared. Artists may update, hide, or remove these at any time. Private profiles are never indexed in public directory searches.')}</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg font-bold text-ink">{t('pages.privacyS3Title', '3. Direct Messaging and Communications')}</h2>
          <p>{t('pages.privacyS3Body', 'Correspondence between verified producers and artists conducted through ArtistHub is private. We do not sell, license, or transfer communication transcripts to third-party advertisers or recruitment agencies.')}</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg font-bold text-ink">{t('pages.privacyS4Title', '4. Cloud Storage and Media Security')}</h2>
          <p>{t('pages.privacyS4Body', 'Portfolio headshots, audition showreels, and resume PDFs are encrypted and hosted on secure media delivery infrastructure. Users maintain full copyright of their creative reels and may delete assets at will.')}</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg font-bold text-ink">{t('pages.privacyS5Title', '5. Account Deletion and Right to be Forgotten')}</h2>
          <p>{t('pages.privacyS5Body', 'Under your account settings, you have the unilateral right to permanently deactivate your profile and erase your portfolio records from our database.')}</p>
        </section>

        <div className="pt-4 border-t border-line text-[11px] text-muted">
          {t('pages.privacyContactPrefix', 'For privacy inquiries or grievance redressal, contact our Data Protection Officer at:')}{' '}
          <strong className="text-ink">dpo@artisthub.in</strong>.
        </div>
      </div>
    </div>
  );
};
