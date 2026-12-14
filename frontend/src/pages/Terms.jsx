import React from 'react';
import { Badge } from '../components/common/Badge';
import { useLanguage } from '../context/LanguageContext';

export const Terms = () => {
  const { t } = useLanguage();
  return (
    <div className="py-12 md:py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
      <div className="text-center space-y-2 pb-6 border-b border-line">
        <Badge variant="saffron" size="xs">{t('pages.termsBadge', 'Terms of Service • सेवा अटी')}</Badge>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink">
          {t('pages.termsHeading', 'Terms of Service & Code of Conduct')}
        </h1>
        <p className="text-xs text-muted">{t('pages.termsMeta', 'Effective Date: November 2026 • Governed by the Laws of Maharashtra, India')}</p>
      </div>

      <div className="p-8 rounded-card bg-surface border border-line shadow-warm space-y-6 text-xs sm:text-sm text-muted leading-relaxed font-normal">
        <section className="space-y-2">
          <h2 className="font-serif text-lg font-bold text-ink">{t('pages.termsS1Title', '1. Acceptance of Terms')}</h2>
          <p>{t('pages.termsS1Body', 'By accessing or registering an account on ArtistHub, you agree to abide by these Terms of Service. If you do not accept these provisions, please discontinue use of the platform.')}</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg font-bold text-ink">{t('pages.termsS2Title', '2. Authenticity of Credits and Repertoire')}</h2>
          <p>{t('pages.termsS2Body', 'Artists agree to represent truthful performance credits, theatrical repertory experience, and educational credentials. Knowingly misrepresenting awards, national honors, or major screen credits is grounds for immediate profile suspension.')}</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg font-bold text-ink">{t('pages.termsS3Title', '3. Ethical Casting Standard')}</h2>
          <p>{t('pages.termsS3Body', 'Producers agree to utilize ArtistHub strictly for legitimate theatrical, cinematic, or media auditions. Solicitations requiring upfront audition fees, exploitative side tests, or misleading project details are strictly prohibited and subject to legal referral.')}</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg font-bold text-ink">{t('pages.termsS4Title', '4. Intellectual Property')}</h2>
          <p>{t('pages.termsS4Body', 'Artists retain full ownership of uploaded video monologues, headshots, and creative materials. By posting media, artists grant ArtistHub a non-exclusive license solely to display portfolios to audition coordinators on the platform.')}</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-serif text-lg font-bold text-ink">{t('pages.termsS5Title', '5. Community Flagging & Reporting')}</h2>
          <p>{t('pages.termsS5Body', 'Any user may report suspicious casting notices, fraudulent profiles, or abusive communications using the on-page Report tool. Reports are audited by human moderators within 24 hours.')}</p>
        </section>

        <div className="pt-4 border-t border-line text-[11px] text-muted">
          {t('pages.termsLegalContact', 'For legal inquiries, contact:')}{' '}
          <strong className="text-ink">legal@artisthub.in</strong>.{' '}
          {t('pages.termsJurisdiction', 'Jurisdiction: Courts of Pune, Maharashtra.')}
        </div>
      </div>
    </div>
  );
};
