import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { useLanguage } from '../context/LanguageContext';
import { AlertCircle, RotateCcw, Home } from 'lucide-react';

export const ServerError = () => {
  const { t } = useLanguage();
  return (
    <div className="min-h-[calc(100vh-160px)] flex items-center justify-center px-4 py-16 text-center bg-hero-glow">
      <div className="max-w-md space-y-6">
        <div className="w-16 h-16 rounded-3xl bg-surface border border-line text-accent-text flex items-center justify-center mx-auto shadow-warm">
          <AlertCircle className="w-8 h-8" />
        </div>

        <div>
          <span className="text-xs uppercase tracking-widest text-accent-text font-semibold block mb-2">
            {t('errors.500Kicker', 'Backstage Interruption (500 Error)')}
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink mb-2">
            {t('errors.500Title', 'A temporary glitch behind the scenes')}
          </h1>
          <p className="text-xs sm:text-sm text-muted leading-relaxed font-normal">
            {t('errors.500Body', 'Our systems encountered an unexpected hiccup. The stage managers have been notified and are attending to the cue.')}
          </p>
        </div>

        <div className="flex items-center justify-center gap-3 pt-2">
          <Button variant="primary" size="md" onClick={() => window.location.reload()}>
            <RotateCcw className="w-4 h-4 mr-1.5" />
            {t('errors.reloadScene', 'Reload Scene')}
          </Button>
          <Link to="/">
            <Button variant="secondary" size="md">
              <Home className="w-4 h-4 mr-1.5" />
              {t('auth.returnHome', 'Return Home')}
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};
