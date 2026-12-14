import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { TranslatableText } from '../components/common/TranslatableText';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import {
  ArrowLeft,
  MapPin,
  Users,
  Bookmark,
  Star,
  Calendar,
  ShieldAlert,
  CheckCircle2,
  Send,
  FileText,
} from 'lucide-react';

export const VenueDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, translateLabel, formatNumber, formatCurrency, formatDate } = useLanguage();

  const [venue, setVenue] = useState(null);
  const [myBookings, setMyBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [bookingForm, setBookingForm] = useState({
    start_date: '',
    end_date: '',
    project_name: '',
    shoot_type: 'Film / Web Series',
    crew_size: 20,
    notes: '',
  });
  const [submittingBooking, setSubmittingBooking] = useState(false);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const canBook = user && ['producer', 'admin'].includes(user.role);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getVenueDetail(id);
      setVenue(data);
      document.title = t('venue.detailTitle', { name: data.name, defaultValue: `${data.name} • Locations • ArtistHub` });
      if (canBook) {
        const bRes = await api.getMyVenueBookings().catch(() => ({ items: [] }));
        setMyBookings((bRes.items || []).filter((b) => b.venue_id === id));
      }
    } catch (err) {
      setError(err.message || t('venue.notFoundError', 'Location not found.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id, user?.role]);

  const handleSave = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      const res = await api.toggleSaveVenue(id);
      setVenue((prev) => ({ ...prev, is_saved: res.saved }));
      showToast(res.saved ? t('locations.savedToast', 'Location saved.') : t('locations.removedToast', 'Removed from saved.'), 'success');
    } catch (err) {
      showToast(err.message || t('common.actionFailed', 'Action failed.'), 'error');
    }
  };

  const handleBook = async (e) => {
    e.preventDefault();
    if (!canBook) {
      showToast(t('venue.onlyProducerBook', 'Only Producers/Directors can book shooting locations.'), 'error');
      return;
    }
    if (!bookingForm.start_date || !bookingForm.end_date || bookingForm.project_name.trim().length < 2) {
      showToast(t('venue.selectDatesProject', 'Please select dates and enter a project name.'), 'error');
      return;
    }
    setSubmittingBooking(true);
    try {
      await api.bookVenue(id, {
        ...bookingForm,
        crew_size: Number(bookingForm.crew_size) || 20,
      });
      showToast(t('venue.bookingRequestSent', 'Shoot booking request sent to the venue owner!'), 'success');
      setBookingForm({
        start_date: '',
        end_date: '',
        project_name: '',
        shoot_type: 'Film / Web Series',
        crew_size: 20,
        notes: '',
      });
      await loadData();
    } catch (err) {
      showToast(err.message || t('venue.bookingFailed', 'Failed to submit booking request.'), 'error');
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleReview = async (e) => {
    e.preventDefault();
    const eligible = myBookings.find((b) => ['accepted', 'completed'].includes(b.status));
    if (!eligible) {
      showToast(t('venue.reviewRequiresBooking', 'Reviews require a confirmed booking at this location.'), 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      await api.submitReview({
        target_type: 'venue',
        target_id: id,
        booking_id: eligible.id,
        rating: Number(rating),
        comment: comment.trim(),
      });
      showToast(t('venue.reviewPosted', 'Review posted!'), 'success');
      setComment('');
      await loadData();
    } catch (err) {
      showToast(err.message || t('venue.reviewFailed', 'Could not post review.'), 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 space-y-6">
        <div className="h-64 rounded-[20px] bg-[var(--surface)] border border-[var(--line)] animate-pulse" />
        <div className="h-64 rounded-[20px] bg-[var(--surface)] border border-[var(--line)] animate-pulse" />
      </div>
    );
  }

  if (error || !venue) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-serif text-2xl font-semibold text-[var(--ink)]">{error || t('venue.notFoundError', 'Location not found')}</h1>
        <Link to="/locations" className="mt-4 inline-block">
          <Button variant="primary">{t('venue.backToLocations', 'Back to Locations')}</Button>
        </Link>
      </div>
    );
  }

  const eligibleBooking = myBookings.find((b) => ['accepted', 'completed'].includes(b.status));

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <Link to="/locations" className="inline-flex items-center gap-1.5 text-sm text-[var(--muted)] hover:text-[var(--ink)] mb-6">
          <ArrowLeft className="w-4 h-4" /> {t('venue.backToShootingLocations', 'Back to Shooting Locations')}
        </Link>

        {/* Hero Gallery */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="md:col-span-2 h-72 sm:h-96 rounded-[20px] overflow-hidden border border-[var(--line)] bg-[var(--surface)]">
            {venue.gallery?.[0] ? (
              <img src={venue.gallery[0]} alt={venue.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-serif text-[var(--muted)]">{venue.name}</div>
            )}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-1 gap-4">
            {(venue.gallery || []).slice(1, 3).map((g, idx) => (
              <div key={idx} className="h-36 md:h-46 rounded-[20px] overflow-hidden border border-[var(--line)] bg-[var(--surface)]">
                <img src={g} alt={`${venue.name} ${t('venue.viewAlt', 'view')} ${idx + 2}`} className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Details */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <Badge variant="accent">{translateLabel(venue.category)}</Badge>
                    {venue.is_featured && <Badge variant="primary">{t('venue.featuredLocation', 'Featured Location')}</Badge>}
                    {venue.is_sample && <Badge variant="default">{t('common.sampleListing', 'Sample Listing')}</Badge>}
                  </div>
                  <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[var(--ink)]">{venue.name}</h1>
                  <p className="text-sm text-[var(--muted)] mt-1 inline-flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[var(--accent-text)]" />
                    {venue.address || `${venue.area}, ${translateLabel(venue.city)}`}
                  </p>
                </div>

                <Button variant={venue.is_saved ? 'primary' : 'secondary'} size="sm" onClick={handleSave}>
                  <Bookmark className="w-4 h-4 mr-1.5" />
                  {venue.is_saved ? t('venue.savedLabel', 'Saved') : t('venue.saveLocationBtn', 'Save Location')}
                </Button>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3 p-4 rounded-2xl bg-[var(--surface-2)] border border-[var(--line)]">
                <div>
                  <p className="text-xs text-[var(--muted)]">{t('venue.fullDayRate', 'Full Day Rate')}</p>
                  <p className="font-serif text-lg font-semibold text-[var(--ink)] tabular-nums">
                    {formatCurrency(venue.price_per_day || 0)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--muted)]">{t('venue.halfDayRate', 'Half Day Rate')}</p>
                  <p className="font-serif text-lg font-semibold text-[var(--ink)] tabular-nums">
                    {formatCurrency(venue.price_half_day || 0)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--muted)]">{t('venue.crewCapacity', 'Crew Capacity')}</p>
                  <p className="font-serif text-lg font-semibold text-[var(--ink)] tabular-nums">
                    {t('venue.peopleCount', { count: formatNumber(venue.capacity || 40), defaultValue: `${venue.capacity || 40} people` })}
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <h2 className="font-serif text-lg font-semibold text-[var(--ink)] mb-2">{t('venue.descriptionHeading', 'Description')}</h2>
                <TranslatableText text={venue.description} className="text-sm text-[var(--ink)]/90 leading-relaxed" />
              </div>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--line)]">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2">{t('venue.amenitiesHeading', 'Amenities')}</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {(venue.amenities || []).map((am) => (
                      <span key={am} className="text-xs px-2.5 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--line)]">
                        {translateLabel(am)}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2">{t('venue.suitableForHeading', 'Suitable For')}</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {(venue.suitable_for || []).map((s) => (
                      <Badge key={s} variant="default">{translateLabel(s)}</Badge>
                    ))}
                  </div>
                </div>
              </div>

              {venue.rules && (
                <div className="mt-5 p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-xs text-[var(--ink)]">
                  <strong className="inline-flex items-center gap-1 text-[var(--accent-text)] mb-1">
                    <FileText className="w-3.5 h-3.5" /> {t('venue.rulesHeading', 'Permissions & House Rules:')}
                  </strong>
                  <p className="text-[var(--muted)] mt-0.5">{venue.rules}</p>
                </div>
              )}

              {(venue.blocked_dates || []).length > 0 && (
                <div className="mt-4 text-xs text-[var(--muted)]">
                  <strong>{t('venue.unavailableDates', 'Booked / Unavailable Dates:')}</strong> {venue.blocked_dates.join(', ')}
                </div>
              )}
            </div>

            {/* Reviews */}
            <section className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6">
              <h2 className="font-serif text-xl font-semibold text-[var(--ink)] mb-3">
                {t('venue.crewReviewsHeading', { count: formatNumber((venue.reviews || []).length), defaultValue: `Production Crew Reviews (${(venue.reviews || []).length})` })}
              </h2>
              {eligibleBooking && (
                <form onSubmit={handleReview} className="mb-5 p-4 rounded-2xl bg-[var(--surface-2)] border border-[var(--line)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[var(--ink)]">{t('venue.reviewYourShoot', { name: venue.name, defaultValue: `Review your shoot at ${venue.name}` })}</span>
                    <select
                      aria-label={t('teacher.ratingAria', 'Rating')}
                      value={rating}
                      onChange={(e) => setRating(Number(e.target.value))}
                      className="px-2.5 py-1 rounded-lg bg-[var(--surface)] border border-[var(--line)] text-sm"
                    >
                      {[5, 4, 3, 2, 1].map((r) => (
                        <option key={r} value={r}>{formatNumber(r)} ★</option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={t('venue.reviewPlaceholder', 'Comment on lighting, power backup, acoustics, and host coordination...')}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--line)] text-sm"
                  />
                  <Button type="submit" variant="primary" size="sm" disabled={submittingReview}>
                    {submittingReview ? t('teacher.submittingReview', 'Submitting...') : t('teacher.submitReview', 'Submit Review')}
                  </Button>
                </form>
              )}

              {(venue.reviews || []).length === 0 ? (
                <p className="text-sm text-[var(--muted)]">{t('venue.noReviews', 'No reviews yet. Reviews unlock after a confirmed shoot booking.')}</p>
              ) : (
                <div className="space-y-3">
                  {venue.reviews.map((rv) => (
                    <div key={rv.id} className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--line)]">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-[var(--ink)]">{rv.reviewer_name}</span>
                        <span className="text-[var(--accent-text)]">{'★'.repeat(rv.rating || 5)}</span>
                      </div>
                      <TranslatableText text={rv.comment} className="text-sm text-[var(--ink)]/90" />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Booking Sidebar */}
          <div>
            <div className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6 sticky top-24 shadow-sm">
              <h2 className="font-serif text-xl font-semibold text-[var(--ink)] mb-1">{t('venue.bookLocationHeading', 'Book This Location')}</h2>

              {canBook ? (
                <form onSubmit={handleBook} className="mt-4 space-y-3.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-[var(--ink)] mb-1">{t('venue.startDateLabel', 'Start Date')}</label>
                      <input
                        type="date"
                        required
                        value={bookingForm.start_date}
                        onChange={(e) => setBookingForm({ ...bookingForm, start_date: e.target.value })}
                        className="w-full px-2.5 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--ink)] mb-1">{t('venue.endDateLabel', 'End Date')}</label>
                      <input
                        type="date"
                        required
                        value={bookingForm.end_date}
                        onChange={(e) => setBookingForm({ ...bookingForm, end_date: e.target.value })}
                        className="w-full px-2.5 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--ink)] mb-1">{t('venue.projectTitleLabel', 'Project / Production Title')}</label>
                    <input
                      type="text"
                      required
                      placeholder={t('venue.projectTitlePlaceholder', 'e.g. Sahyadri Diaries Feature')}
                      value={bookingForm.project_name}
                      onChange={(e) => setBookingForm({ ...bookingForm, project_name: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-[var(--ink)] mb-1">{t('venue.shootTypeLabel', 'Shoot Type')}</label>
                      <select
                        value={bookingForm.shoot_type}
                        onChange={(e) => setBookingForm({ ...bookingForm, shoot_type: e.target.value })}
                        className="w-full px-2.5 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-xs"
                      >
                        <option value="Film / Web Series">{t('venue.shootTypeFilm', 'Film / Web Series')}</option>
                        <option value="Ad Film">{t('venue.shootTypeAd', 'Ad Film')}</option>
                        <option value="Music Video">{t('venue.shootTypeMusic', 'Music Video')}</option>
                        <option value="Photoshoot">{t('venue.shootTypePhoto', 'Photoshoot')}</option>
                        <option value="Rehearsal / Audition">{t('venue.shootTypeRehearsal', 'Rehearsal / Audition')}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--ink)] mb-1">{t('venue.crewSizeLabel', 'Crew Size')}</label>
                      <input
                        type="number"
                        min="1"
                        max={venue.capacity || 500}
                        value={bookingForm.crew_size}
                        onChange={(e) => setBookingForm({ ...bookingForm, crew_size: e.target.value })}
                        className="w-full px-2.5 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--ink)] mb-1">{t('venue.equipmentNotesLabel', 'Schedule / Equipment Notes')}</label>
                    <textarea
                      rows={3}
                      value={bookingForm.notes}
                      onChange={(e) => setBookingForm({ ...bookingForm, notes: e.target.value })}
                      placeholder={t('venue.equipmentNotesPlaceholder', 'Generator parking needed, early call time at 6 AM...')}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
                    />
                  </div>

                  <Button type="submit" variant="primary" className="w-full" disabled={submittingBooking}>
                    <Send className="w-4 h-4 mr-1.5" />
                    {submittingBooking ? t('venue.sendingRequest', 'Sending Request...') : t('venue.requestShootDates', 'Request Shoot Dates')}
                  </Button>
                </form>
              ) : (
                <div className="mt-4 p-4 rounded-2xl bg-[var(--surface-2)] border border-[var(--line)] text-xs text-[var(--muted)] space-y-2">
                  <div className="flex items-center gap-2 text-[var(--ink)] font-medium">
                    <ShieldAlert className="w-4 h-4 text-[var(--accent-text)]" />
                    <span>{t('venue.producerRequiredTitle', 'Producer Account Required for Booking')}</span>
                  </div>
                  <p>
                    {user?.role === 'artist'
                      ? t('venue.artistReadOnlyBooking', 'Artists have read-only access to browse locations. Share this page with your producer or casting director to submit a shoot request.')
                      : t('venue.signInProducerBooking', 'Sign in with a Producer or Director account to check dates and submit shoot booking requests.')}
                  </p>
                </div>
              )}

              {myBookings.length > 0 && (
                <div className="mt-5 pt-4 border-t border-[var(--line)] space-y-2">
                  <p className="text-xs font-semibold text-[var(--ink)]">{t('venue.yourBookingRequests', 'Your Booking Requests')}</p>
                  {myBookings.map((b) => (
                    <div key={b.id} className="p-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-[var(--ink)]">{b.project_name}</span>
                        <Badge variant={b.status === 'accepted' ? 'success' : b.status === 'declined' ? 'error' : 'accent'}>
                          {translateLabel(b.status)}
                        </Badge>
                      </div>
                      <p className="text-[var(--muted)] mt-0.5">{formatDate(b.start_date)} → {formatDate(b.end_date)}</p>
                      {b.counter_price_inr && (
                        <p className="text-[var(--accent-text)] font-medium mt-0.5">
                          {t('venue.counterOffer', { amount: formatCurrency(b.counter_price_inr), defaultValue: `Counter-offer: ₹${b.counter_price_inr.toLocaleString('en-IN')}` })}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VenueDetail;
