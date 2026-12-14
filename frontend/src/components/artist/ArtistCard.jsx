import React from 'react';
import { MapPin, Languages, Clapperboard, Sparkles, Award, ShieldCheck } from 'lucide-react';
import { Badge } from '../common/Badge';
import { ImageWithFallback } from '../common/ImageWithFallback';
import { useLanguage } from '../../context/LanguageContext';

export const ArtistCard = ({ artist, onSelect, priority = false }) => {
  const { t, translateLabel, formatNumber } = useLanguage();
  const latestCredit = artist.experiences?.[0];
  const photoUrl = artist.avatar || artist.media?.find(m => m.type === 'image')?.url || artist.media?.[0]?.url;

  return (
    <div
      tabIndex={0}
      role="article"
      aria-label={`${artist.name} — ${artist.professions.map(translateLabel).join(', ')}`}
      onClick={() => onSelect && onSelect(artist)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect && onSelect(artist);
        }
      }}
      className="group relative bg-surface border border-line rounded-card overflow-hidden shadow-warm transition-all duration-300 ease-rich hover:border-accent hover:-translate-y-1 hover:shadow-warm-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text focus-visible:ring-offset-2 focus-visible:ring-offset-bg cursor-pointer flex flex-col"
    >
      {/* Portrait First Image Container (Fixed 4:5 Aspect Ratio) */}
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-surface-2">
        <ImageWithFallback
          src={photoUrl}
          alt={`Portrait of ${artist.name}`}
          name={artist.name}
          aspect="4:5"
          aspectClass="aspect-[4/5]"
          priority={priority}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          objectPosition="object-top"
          zoomOnHover={true}
        />
        {/* Soft bottom gradient overlay for the name - strengthened for high contrast on bright portraits */}
        <div className="absolute inset-0 bg-gradient-to-t from-ink/95 via-ink/65 to-transparent opacity-95 group-hover:opacity-90 transition-opacity pointer-events-none" />

        {/* Top Badges */}
        <div className="absolute top-3 inset-x-3 flex items-start justify-between gap-2 pointer-events-none">
          <Badge variant="pill" size="xs" className="shadow-sm bg-surface/95 text-ink border border-line/80 backdrop-blur-sm shrink-0">
            <MapPin className="w-2.5 h-2.5 mr-1 text-accent-text" />
            <span className="text-ink font-semibold">{translateLabel(artist.city)}</span>
          </Badge>
          <div className="flex flex-col items-end gap-1">
            {(artist.membership_tier === 'pro' || artist.membership_tier === 'premium') && (
              <Badge variant="saffron" size="xs" className="shadow-sm bg-amber-100/95 text-amber-900 border-amber-400">
                <Award className="w-2.5 h-2.5 mr-0.5 text-amber-700" />
                {artist.membership_tier === 'premium' ? t('common.premiumMember') : t('common.proMember')}
              </Badge>
            )}
            {artist.is_verified && (
              <Badge variant="pill" size="xs" className="shadow-sm bg-emerald-50/95 text-emerald-800 border-emerald-300">
                <ShieldCheck className="w-2.5 h-2.5 mr-0.5 text-emerald-700" />
                {t('common.verifiedBadge')}
              </Badge>
            )}
            {artist.availability && (
              <Badge variant="success" size="xs" className="shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mr-1.5 animate-pulse" />
                {translateLabel(artist.availability)}
              </Badge>
            )}
          </div>
        </div>

        {/* Bottom Floating Info Over Image */}
        <div className="absolute bottom-3 inset-x-3 text-left">
          <div className="flex flex-wrap gap-1 mb-1.5">
            {artist.professions.map((prof, i) => (
              <span
                key={i}
                className="text-[11px] font-semibold tracking-wide uppercase px-2 py-0.5 rounded-md bg-accent/25 text-amber-200 border border-accent/40 backdrop-blur-sm shadow-sm"
              >
                {translateLabel(prof)}
              </span>
            ))}
          </div>
          <h3 className="font-serif text-xl font-bold text-white tracking-tight drop-shadow-sm group-hover:text-amber-200 transition-colors">
            {artist.name}
          </h3>
        </div>
      </div>

      {/* Editorial Card Body */}
      <div className="p-4 flex flex-col flex-1 justify-between bg-surface">
        <div>
          {/* Languages - Pill Outlines */}
          <div className="flex flex-wrap items-center gap-1.5 mb-3">
            <Languages className="w-3.5 h-3.5 text-accent-text flex-shrink-0 mr-1" />
            {artist.languages.map((langItem, idx) => (
              <span
                key={idx}
                className="text-[11px] px-2 py-0.5 rounded-full border border-line text-muted bg-surface-2 font-medium"
              >
                {translateLabel(langItem)}
              </span>
            ))}
          </div>

          {/* Micro-bio / Headline */}
          <p className="text-xs text-muted line-clamp-2 leading-relaxed mb-3">
            {artist.headline || artist.bio}
          </p>
        </div>

        {/* Latest Credit Footer */}
        {latestCredit && (
          <div className="pt-2.5 border-t border-line/70 flex items-center justify-between text-[11px] text-muted">
            <div className="flex items-center gap-1.5 truncate">
              <Clapperboard className="w-3.5 h-3.5 text-accent-text flex-shrink-0" />
              <span className="truncate">
                <strong className="text-ink font-semibold">{latestCredit.title}</strong> ({latestCredit.type})
              </span>
            </div>
            <span className="text-muted/80 flex-shrink-0 ml-2 font-serif tabular-nums font-medium">{latestCredit.year}</span>
          </div>
        )}

        {/* Casting Copilot Match Score & Reasons */}
        {artist.score !== undefined && (
          <div className="pt-2 mt-2 border-t border-line/60 space-y-1 text-left">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-accent-text">
                <Sparkles className="w-3 h-3 text-accent-text" />
                <span>{t('producer.matchScore', { score: formatNumber(artist.score) })}</span>
              </span>
              <span className="text-[10px] text-muted uppercase tracking-wider font-semibold">
                {t('producer.copilotTitle')}
              </span>
            </div>
            {artist.reasons_matched && artist.reasons_matched.length > 0 && (
              <p className="text-[10px] text-emerald-800 line-clamp-1 leading-tight">
                <span className="font-semibold text-emerald-900">{t('producer.matchedLabel')}:</span> {artist.reasons_matched.slice(0, 2).map(translateLabel).join(' • ')}
              </p>
            )}
            {artist.reasons_missing && artist.reasons_missing.length > 0 && (
              <p className="text-[10px] text-muted line-clamp-1 leading-tight">
                <span className="font-semibold text-ink/75">{t('producer.missingLabel')}:</span> {artist.reasons_missing.slice(0, 1).map(translateLabel).join(' • ')}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
