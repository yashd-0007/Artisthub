import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { Search, X, GraduationCap, MapPin, Megaphone, Calendar, User } from 'lucide-react';

export const GlobalSearchModal = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { t, translateLabel } = useLanguage();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setResults(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!query.trim()) {
      setResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.globalSearch(query.trim());
        setResults(res);
      } catch {
        setResults(null);
      } finally {
        setLoading(false);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [query]);

  if (!isOpen) return null;

  const go = (path) => {
    onClose();
    navigate(path);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4 bg-ink/50 backdrop-blur-xs" onClick={onClose}>
      <div className="w-full max-w-2xl bg-surface border border-line rounded-3xl shadow-warm-hover overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 px-5 py-4 border-b border-line bg-surface-2">
          <Search className="w-5 h-5 text-accent-text flex-shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('nav.searchPlaceholder')}
            className="flex-1 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
          />
          <button onClick={onClose} aria-label={t('common.close')} className="p-1.5 rounded-lg hover:bg-bg text-muted hover:text-ink cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-4">
          {!query.trim() && (
            <p className="text-xs text-muted text-center py-6">
              {t('nav.globalSearchEmpty')}
            </p>
          )}
          {loading && <p className="text-xs text-muted text-center py-6">{t('common.loading')}</p>}
          {results && !loading && (
            <>
              {results.casting_calls?.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted mb-1.5 px-2">{t('nav.castingCalls')}</div>
                  {results.casting_calls.map((c) => (
                    <button key={c.id} onClick={() => go(c.link)} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-surface-2 text-left cursor-pointer">
                      <Megaphone className="w-4 h-4 text-accent-text" />
                      <div>
                        <div className="text-sm font-semibold text-ink">{c.title}</div>
                        <div className="text-xs text-muted">{c.project} • {translateLabel(c.city)}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {results.teachers?.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted mb-1.5 px-2">{t('nav.learn')}</div>
                  {results.teachers.map((tc) => (
                    <button key={tc.id} onClick={() => go(tc.link)} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-surface-2 text-left cursor-pointer">
                      <GraduationCap className="w-4 h-4 text-accent-text" />
                      <div>
                        <div className="text-sm font-semibold text-ink">{tc.name}</div>
                        <div className="text-xs text-muted">{translateLabel(tc.category)} • {translateLabel(tc.city)}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {results.venues?.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted mb-1.5 px-2">{t('nav.locations')}</div>
                  {results.venues.map((v) => (
                    <button key={v.id} onClick={() => go(v.link)} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-surface-2 text-left cursor-pointer">
                      <MapPin className="w-4 h-4 text-accent-text" />
                      <div>
                        <div className="text-sm font-semibold text-ink">{v.name}</div>
                        <div className="text-xs text-muted">{translateLabel(v.category)} • {translateLabel(v.city)}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {results.meetups?.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted mb-1.5 px-2">{t('nav.meetups')}</div>
                  {results.meetups.map((m) => (
                    <button key={m.id} onClick={() => go(m.link)} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-surface-2 text-left cursor-pointer">
                      <Calendar className="w-4 h-4 text-accent-text" />
                      <div>
                        <div className="text-sm font-semibold text-ink">{m.title}</div>
                        <div className="text-xs text-muted">{translateLabel(m.city)}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {results.artists?.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted mb-1.5 px-2">{t('nav.browseTalent')}</div>
                  {results.artists.map((a) => (
                    <button key={a.id} onClick={() => go(a.link)} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-surface-2 text-left cursor-pointer">
                      <User className="w-4 h-4 text-accent-text" />
                      <div>
                        <div className="text-sm font-semibold text-ink">{a.name}</div>
                        <div className="text-xs text-muted">{(a.professions || []).map(translateLabel).join(', ')} • {translateLabel(a.city)}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {!results.teachers?.length && !results.venues?.length && !results.casting_calls?.length && !results.meetups?.length && !results.artists?.length && (
                <p className="text-xs text-muted text-center py-6">
                  {t('nav.globalSearchNoResults', { query })}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
