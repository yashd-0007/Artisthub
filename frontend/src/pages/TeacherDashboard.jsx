import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import {
  GraduationCap,
  Users,
  Eye,
  MessageSquare,
  Plus,
  Trash2,
  Clock,
  Award,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export const TeacherDashboard = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, translateLabel, formatNumber, formatCurrency } = useLanguage();

  const [data, setData] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);

  // Profile Edit State
  const [form, setForm] = useState({
    name: '',
    category: 'Acting & Theatre',
    bio: '',
    city: 'Pune',
    mode: 'hybrid',
    experience_years: 3,
    fee_per_class: 600,
    fee_per_month: 3500,
    specialties: '',
    languages: 'Marathi, Hindi',
  });

  // Add Batch Form
  const [batchForm, setBatchForm] = useState({
    title: '',
    schedule: 'Tue & Thu • 6:30 PM - 8:00 PM',
    mode: 'hybrid',
    fee: 3500,
    seats: 15,
  });
  const [addingBatch, setAddingBatch] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [res, catRes] = await Promise.all([
        api.getTeacherDashboard(),
        api.getTeacherCategories().catch(() => ({ categories: [] })),
      ]);
      setData(res);
      setCategories(catRes.categories || []);
      const p = res.profile || {};
      setForm({
        name: p.name || user?.name || '',
        category: p.category || 'Acting & Theatre',
        bio: p.bio || '',
        city: p.city || 'Pune',
        mode: p.mode || 'hybrid',
        experience_years: p.experience_years ?? 3,
        fee_per_class: p.fee_per_class ?? 600,
        fee_per_month: p.fee_per_month ?? 3500,
        specialties: (p.specialties || []).join(', '),
        languages: (p.languages || []).join(', '),
      });
    } catch (err) {
      showToast(err.message || t('teacher.dashboardLoadError', 'Unable to load mentor dashboard.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.updateTeacherProfile({
        name: form.name,
        category: form.category,
        bio: form.bio,
        city: form.city,
        mode: form.mode,
        experience_years: Number(form.experience_years) || 0,
        fee_per_class: Number(form.fee_per_class) || 0,
        fee_per_month: Number(form.fee_per_month) || 0,
        specialties: form.specialties.split(',').map((s) => s.trim()).filter(Boolean),
        languages: form.languages.split(',').map((s) => s.trim()).filter(Boolean),
      });
      showToast(t('teacher.profileUpdated', 'Mentor profile updated!'), 'success');
      await loadDashboard();
    } catch (err) {
      showToast(err.message || t('teacher.profileUpdateFailed', 'Failed to update profile.'), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddBatch = async (e) => {
    e.preventDefault();
    if (batchForm.title.trim().length < 2) {
      showToast(t('teacher.enterBatchTitle', 'Enter a batch title.'), 'error');
      return;
    }
    setAddingBatch(true);
    try {
      await api.addTeacherBatch({
        ...batchForm,
        fee: Number(batchForm.fee) || 0,
        seats: Number(batchForm.seats) || 15,
      });
      showToast(t('teacher.batchPublished', 'New class batch published!'), 'success');
      setBatchForm({ title: '', schedule: 'Sat & Sun • 10:00 AM - 12:00 PM', mode: 'hybrid', fee: 3500, seats: 15 });
      await loadDashboard();
    } catch (err) {
      showToast(err.message || t('teacher.batchAddFailed', 'Could not add batch.'), 'error');
    } finally {
      setAddingBatch(false);
    }
  };

  const handleDeleteBatch = async (batchId) => {
    try {
      await api.deleteTeacherBatch(batchId);
      showToast(t('teacher.batchRemoved', 'Batch removed.'), 'success');
      await loadDashboard();
    } catch (err) {
      showToast(err.message || t('teacher.batchDeleteFailed', 'Failed to delete batch.'), 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 space-y-6">
        <div className="h-28 rounded-[20px] bg-[var(--surface)] border border-[var(--line)] animate-pulse" />
        <div className="h-80 rounded-[20px] bg-[var(--surface)] border border-[var(--line)] animate-pulse" />
      </div>
    );
  }

  const stats = data?.stats || {};
  const profile = data?.profile || {};
  const enquiries = data?.enquiries || [];
  const enrollments = data?.enrollments || [];

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {/* Top Banner */}
        <div className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="accent">{t('teacher.studioBadge', 'Mentor / Teacher Studio')}</Badge>
              {user?.membership_tier && user.membership_tier !== 'free' && (
                <Badge variant="primary">
                  <Award className="w-3 h-3 mr-1" /> {t(`pricing.plan_teacher_${user.membership_tier}_name`, user.membership_name || t('learn.featuredMentor', 'Featured Mentor'))}
                </Badge>
              )}
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[var(--ink)]">
              {t('teacher.welcome', { name: profile.name || user?.name, defaultValue: `Welcome, ${profile.name || user?.name}` })}
            </h1>
            <p className="text-sm text-[var(--muted)]">
              {t('teacher.studioSubtitle', 'Manage your academy listing, class batches, demo requests, and enrolled students.')}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {profile.id && (
              <Link to={`/learn/${profile.id}`}>
                <Button variant="secondary" size="sm">{t('teacher.viewPublicPage', 'View Public Mentor Page')}</Button>
              </Link>
            )}
            <Link to="/pricing">
              <Button variant="primary" size="sm">
                <Sparkles className="w-4 h-4 mr-1.5" /> {t('teacher.featuredPlanBtn', 'Featured Listing Plan')}
              </Button>
            </Link>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          {[
            { label: t('teacher.statEnrolled', 'Enrolled Students'), value: stats.students_count || 0, icon: Users },
            { label: t('teacher.statEnquiries', 'Demo & Queries'), value: stats.enquiries_count || 0, icon: MessageSquare },
            { label: t('teacher.statViews', 'Profile Views'), value: stats.views_count || 0, icon: Eye },
            { label: t('teacher.statBatches', 'Active Batches'), value: stats.batches_count || 0, icon: GraduationCap },
          ].map((s) => (
            <div key={s.label} className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-5">
              <div className="flex items-center justify-between text-[var(--muted)] text-xs mb-2">
                <span>{s.label}</span>
                <s.icon className="w-4 h-4 text-[var(--accent-text)]" />
              </div>
              <p className="font-serif text-3xl font-semibold text-[var(--ink)] tabular-nums">{formatNumber(s.value)}</p>
            </div>
          ))}
        </div>

        {/* Privacy Notice */}
        <div className="mt-6 bg-[var(--surface-2)] border border-[var(--line)] rounded-2xl px-4 py-3 flex items-center gap-2.5 text-xs text-[var(--muted)]">
          <ShieldCheck className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
          <span>
            {t('teacher.privacyNotice', 'Artist privacy protection active: You see only students who enquired or enrolled with you, displaying their name, craft, and consented contact details.')}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left: Profile + Batches */}
          <div className="lg:col-span-2 space-y-6">
            {/* Profile Form */}
            <form onSubmit={handleSaveProfile} className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6 space-y-4">
              <h2 className="font-serif text-xl font-semibold text-[var(--ink)]">{t('teacher.profileDetailsHeading', 'Mentor Profile Details')}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--ink)] mb-1">{t('teacher.displayNameLabel', 'Display Name')}</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink)] mb-1">{t('teacher.primaryCategoryLabel', 'Primary Category')}</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
                  >
                    {(categories.length ? categories : ['Acting & Theatre', 'Dance', 'Music', 'Voice & Marathi/Hindi Diction']).map((c) => (
                      <option key={c} value={c}>{translateLabel(c)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink)] mb-1">{t('common.city', 'City')}</label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink)] mb-1">{t('teacher.teachingModeLabel', 'Teaching Mode')}</label>
                  <select
                    value={form.mode}
                    onChange={(e) => setForm({ ...form, mode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm capitalize"
                  >
                    <option value="online">{translateLabel('online')}</option>
                    <option value="offline">{translateLabel('offline')}</option>
                    <option value="hybrid">{translateLabel('hybrid')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink)] mb-1">{t('teacher.feePerClassLabel', 'Fee per Class (₹)')}</label>
                  <input
                    type="number"
                    value={form.fee_per_class}
                    onChange={(e) => setForm({ ...form, fee_per_class: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink)] mb-1">{t('teacher.feePerMonthLabel', 'Fee per Month (₹)')}</label>
                  <input
                    type="number"
                    value={form.fee_per_month}
                    onChange={(e) => setForm({ ...form, fee_per_month: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink)] mb-1">{t('teacher.specialtiesLabel', 'Specialties (comma-separated)')}</label>
                <input
                  type="text"
                  value={form.specialties}
                  onChange={(e) => setForm({ ...form, specialties: e.target.value })}
                  placeholder={t('teacher.specialtiesPlaceholder', 'Lavani, Marathi Diction, Stage Presence')}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ink)] mb-1">{t('teacher.bioLabel', 'Bio & Teaching Approach')}</label>
                <textarea
                  rows={3}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-sm"
                />
              </div>

              <Button type="submit" variant="primary" disabled={savingProfile}>
                {savingProfile ? t('common.saving', 'Saving...') : t('teacher.saveProfileBtn', 'Save Mentor Profile')}
              </Button>
            </form>

            {/* Batches */}
            <div className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6 space-y-5">
              <h2 className="font-serif text-xl font-semibold text-[var(--ink)]">{t('teacher.batchesSectionTitle', 'Class Batches & Timetable')}</h2>

              <form onSubmit={handleAddBatch} className="p-4 rounded-2xl bg-[var(--surface-2)] border border-[var(--line)] grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder={t('teacher.batchTitlePlaceholder', 'Batch title (e.g., Weekend Marathi Theatre)')}
                  value={batchForm.title}
                  onChange={(e) => setBatchForm({ ...batchForm, title: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--line)] text-sm"
                />
                <input
                  type="text"
                  placeholder={t('teacher.schedulePlaceholder', 'Schedule (e.g., Sat-Sun 10 AM)')}
                  value={batchForm.schedule}
                  onChange={(e) => setBatchForm({ ...batchForm, schedule: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--line)] text-sm"
                />
                <div className="flex gap-2">
                  <select
                    value={batchForm.mode}
                    onChange={(e) => setBatchForm({ ...batchForm, mode: e.target.value })}
                    className="flex-1 px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--line)] text-sm"
                  >
                    <option value="hybrid">{translateLabel('hybrid')}</option>
                    <option value="online">{translateLabel('online')}</option>
                    <option value="offline">{translateLabel('offline')}</option>
                  </select>
                  <input
                    type="number"
                    placeholder={t('teacher.batchFeePlaceholder', 'Fee ₹')}
                    value={batchForm.fee}
                    onChange={(e) => setBatchForm({ ...batchForm, fee: e.target.value })}
                    className="w-28 px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--line)] text-sm"
                  />
                </div>
                <Button type="submit" variant="primary" disabled={addingBatch}>
                  <Plus className="w-4 h-4 mr-1" /> {addingBatch ? t('teacher.addingBatch', 'Adding...') : t('teacher.addBatchBtn', 'Add Batch')}
                </Button>
              </form>

              {(profile.batches || []).length === 0 ? (
                <p className="text-sm text-[var(--muted)]">{t('teacher.noBatchesYet', 'No batches added yet.')}</p>
              ) : (
                <div className="space-y-2.5">
                  {profile.batches.map((b) => (
                    <div key={b.id} className="p-3.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-sm text-[var(--ink)]">{b.title}</p>
                        <p className="text-xs text-[var(--muted)] inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {b.schedule} • {translateLabel(b.mode)} • {formatCurrency(b.fee)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteBatch(b.id)}
                        aria-label={t('teacher.deleteBatchAria', { title: b.title, defaultValue: `Delete ${b.title}` })}
                        className="p-2 rounded-lg text-[var(--muted)] hover:text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Enquiries & Enrolled Students */}
          <div className="space-y-6">
            <div className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6">
              <h2 className="font-serif text-lg font-semibold text-[var(--ink)] mb-3">
                {t('teacher.enrolledStudentsHeading', { count: formatNumber(enrollments.length), defaultValue: `Enrolled Students (${enrollments.length})` })}
              </h2>
              {enrollments.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">{t('teacher.noEnrollmentsYet', 'No student enrollments yet.')}</p>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {enrollments.map((en) => (
                    <div key={en.id} className="p-3 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--ink)]">{en.student_name}</span>
                        <Badge variant="success">{translateLabel(en.payment_status || en.status)}</Badge>
                      </div>
                      <p className="text-[var(--accent-text)]">{translateLabel(en.student_craft)} • {en.batch_title}</p>
                      <p className="text-[var(--muted)]">{en.contact_email}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-[var(--surface)] rounded-[20px] border border-[var(--line)] p-6">
              <h2 className="font-serif text-lg font-semibold text-[var(--ink)] mb-3">
                {t('teacher.demoRequestsHeading', { count: formatNumber(enquiries.length), defaultValue: `Demo Requests & Enquiries (${enquiries.length})` })}
              </h2>
              {enquiries.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">{t('teacher.noDemoRequestsYet', 'No demo requests yet.')}</p>
              ) : (
                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {enquiries.map((eq) => (
                    <div key={eq.id} className="p-3 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--ink)]">{eq.student_name}</span>
                        <Badge variant="default">{eq.enquiry_type === 'demo_class' ? t('teacher.demoClassOption', 'Demo Class') : t('teacher.enquiryBadge', 'Enquiry')}</Badge>
                      </div>
                      <p className="text-[var(--accent-text)]">{translateLabel(eq.student_craft)}</p>
                      <p className="text-[var(--ink)]/90">{eq.message}</p>
                      <p className="text-[var(--muted)]">{t('teacher.contactLabel', 'Contact:')} {eq.contact_email}</p>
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

export default TeacherDashboard;
