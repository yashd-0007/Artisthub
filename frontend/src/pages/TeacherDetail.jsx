import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { TranslatableText } from '../components/common/TranslatableText';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { CheckoutStepperModal } from '../components/common/CheckoutStepperModal';
import {
  ArrowLeft,
  MapPin,
  Star,
  Bookmark,
  Globe,
  Clock,
  CheckCircle2,
  Send,
  Calendar,
  Award,
  Video,
  Users,
  ShieldCheck,
} from 'lucide-react';

export const TeacherDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, translateLabel, formatNumber, formatCurrency } = useLanguage();

  const [teacher, setTeacher] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Enquiry / Demo Form
  const [enquiryType, setEnquiryType] = useState('demo_class');
  const [preferredDate, setPreferredDate] = useState('');
  const [enquiryMessage, setEnquiryMessage] = useState('');
  const [shareContact, setShareContact] = useState(true);
  const [sendingEnquiry, setSendingEnquiry] = useState(false);

  // Batch Checkout
  const [checkoutBatch, setCheckoutBatch] = useState(null);
  const [enrollingBatchId, setEnrollingBatchId] = useState(null);

  // Review Form
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadTeacher = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getTeacherDetail(id);
      setTeacher(data);
      document.title = t('teacher.detailTitle', { name: data.name, defaultValue: `${data.name} • Learn on ArtistHub` });
    } catch (err) {
      setError(err.message || t('teacher.notFoundError', 'Teacher profile not found.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTeacher();
  }, [id]);

  const handleSave = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      const res = await api.toggleSaveTeacher(id);
      setTeacher((prev) => ({ ...prev, is_saved: res.saved }));
      showToast(res.saved ? t('teacher.savedToast', 'Mentor saved.') : t('teacher.removedToast', 'Removed from saved.'), 'success');
    } catch (err) {
      showToast(err.message || t('common.actionFailed', 'Action failed.'), 'error');
    }
  };

  const handleEnquirySubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      showToast(t('teacher.signInEnquiry', 'Sign in to send an enquiry or book a demo class.'), 'info');
      navigate('/login');
      return;
    }
    if (enquiryMessage.trim().length < 5) {
      showToast(t('teacher.enquiryTooShort', 'Please write a short message (at least 5 characters).'), 'error');
      return;
    }
    setSendingEnquiry(true);
    try {
      await api.sendTeacherEnquiry(id, {
        message: enquiryMessage.trim(),
        enquiry_type: enquiryType,
        preferred_date: preferredDate || null,
        share_contact: shareContact,
      });
      showToast(
        enquiryType === 'demo_class'
          ? t('teacher.demoSent', 'Demo class request sent to the mentor!')
          : t('teacher.enquirySent', 'Enquiry sent! The mentor will respond shortly.'),
        'success'
      );
      setEnquiryMessage('');
      setPreferredDate('');
    } catch (err) {
      showToast(err.message || t('teacher.enquiryFailed', 'Failed to send enquiry.'), 'error');
    } finally {
      setSendingEnquiry(false);
    }
  };

  const handleEnroll = async (batch, paymentMethod) => {
    if (!user) {
      showToast(t('teacher.signInEnroll', 'Please sign in to enroll in a batch.'), 'info');
      navigate('/login');
      return;
    }
    setEnrollingBatchId(batch.id);
    try {
      const res = await api.enrollTeacherBatch(id, {
        batch_id: batch.id,
        payment_method: paymentMethod,
        share_contact: shareContact,
      });
      if (res.requires_checkout) {
        setCheckoutBatch({
          teacherId: id,
          batchId: batch.id,
          batchTitle: `${teacher.name} — ${batch.title}`,
          fee: res.fee_inr ?? batch.fee,
        });
      } else {
        showToast(res.message || t('teacher.enrolledPayAtClass', 'Enrolled! Pay at class confirmed.'), 'success');
        await loadTeacher();
      }
    } catch (err) {
      showToast(err.message || t('teacher.enrollFailed', 'Could not enroll in batch.'), 'error');
    } finally {
      setEnrollingBatchId(null);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    const eligible = (teacher?.my_enrollments || [])[0];
    if (!eligible) {
      showToast(t('teacher.onlyStudentsReview', 'Only students enrolled with this mentor can post a review.'), 'error');
      return;
    }
    if (comment.trim().length < 5) {
      showToast(t('teacher.reviewTooShort', 'Please enter a brief review (5+ characters).'), 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      await api.submitReview({
        target_type: 'teacher',
        target_id: id,
        booking_id: eligible.id,
        rating: Number(rating),
        comment: comment.trim(),
      });
      showToast(t('teacher.reviewPublished', 'Thank you! Your review has been published.'), 'success');
      setComment('');
      await loadTeacher();
    } catch (err) {
      showToast(err.message || t('teacher.reviewFailed', 'Unable to submit review.'), 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 space-y-6">
        <div className="h-44 rounded-[20px] bg-[var(--surface)] border border-[var(--line)] animate-pulse" />
        <div className="h-72 rounded-[20px] bg-[var(--surface)] border border-[var(--line)] animate-pulse" />
      </div>
    );
  }

  if (error || !teacher) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-serif text-2xl font-semibold text-[var(--ink)]">{error || t('teacher.notFoundTitle', 'Mentor not found')}</h1>
        <Link to="/learn" className="mt-4 inline-block">
          <Button variant="primary">{t('teacher.backToDirectory', 'Back to Learn Directory')}</Button>
        </Link>
      </div>
    );
  }

  const enrolledBatchIds = new Set((teacher.my_enrollments || []).map((e) => e.batch_id));
  const canReview = (teacher.my_enrollments || []).length > 0;

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <Link
          to="/learn"
          className="inline-flex items-center gap-1.5 text-sm text-[var(--muted)] hover:text-[var(--ink)] mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> {t('teacher.backToLearn', 'Back to Learn & Skills')}
        </Link>

        {/* Top Header Card */}
        <div className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col md:flex-row gap-6 md:items-start justify-between">
            <div className="flex flex-col sm:flex-row gap-5">
              {teacher.avatar ? (
                <img
                  src={teacher.avatar}
                  alt={teacher.name}
                  className="w-28 h-28 rounded-2xl object-cover border border-[var(--line)]"
                />
              ) : (
                <div className="w-28 h-28 rounded-2xl bg-[var(--maroon)] text-[var(--maroon-ink)] flex items-center justify-center font-serif text-3xl font-semibold">
                  {(teacher.name || 'M').slice(0, 2).toUpperCase()}
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <Badge variant="accent">{translateLabel(teacher.category)}</Badge>
                  {teacher.is_featured && <Badge variant="primary">{t('learn.featuredMentor', 'Featured Mentor')}</Badge>}
                  {teacher.is_sample && <Badge variant="default">{t('common.sampleListing', 'Sample Listing')}</Badge>}
                </div>
                <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[var(--ink)]">
                  {teacher.name}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-[var(--muted)]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-4 h-4 text-[var(--accent-text)]" />
                    {translateLabel(teacher.city)} • <span className="capitalize">{translateLabel(teacher.mode)}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Award className="w-4 h-4 text-[var(--accent-text)]" />
                    {t('teacher.yearsExperience', { count: formatNumber(teacher.experience_years || 0), defaultValue: `${teacher.experience_years || 0}+ yrs experience` })}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--ink)] font-medium">
                    <Star className="w-4 h-4 text-[var(--accent)] fill-[var(--accent)]" />
                    {(teacher.rating || 4.8).toFixed(1)} ({t('teacher.reviewsCount', { count: formatNumber(teacher.reviews_count || 0), defaultValue: `${teacher.reviews_count || 0} reviews` })})
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(teacher.languages || []).map((lang) => (
                    <span
                      key={lang}
                      className="text-xs px-2.5 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)]"
                    >
                      {translateLabel(lang)}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-3 shrink-0">
              <div className="text-left sm:text-right">
                <p className="text-xs text-[var(--muted)]">{t('teacher.feeHeaderLabel', 'Monthly Fee • Per Class')}</p>
                <p className="font-serif text-2xl font-semibold text-[var(--ink)] tabular-nums">
                  {formatCurrency(teacher.fee_per_month || 0)}
                  <span className="text-sm font-sans font-normal text-[var(--muted)]">
                    {' '}/ {formatCurrency(teacher.fee_per_class || 0)} {t('teacher.perSession', 'session')}
                  </span>
                </p>
              </div>

              <Button
                variant={teacher.is_saved ? 'primary' : 'secondary'}
                size="sm"
                onClick={handleSave}
              >
                <Bookmark className="w-4 h-4 mr-1.5" />
                {teacher.is_saved ? t('teacher.savedMentor', 'Saved Mentor') : t('teacher.saveMentor', 'Save Mentor')}
              </Button>
            </div>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left 2 Columns: Bio, Credentials, Batches, Gallery, Reviews */}
          <div className="lg:col-span-2 space-y-6">
            {/* About & Specialties */}
            <section className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6">
              <h2 className="font-serif text-xl font-semibold text-[var(--ink)] mb-3">{t('teacher.aboutHeading', 'About the Mentor')}</h2>
              <TranslatableText text={teacher.bio} className="text-sm sm:text-base text-[var(--ink)]/90 leading-relaxed whitespace-pre-line" />

              {(teacher.credentials || []).length > 0 && (
                <div className="mt-5 pt-4 border-t border-[var(--line)]">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2">
                    {t('teacher.credentialsHeading', 'Credentials & Lineage')}
                  </h3>
                  <ul className="space-y-1.5">
                    {teacher.credentials.map((c, idx) => (
                      <li key={idx} className="text-sm text-[var(--ink)] flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {(teacher.specialties || []).length > 0 && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {teacher.specialties.map((s) => (
                    <Badge key={s} variant="default">{translateLabel(s)}</Badge>
                  ))}
                </div>
              )}
            </section>

            {/* Batches & Timetable */}
            <section className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6">
              <h2 className="font-serif text-xl font-semibold text-[var(--ink)] mb-1">
                {t('teacher.batchesHeading', 'Upcoming Batches & Timetable')}
              </h2>
              <p className="text-sm text-[var(--muted)] mb-4">
                {t('teacher.batchesSubtitle', 'Choose online Razorpay/UPI checkout or reserve a seat and pay directly at class.')}
              </p>

              {(teacher.batches || []).length === 0 ? (
                <p className="text-sm text-[var(--muted)] bg-[var(--surface-2)] p-4 rounded-xl border border-[var(--line)]">
                  {t('teacher.oneOnOneAvailable', '1-on-1 custom coaching available. Use the enquiry form to schedule your session.')}
                </p>
              ) : (
                <div className="space-y-3">
                  {teacher.batches.map((b) => {
                    const isEnrolled = enrolledBatchIds.has(b.id);
                    return (
                      <div
                        key={b.id}
                        className="p-4 rounded-2xl bg-[var(--surface-2)] border border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-[var(--ink)]">{b.title}</h3>
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--line)] capitalize">
                              {translateLabel(b.mode)}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--muted)] mt-1 inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                            {b.schedule} • {t('teacher.seatsLabel', { count: formatNumber(b.seats || 15), defaultValue: `${b.seats || 15} seats` })}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                          <span className="font-serif font-semibold text-[var(--ink)] mr-2 tabular-nums">
                            {formatCurrency(b.fee || 0)}
                          </span>
                          {isEnrolled ? (
                            <Badge variant="success">{t('teacher.enrolledBadge', 'Enrolled ✓')}</Badge>
                          ) : (
                            <>
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={enrollingBatchId === b.id}
                                onClick={() => handleEnroll(b, 'pay_at_class')}
                              >
                                {t('teacher.payAtClass', 'Pay at Class')}
                              </Button>
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={enrollingBatchId === b.id}
                                onClick={() => handleEnroll(b, 'online_checkout')}
                              >
                                {t('teacher.payOnline', 'Pay Online')}
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Gallery */}
            {(teacher.gallery || []).length > 0 && (
              <section className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6">
                <h2 className="font-serif text-xl font-semibold text-[var(--ink)] mb-4">{t('teacher.galleryHeading', 'Workshop & Class Moments')}</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {teacher.gallery.map((imgUrl, idx) => (
                    <img
                      key={idx}
                      src={imgUrl}
                      alt={`${teacher.name} ${t('teacher.studioAlt', 'studio')} ${idx + 1}`}
                      className="w-full h-36 object-cover rounded-xl border border-[var(--line)]"
                      loading="lazy"
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Verified Student Reviews */}
            <section className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6">
              <h2 className="font-serif text-xl font-semibold text-[var(--ink)] mb-4">
                {t('teacher.reviewsHeading', { count: formatNumber((teacher.reviews || []).length), defaultValue: `Student Reviews (${(teacher.reviews || []).length})` })}
              </h2>

              {canReview && (
                <form onSubmit={handleSubmitReview} className="mb-6 p-4 rounded-2xl bg-[var(--surface-2)] border border-[var(--line)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[var(--ink)]">{t('teacher.writeReviewTitle', 'Write a Verified Student Review')}</span>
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
                    placeholder={t('teacher.reviewPlaceholder', 'Share how this mentor helped your craft...')}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--line)] text-sm"
                  />
                  <Button type="submit" variant="primary" size="sm" disabled={submittingReview}>
                    {submittingReview ? t('teacher.submittingReview', 'Submitting...') : t('teacher.submitReview', 'Submit Review')}
                  </Button>
                </form>
              )}

              {(teacher.reviews || []).length === 0 ? (
                <p className="text-sm text-[var(--muted)]">
                  {t('teacher.noReviews', 'No reviews yet. Reviews unlock after enrolling in a class batch.')}
                </p>
              ) : (
                <div className="space-y-3">
                  {teacher.reviews.map((rv) => (
                    <div key={rv.id} className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--line)]">
                      <div className="flex items-center justify-between text-xs text-[var(--muted)] mb-1">
                        <span className="font-semibold text-[var(--ink)]">{rv.reviewer_name}</span>
                        <span className="text-[var(--accent-text)] font-medium">{'★'.repeat(rv.rating || 5)}</span>
                      </div>
                      <TranslatableText text={rv.comment} className="text-sm text-[var(--ink)]/90" />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Enquiry / Book Demo Class */}
          <div className="space-y-6">
            <div className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6 sticky top-24 shadow-sm">
              <h2 className="font-serif text-xl font-semibold text-[var(--ink)] mb-1">
                {t('teacher.enquiryCardTitle', 'Book Demo or Send Enquiry')}
              </h2>
              <p className="text-xs text-[var(--muted)] mb-4">
                {t('teacher.enquiryCardPrivacy', 'Your artist portfolio stays private; mentors only see your name, craft, and consented contact.')}
              </p>

              <form onSubmit={handleEnquirySubmit} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'demo_class', label: t('teacher.demoClassOption', 'Demo Class') },
                    { id: 'enquiry', label: t('teacher.generalQueryOption', 'General Query') },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setEnquiryType(opt.id)}
                      className={`py-2 px-3 rounded-xl text-xs font-medium border transition-colors ${
                        enquiryType === opt.id
                          ? 'bg-[var(--maroon)] text-[var(--maroon-ink)] border-[var(--maroon)]'
                          : 'bg-[var(--surface-2)] text-[var(--ink)] border-[var(--line)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--ink)] mb-1">
                    {t('teacher.preferredDateLabel', 'Preferred Date (optional)')}
                  </label>
                  <input
                    type="date"
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm text-[var(--ink)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--ink)] mb-1">
                    {t('teacher.goalsLabel', 'Your Goals / Experience')}
                  </label>
                  <textarea
                    rows={4}
                    value={enquiryMessage}
                    onChange={(e) => setEnquiryMessage(e.target.value)}
                    placeholder={t('teacher.goalsPlaceholder', 'Hi! I want to strengthen my Marathi stage diction and camera close-ups...')}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm text-[var(--ink)]"
                  />
                </div>

                <label className="flex items-start gap-2 text-xs text-[var(--muted)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareContact}
                    onChange={(e) => setShareContact(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>{t('teacher.consentEmail', 'Consent to share my email so the mentor can send class joining details.')}</span>
                </label>

                <Button type="submit" variant="primary" className="w-full" disabled={sendingEnquiry}>
                  <Send className="w-4 h-4 mr-1.5" />
                  {sendingEnquiry ? t('teacher.sending', 'Sending...') : enquiryType === 'demo_class' ? t('teacher.requestDemo', 'Request Demo Class') : t('teacher.sendEnquiry', 'Send Enquiry')}
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>

      {checkoutBatch && (
        <CheckoutStepperModal
          isOpen={Boolean(checkoutBatch)}
          onClose={() => setCheckoutBatch(null)}
          enrollmentContext={checkoutBatch}
          onSuccessComplete={() => {
            setCheckoutBatch(null);
            loadTeacher();
          }}
        />
      )}
    </div>
  );
};

export default TeacherDetail;
