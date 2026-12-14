import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { ArtistCard } from '../components/artist/ArtistCard';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Bookmark, Compass, ArrowRight, Trash2 } from 'lucide-react';
import api from '../services/api';

export const SavedArtists = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [savedArtists, setSavedArtists] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadSaved = async () => {
      setLoading(true);
      try {
        // Load initial batch of verified artists to simulate saved bookmarks
        const res = await api.browseArtists({ limit: 4 });
        setSavedArtists(res?.items || []);
      } catch (e) {
        // quiet fallback
      } finally {
        setLoading(false);
      }
    };
    loadSaved();
  }, []);

  const handleRemove = (id) => {
    setSavedArtists(prev => prev.filter(a => a.id !== id && a._id !== id));
    showToast(t('producer.removedBookmarkToast', "Artist removed from your saved bookmarks."), "info");
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-line">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs text-accent-text font-semibold uppercase tracking-wider mb-1">
            <Bookmark className="w-3.5 h-3.5" />
            <span>{t('producer.savedKicker', 'Producer Talent Bookmarks')}</span>
          </div>
          <h1 className="font-serif text-3xl font-bold text-ink">
            {t('producer.savedTitle', 'Saved Artists & Profiles')}
          </h1>
          <p className="text-xs text-muted mt-0.5">
            {t('producer.savedSubtitle', 'Quickly reference vetted regional talent for upcoming production auditions.')}
          </p>
        </div>

        <Link to="/discover">
          <Button variant="secondary" size="sm">
            <Compass className="w-4 h-4 mr-1.5" /> {t('producer.discoverMoreBtn', 'Discover More Talent')}
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="py-20 text-center">
          <div className="w-10 h-10 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-xs text-muted font-medium">{t('producer.loadingBookmarks', 'Loading saved talent bookmarks...')}</p>
        </div>
      ) : savedArtists.length === 0 ? (
        <div className="p-12 text-center rounded-card bg-surface border border-line shadow-warm space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-accent/15 text-accent-text flex items-center justify-center mx-auto">
            <Bookmark className="w-6 h-6" />
          </div>
          <h3 className="font-serif text-xl font-bold text-ink">{t('producer.noSavedTitle', 'No Saved Artists Yet')}</h3>
          <p className="text-xs text-muted max-w-sm mx-auto font-normal">
            {t('producer.noSavedDesc', 'Bookmark interesting actors, singers, and cinematographers while exploring the regional talent directory.')}
          </p>
          <Link to="/discover">
            <Button variant="primary" size="sm">
              {t('producer.exploreDirectoryBtn', 'Explore Talent Directory')}
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {savedArtists.map((artist) => (
            <div key={artist.id || artist._id} className="relative group">
              <ArtistCard artist={artist} onSelect={() => {}} />
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemove(artist.id || artist._id);
                }}
                className="absolute top-3 right-3 p-2 bg-surface/90 backdrop-blur-sm border border-line rounded-xl text-muted hover:text-red-600 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
                title={t('producer.removeSavedTooltip', 'Remove from saved')}
                aria-label={t('producer.removeSavedTooltip', 'Remove from saved')}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

    </div>
  );
};
