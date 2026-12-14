import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { useLanguage } from '../context/LanguageContext';
import { Clapperboard, Compass } from 'lucide-react';

export const NotFound = () => {
  const { t } = useLanguage();
  return (
    <div className="min-h-[calc(100vh-160px)] flex items-center justify-center px-4 py-16 text-center bg-hero-glow">
      <div className="max-w-md space-y-6">
        <div className="w-16 h-16 rounded-3xl bg-surface border border-line text-accent-text flex items-center justify-center mx-auto shadow-warm">
          <Clapperboard className="w-8 h-8" />
        </div>

        <div>
          <span className="text-xs uppercase tracking-widest text-accent-text font-semibold block mb-2">
            {t('errors.404Kicker', 'Scene Not In Script (404)')}
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink mb-2">
            {t('errors.404Title', 'This stage is dark')}
          </h1>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            {t('errors.404Body', 'The page, artist portfolio, or casting call you are searching for does not exist or has concluded its run.')}
          </p>
        </div>

        <div className="flex items-center justify-center gap-3">
          <Link to="/">
            <Button variant="primary" size="md">
              {t('errors.returnToEnsemble', 'Return to Ensemble')}
            </Button>
          </Link>
          <Link to="/discover">
            <Button variant="secondary" size="md">
              <Compass className="w-4 h-4 mr-1.5" />
              {t('nav.browseTalent', 'Browse Talent')}
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};
