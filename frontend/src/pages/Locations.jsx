import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import {
  MapPin,
  Search,
  List,
  Map as MapIcon,
  Star,
  Bookmark,
  Users,
  CheckCircle2,
  Building2,
} from 'lucide-react';

const CITY_OPTIONS = ['All', 'Pune', 'Mumbai', 'Kolhapur', 'Nashik', 'Konkan', 'Lonavala'];
const AMENITY_OPTIONS = ['All', 'Power', 'Parking', 'Green Room', 'Generator', 'Washrooms', 'AC', 'Soundproofing'];

export const Locations = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, translateLabel, formatNumber, formatCurrency } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [categories, setCategories] = useState([]);
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'list' | 'map'

  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [city, setCity] = useState(searchParams.get('city') || 'All');
  const [amenity, setAmenity] = useState(searchParams.get('amenity') || 'All');
  const [maxBudget, setMaxBudget] = useState(searchParams.get('max_budget') || '');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [date, setDate] = useState(searchParams.get('date') || '');

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);

  useEffect(() => {
    api.getVenueCategories()
      .then((res) => setCategories(res.categories || []))
      .catch(() => {});
  }, []);

  const fetchVenues = async (overrides = {}) => {
    setLoading(true);
    setError(null);
    const activeCat = overrides.category !== undefined ? overrides.category : category;
    const activeCity = overrides.city !== undefined ? overrides.city : city;
    const activeAmenity = overrides.amenity !== undefined ? overrides.amenity : amenity;
    const activeBudget = overrides.maxBudget !== undefined ? overrides.maxBudget : maxBudget;
    const activeSearch = overrides.search !== undefined ? overrides.search : search;
    const activeDate = overrides.date !== undefined ? overrides.date : date;

    const params = {};
    if (activeCat && activeCat !== 'All') params.category = activeCat;
    if (activeCity && activeCity !== 'All') params.city = activeCity;
    if (activeAmenity && activeAmenity !== 'All') params.amenity = activeAmenity;
    if (activeBudget && !Number.isNaN(Number(activeBudget))) params.max_budget = Number(activeBudget);
    if (activeSearch.trim()) params.search = activeSearch.trim();
    if (activeDate) params.date = activeDate;

    const next = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => next.set(k, String(v)));
    setSearchParams(next, { replace: true });

    try {
      const res = await api.getVenues(params);
      setVenues(res.items || []);
    } catch (err) {
      setError(err.message || t('locations.loadError', 'Unable to load shooting locations.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVenues();
  }, [category, city, amenity]);

  // Mount / update Leaflet OpenStreetMap when map is visible
  useEffect(() => {
    if (viewMode === 'list' || !mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      mapInstanceRef.current = L.map(mapContainerRef.current, {
        center: [18.95, 73.35],
        zoom: 7,
        scrollWheelZoom: false,
      });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(mapInstanceRef.current);
      markersLayerRef.current = L.layerGroup().addTo(mapInstanceRef.current);
    }

    const layer = markersLayerRef.current;
    layer.clearLayers();

    const coords = [];
    venues.forEach((v) => {
      const lat = Number(v.latitude);
      const lng = Number(v.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        coords.push([lat, lng]);
        const marker = L.circleMarker([lat, lng], {
          radius: 9,
          fillColor: '#5B1A24',
          color: '#E8A33D',
          weight: 2.5,
          opacity: 1,
          fillOpacity: 0.9,
        });
        marker.bindPopup(
          `<div style="font-family:Inter,sans-serif;min-width:170px">
            <div style="font-weight:700;color:#1C1917;margin-bottom:2px">${v.name}</div>
            <div style="font-size:12px;color:#6B6258">${translateLabel(v.city)} • ${formatCurrency(v.price_per_day || 0)}${t('locations.perDayShort', '/day')}</div>
            <a href="/locations/${v.id}" style="display:inline-block;margin-top:6px;font-size:12px;font-weight:600;color:#B45F0A">${t('locations.viewLocationLink', 'View Location →')}</a>
          </div>`
        );
        marker.addTo(layer);
      }
    });

    if (coords.length > 0 && mapInstanceRef.current) {
      const bounds = L.latLngBounds(coords);
      mapInstanceRef.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 12 });
    }
    setTimeout(() => {
      mapInstanceRef.current?.invalidateSize();
    }, 100);
  }, [venues, viewMode]);

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  const handleToggleSave = async (e, venueId) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      showToast(t('locations.signInToSave', 'Please sign in to save locations.'), 'info');
      return;
    }
    try {
      const res = await api.toggleSaveVenue(venueId);
      setVenues((prev) => prev.map((v) => (v.id === venueId ? { ...v, is_saved: res.saved } : v)));
      showToast(res.saved ? t('locations.savedToast', 'Location saved.') : t('locations.removedToast', 'Removed from saved.'), 'success');
    } catch (err) {
      showToast(err.message || t('locations.saveError', 'Unable to save location.'), 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-20">
      <section className="border-b border-[var(--line)] bg-[var(--surface)]/75 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-xs font-medium text-[var(--accent-text)] mb-3">
                <Building2 className="w-3.5 h-3.5" />
                <span>{t('locations.heroTagline', 'चित्रीकरण स्थळे • Maharashtra Film & Event Venues')}</span>
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[var(--ink)] tracking-tight">
                {t('locations.headingPrefix', 'Shooting Locations &')} <span className="italic text-[var(--accent-text)]">{t('locations.headingHighlight', 'Venues')}</span>
              </h1>
              <p className="mt-2 text-[var(--muted)] max-w-2xl text-sm sm:text-base">
                {t('locations.subtitle', 'Heritage wadas, soundstages, Konkan coastlines, cafes, and rehearsal auditoriums curated for films, web series, ads, and meetups.')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {user?.role === 'venue_owner' && (
                <Link to="/dashboard/venue">
                  <Button variant="primary" size="sm">{t('locations.manageMyLocations', 'Manage My Locations')}</Button>
                </Link>
              )}
              <div className="inline-flex rounded-xl bg-[var(--surface-2)] border border-[var(--line)] p-1">
                {[
                  { id: 'split', label: t('locations.viewMapList', 'Map + List') },
                  { id: 'list', label: t('locations.viewList', 'List'), icon: List },
                  { id: 'map', label: t('locations.viewMap', 'Map'), icon: MapIcon },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setViewMode(m.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      viewMode === m.id
                        ? 'bg-[var(--maroon)] text-[var(--maroon-ink)]'
                        : 'text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {user?.role === 'artist' && (
            <div className="mt-4 px-4 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-xs text-[var(--muted)]">
              {t('locations.artistReadOnlyNotice', 'Artist View: You can browse shooting locations and venue specs in read-only mode. Only producers/directors can submit shoot booking requests.')}
            </div>
          )}

          {/* Filters */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchVenues();
            }}
            className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 bg-[var(--surface)] p-4 rounded-[20px] border border-[var(--line)] shadow-sm"
          >
            <div className="lg:col-span-2 relative">
              <Search className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('locations.searchPlaceholder', 'Search wada, studio, beach, area...')}
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
              />
            </div>

            <select
              aria-label={t('common.city', 'City')}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="px-3 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
            >
              {CITY_OPTIONS.map((c) => (
                <option key={c} value={c}>{c === 'All' ? t('common.allCities', 'All Cities') : translateLabel(c)}</option>
              ))}
            </select>

            <select
              aria-label={t('locations.amenityAria', 'Amenity')}
              value={amenity}
              onChange={(e) => setAmenity(e.target.value)}
              className="px-3 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
            >
              {AMENITY_OPTIONS.map((a) => (
                <option key={a} value={a}>{a === 'All' ? t('locations.anyAmenity', 'Any Amenity') : translateLabel(a)}</option>
              ))}
            </select>

            <input
              type="date"
              aria-label={t('locations.availableDateAria', 'Available on date')}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
            />

            <div className="flex gap-2">
              <input
                type="number"
                placeholder={t('locations.maxPerDayPlaceholder', 'Max ₹/day')}
                value={maxBudget}
                onChange={(e) => setMaxBudget(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
              />
              <Button type="submit" variant="primary" size="md">{t('common.go', 'Go')}</Button>
            </div>
          </form>

          {/* Category Chips */}
          <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {['All', ...categories].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  category === cat
                    ? 'bg-[var(--maroon)] text-[var(--maroon-ink)] border-[var(--maroon)]'
                    : 'bg-[var(--surface)] text-[var(--muted)] border-[var(--line)] hover:border-[var(--accent-text)]'
                }`}
              >
                {cat === 'All' ? t('common.all', 'All') : translateLabel(cat)}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-80 rounded-[20px] bg-[var(--surface)] border border-[var(--line)] animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-10 text-center">
            <p className="text-[var(--ink)] font-medium mb-3">{error}</p>
            <Button variant="primary" onClick={() => fetchVenues()}>{t('common.retry', 'Retry')}</Button>
          </div>
        ) : (
          <div className={`grid gap-6 ${viewMode === 'split' ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'}`}>
            {/* Cards List */}
            {viewMode !== 'map' && (
              <div className={viewMode === 'split' ? 'lg:col-span-7 space-y-4' : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'}>
                {venues.length === 0 ? (
                  <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-10 text-center col-span-full">
                    <h2 className="font-serif text-xl font-semibold text-[var(--ink)]">{t('locations.emptyTitle', 'No locations match those filters')}</h2>
                    <Button
                      variant="secondary"
                      className="mt-4"
                      onClick={() => {
                        setCategory('All');
                        setCity('All');
                        setAmenity('All');
                        setMaxBudget('');
                        setSearch('');
                        setDate('');
                        fetchVenues({ category: 'All', city: 'All', amenity: 'All', maxBudget: '', search: '', date: '' });
                      }}
                    >
                      {t('locations.showAll', 'Show All Locations')}
                    </Button>
                  </div>
                ) : (
                  venues.map((venue) => (
                    <Link
                      key={venue.id}
                      to={`/locations/${venue.id}`}
                      className={`group bg-[var(--surface)] rounded-[20px] border border-[var(--line)] overflow-hidden shadow-sm hover:-translate-y-0.5 hover:border-[var(--accent-text)] hover:shadow-lg transition-all flex ${
                        viewMode === 'split' ? 'flex-col sm:flex-row' : 'flex-col'
                      }`}
                    >
                      <div className={`relative bg-[var(--surface-2)] shrink-0 ${viewMode === 'split' ? 'sm:w-52 h-44 sm:h-auto' : 'h-48 w-full'}`}>
                        {venue.gallery?.[0] ? (
                          <img
                            src={venue.gallery[0]}
                            alt={venue.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[var(--muted)] font-serif">
                            {translateLabel(venue.category)}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleToggleSave(e, venue.id)}
                          aria-label={t('locations.saveAria', { name: venue.name, defaultValue: `Save ${venue.name}` })}
                          className="absolute top-3 right-3 p-2 rounded-full bg-[var(--surface)]/90 border border-[var(--line)] text-[var(--ink)]"
                        >
                          <Bookmark className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <Badge variant="accent">{translateLabel(venue.category)}</Badge>
                            {venue.is_featured && <Badge variant="primary">{t('locations.featuredBadge', 'Featured')}</Badge>}
                            {venue.is_sample && <Badge variant="default">{t('learn.sampleBadge', 'Sample')}</Badge>}
                          </div>
                          <h2 className="font-serif text-lg font-semibold text-[var(--ink)] group-hover:text-[var(--accent-text)]">
                            {venue.name}
                          </h2>
                          <p className="text-xs text-[var(--muted)] mt-1 inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                            {venue.area ? `${venue.area}, ` : ''}{translateLabel(venue.city)} • {t('locations.upToCrew', { count: formatNumber(venue.capacity || 0), defaultValue: `Up to ${venue.capacity} crew` })}
                          </p>
                          <div className="mt-2.5 flex flex-wrap gap-1">
                            {(venue.amenities || []).slice(0, 4).map((am) => (
                              <span key={am} className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--line)]">
                                {translateLabel(am)}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-[var(--line)] flex items-center justify-between">
                          <div>
                            <span className="font-serif text-base font-semibold text-[var(--ink)] tabular-nums">
                              {formatCurrency(venue.price_per_day || 0)}
                            </span>
                            <span className="text-xs text-[var(--muted)]"> {t('locations.perDay', '/ day')}</span>
                          </div>
                          <span className="text-xs font-medium text-[var(--accent-text)]">
                            {venue.rating ? `★ ${venue.rating.toFixed(1)} • ` : ''}{t('locations.inspectLink', 'Inspect →')}
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            )}

            {/* OpenStreetMap + Leaflet Map */}
            {viewMode !== 'list' && (
              <div className={viewMode === 'split' ? 'lg:col-span-5' : 'w-full'}>
                <div className="sticky top-24 bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-3 shadow-sm">
                  <div className="flex items-center justify-between px-2 pb-2 text-xs text-[var(--muted)]">
                    <span className="font-medium text-[var(--ink)]">{t('locations.mapHeader', { count: formatNumber(venues.length), defaultValue: `OpenStreetMap Locations (${venues.length})` })}</span>
                    <span>{t('locations.clickPinsHint', 'Click pins to preview')}</span>
                  </div>
                  <div
                    ref={mapContainerRef}
                    className={`w-full rounded-2xl overflow-hidden border border-[var(--line)] z-0 ${
                      viewMode === 'map' ? 'h-[540px]' : 'h-[480px]'
                    }`}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Locations;
