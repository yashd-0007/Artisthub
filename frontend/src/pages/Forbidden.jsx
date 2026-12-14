import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { useLanguage } from '../context/LanguageContext';
import { ShieldAlert, Compass, Home } from 'lucide-react';

export const Forbidden = () => {
  const { t } = useLanguage();
  return (
    <div className="min-h-[calc(100vh-160px)] flex items-center justify-center px-4 py-16 text-center bg-hero-glow">
      <div className="max-w-md space-y-6">
        <div className="w-16 h-16 rounded-3xl bg-surface border border-red-200 text-red-600 flex items-center justify-center mx-auto shadow-warm">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div>
          <span className="text-xs uppercase tracking-widest text-red-600 font-semibold block mb-2">
            {t('errors.403Kicker', 'Restricted Stage (403 Forbidden)')}
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink mb-2">
            {t('errors.403Title', 'Access Reserved')}
          </h1>
          <p className="text-xs sm:text-sm text-muted leading-relaxed font-normal">
            {t('errors.403Body', 'Your current account role does not have permission to enter this stage. This view is restricted to specific verified personas.')}
          </p>
        </div>

        <div className="flex items-center justify-center gap-3 pt-2">
          <Link to="/">
            <Button variant="primary" size="md">
              <Home className="w-4 h-4 mr-1.5" />
              {t('auth.returnHome', 'Return Home')}
            </Button>
          </Link>
          <Link to="/discover">
            <Button variant="secondary" size="md">
              <Compass className="w-4 h-4 mr-1.5" />
              {t('errors.browseDirectory', 'Browse Directory')}
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};
