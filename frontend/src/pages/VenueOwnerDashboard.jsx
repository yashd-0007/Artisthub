import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import {
  Building2,
  Calendar,
  IndianRupee,
  Eye,
  Plus,
  Check,
  X,
  Sparkles,
  Award,
  MapPin,
} from 'lucide-react';

export const VenueOwnerDashboard = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, translateLabel, formatNumber, formatCurrency, formatDate } = useLanguage();

  const [data, setData] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [counterDraft, setCounterDraft] = useState({});

  const [form, setForm] = useState({
    name: '',
    category: 'Heritage Wadas & Forts',
    description: '',
    city: 'Pune',
    area: '',
    address: '',
    capacity: 50,
    price_per_day: 25000,
    price_half_day: 15000,
    amenities: 'Power, Parking, Washrooms, Green Room',
    suitable_for: 'Film, Ad, Web Series',
    rules: 'No structural alterations. Wrap by 10 PM.',
  });

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [res, catRes] = await Promise.all([
        api.getVenueOwnerDashboard(),
        api.getVenueCategories().catch(() => ({ categories: [] })),
      ]);
      setData(res);
      setCategories(catRes.categories || []);
    } catch (err) {
      showToast(err.message || t('venueOwner.dashboardLoadError', 'Unable to load venue dashboard.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleCreateListing = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 3 || form.description.trim().length < 10) {
      showToast(t('venueOwner.enterNameDescription', 'Enter a location name and description (10+ characters).'), 'error');
      return;
    }
    setCreating(true);
    try {
      await api.createVenueListing({
        name: form.name.trim(),
        category: form.category,
        description: form.description.trim(),
        city: form.city,
        area: form.area,
        address: form.address,
        latitude: 18.5204,
        longitude: 73.8567,
        capacity: Number(form.capacity) || 40,
        price_per_day: Number(form.price_per_day) || 0,
        price_half_day: Number(form.price_half_day) || 0,
        amenities: form.amenities.split(',').map((s) => s.trim()).filter(Boolean),
        suitable_for: form.suitable_for.split(',').map((s) => s.trim()).filter(Boolean),
        rules: form.rules,
        gallery: [],
      });
      showToast(t('venueOwner.listingCreated', 'Shooting location listed!'), 'success');
      setShowCreate(false);
      setForm({ ...form, name: '', description: '', area: '', address: '' });
      await loadDashboard();
    } catch (err) {
      showToast(err.message || t('venueOwner.listingFailed', 'Could not create listing.'), 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleBookingAction = async (bookingId, action) => {
    try {
      const payload = { action };
      if (action === 'counter_offer') {
        const price = Number(counterDraft[bookingId]);
        if (!price || price <= 0) {
          showToast(t('venueOwner.validCounterOffer', 'Enter a valid counter-offer price in INR.'), 'error');
          return;
        }
        payload.counter_price_inr = price;
        payload.note = 'Counter-offer sent from Venue Owner Studio';
      }
      await api.respondVenueBooking(bookingId, payload);
      showToast(t('venueOwner.bookingUpdated', { action: translateLabel(action), defaultValue: `Booking ${action.replace('_', ' ')} updated!` }), 'success');
      await loadDashboard();
    } catch (err) {
      showToast(err.message || t('venueOwner.respondFailed', 'Failed to respond to booking.'), 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 space-y-6">
        <div className="h-28 rounded-[20px] bg-[var(--surface)] border border-[var(--line)] animate-pulse" />
        <div className="h-72 rounded-[20px] bg-[var(--surface)] border border-[var(--line)] animate-pulse" />
      </div>
    );
  }

  const stats = data?.stats || {};
  const listings = data?.listings || [];
  const bookings = data?.bookings || [];

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <div className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="accent">{t('venueOwner.studioBadge', 'Venue & Set Owner Studio')}</Badge>
              {user?.membership_tier && user.membership_tier !== 'free' && (
                <Badge variant="primary">
                  <Award className="w-3 h-3 mr-1" /> {t(`pricing.plan_venue_${user.membership_tier}_name`, user.membership_name || t('venue.featuredVenueBadge', 'Featured Venue'))}
                </Badge>
              )}
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[var(--ink)]">
              {user?.name} — {t('venueOwner.locationsAndBookings', 'Locations & Bookings')}
            </h1>
            <p className="text-sm text-[var(--muted)]">
              {t('venueOwner.studioSubtitle', 'Manage your shooting locations, calendar availability, producer booking requests, and earnings.')}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" size="sm" onClick={() => setShowCreate((v) => !v)}>
              <Plus className="w-4 h-4 mr-1" /> {showCreate ? t('venueOwner.closeForm', 'Close Form') : t('venueOwner.addNewLocation', 'Add New Location')}
            </Button>
            <Link to="/pricing">
              <Button variant="primary" size="sm">
                <Sparkles className="w-4 h-4 mr-1" /> {t('venueOwner.featuredListingBtn', 'Featured Listing')}
              </Button>
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          {[
            { label: t('venueOwner.statListings', 'Active Listings'), value: formatNumber(stats.listings_count || 0), icon: Building2 },
            { label: t('venueOwner.statPending', 'Pending Requests'), value: formatNumber(stats.pending_requests || 0), icon: Calendar },
            { label: t('venueOwner.statConfirmed', 'Confirmed Shoots'), value: formatNumber(stats.confirmed_bookings || 0), icon: Check },
            { label: t('venueOwner.statEarnings', 'Projected Earnings'), value: formatCurrency(stats.total_earnings_inr || 0), icon: IndianRupee },
          ].map((s) => (
            <div key={s.label} className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-5">
              <div className="flex items-center justify-between text-xs text-[var(--muted)] mb-2">
                <span>{s.label}</span>
                <s.icon className="w-4 h-4 text-[var(--accent-text)]" />
              </div>
              <p className="font-serif text-2xl sm:text-3xl font-semibold text-[var(--ink)] tabular-nums">{s.value}</p>
            </div>
          ))}
        </div>

        {showCreate && (
          <form onSubmit={handleCreateListing} className="mt-6 bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-[var(--ink)]">{t('venueOwner.addLocationHeading', 'Add a Shooting Location')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <input
                type="text"
                placeholder={t('venueOwner.locationNamePlaceholder', 'Location Name')}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
              />
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
              >
                {(categories.length ? categories : ['Heritage Wadas & Forts', 'Studios & Floors', 'Bungalows']).map((c) => (
                  <option key={c} value={c}>{translateLabel(c)}</option>
                ))}
              </select>
              <input
                type="text"
                placeholder={t('venueOwner.cityPlaceholder', 'City (e.g. Pune)')}
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
              />
              <input
                type="text"
                placeholder={t('venueOwner.areaPlaceholder', 'Area / Neighbourhood')}
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
                className="px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
              />
              <input
                type="number"
                placeholder={t('venueOwner.fullDayRatePlaceholder', 'Full Day Rate ₹')}
                value={form.price_per_day}
                onChange={(e) => setForm({ ...form, price_per_day: e.target.value })}
                className="px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
              />
              <input
                type="number"
                placeholder={t('venue.crewSizeLabel', 'Crew Capacity')}
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                className="px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
              />
            </div>
            <textarea
              rows={3}
              placeholder={t('venueOwner.descriptionPlaceholder', 'Describe lighting, architecture, power backup, acoustics...')}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
            />
            <div className="flex justify-end">
              <Button type="submit" variant="primary" disabled={creating}>
                {creating ? t('castingCalls.publishing', 'Publishing...') : t('venueOwner.publishLocationBtn', 'Publish Location')}
              </Button>
            </div>
          </form>
        )}

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Listings */}
          <div className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6">
            <h2 className="font-serif text-xl font-semibold text-[var(--ink)] mb-4">{t('venueOwner.myListingsHeading', { count: formatNumber(listings.length), defaultValue: `My Listed Venues (${listings.length})` })}</h2>
            {listings.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">{t('venueOwner.noListingsYet', 'No locations added yet. Click "Add New Location" above.')}</p>
            ) : (
              <div className="space-y-3">
                {listings.map((v) => (
                  <div key={v.id} className="p-4 rounded-2xl bg-[var(--surface-2)] border border-[var(--line)] flex items-center justify-between gap-3">
                    <div>
                      <Badge variant="accent">{translateLabel(v.category)}</Badge>
                      <h3 className="font-serif text-base font-semibold text-[var(--ink)] mt-1">{v.name}</h3>
                      <p className="text-xs text-[var(--muted)]">
                        {v.area ? `${v.area}, ` : ''}{translateLabel(v.city)} • {formatCurrency(v.price_per_day || 0)}{t('locations.perDayShort', '/day')}
                      </p>
                    </div>
                    <Link to={`/locations/${v.id}`}>
                      <Button variant="secondary" size="sm">{t('common.view', 'View')}</Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Booking Requests */}
          <div className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6">
            <h2 className="font-serif text-xl font-semibold text-[var(--ink)] mb-4">{t('venueOwner.bookingRequestsHeading', { count: formatNumber(bookings.length), defaultValue: `Booking Requests (${bookings.length})` })}</h2>
            {bookings.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">{t('venueOwner.noBookingsYet', 'No producer booking requests yet.')}</p>
            ) : (
              <div className="space-y-3">
                {bookings.map((b) => (
                  <div key={b.id} className="p-4 rounded-2xl bg-[var(--surface-2)] border border-[var(--line)] space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm text-[var(--ink)]">{b.project_name}</p>
                        <p className="text-xs text-[var(--accent-text)]">{b.venue_name} • {b.producer_name}</p>
                        <p className="text-xs text-[var(--muted)]">{formatDate(b.start_date)} → {formatDate(b.end_date)} ({t('venueOwner.crewCountShort', { count: formatNumber(b.crew_size || 0), defaultValue: `${b.crew_size} crew` })})</p>
                      </div>
                      <Badge variant={b.status === 'accepted' ? 'success' : b.status === 'declined' ? 'error' : 'accent'}>
                        {translateLabel(b.status)}
                      </Badge>
                    </div>

                    {b.notes && <p className="text-xs text-[var(--ink)]/80">{b.notes}</p>}

                    {b.status === 'pending' && (
                      <div className="pt-2 border-t border-[var(--line)] flex flex-wrap items-center gap-2">
                        <Button variant="primary" size="sm" onClick={() => handleBookingAction(b.id, 'accept')}>
                          {t('common.accept', 'Accept')}
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => handleBookingAction(b.id, 'decline')}>
                          {t('common.decline', 'Decline')}
                        </Button>
                        <div className="flex items-center gap-1 ml-auto">
                          <input
                            type="number"
                            placeholder={t('venueOwner.counterPlaceholder', 'Counter ₹')}
                            value={counterDraft[b.id] || ''}
                            onChange={(e) => setCounterDraft({ ...counterDraft, [b.id]: e.target.value })}
                            className="w-24 px-2 py-1 rounded-lg bg-[var(--surface)] border border-[var(--line)] text-xs"
                          />
                          <Button variant="secondary" size="sm" onClick={() => handleBookingAction(b.id, 'counter_offer')}>
                            {t('venueOwner.counterBtn', 'Counter')}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default VenueOwnerDashboard;
