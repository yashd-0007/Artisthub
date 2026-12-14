import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { 
  ShieldCheck, 
  Users, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  Search, 
  Filter, 
  Eye, 
  Lock,
  RefreshCw,
  CreditCard,
  TrendingUp,
  Sparkles,
  Award,
  X,
  Mail,
  GraduationCap,
  Building2,
  Megaphone,
  Calendar,
  Star,
  FileText
} from 'lucide-react';
import api from '../services/api';

export const AdminPanel = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, translateLabel, formatNumber, formatCurrency, formatDate, formatDateTime } = useLanguage();

  const [activeTab, setActiveTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [revenue, setRevenue] = useState(null);
  const [verifications, setVerifications] = useState([]);
  const [sentEmails, setSentEmails] = useState([]);
  const [previewEmail, setPreviewEmail] = useState(null);
  const [teachersList, setTeachersList] = useState([]);
  const [venuesList, setVenuesList] = useState([]);
  const [castingCallsList, setCastingCallsList] = useState([]);
  const [meetupsList, setMeetupsList] = useState([]);
  const [reviewsList, setReviewsList] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingTab, setLoadingTab] = useState(false);

  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loadingReports, setLoadingReports] = useState(true);
  const [loadingSubscriptions, setLoadingSubscriptions] = useState(false);
  const [roleFilter, setRoleFilter] = useState('All');
  const [userSearch, setUserSearch] = useState('');

  // Manual Grant Modal
  const [grantModalOpen, setGrantModalOpen] = useState(false);
  const [targetGrantUser, setTargetGrantUser] = useState(null);
  const [grantForm, setGrantForm] = useState({
    plan_id: 'artist_pro',
    duration_days: 30,
    billing_cycle: 'monthly',
    reason: 'VIP Industry Grant',
  });
  const [granting, setGranting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await api.getAdminUsers({ 
        role: roleFilter !== 'All' ? roleFilter : undefined,
        limit: 50 
      });
      if (res && res.items) {
        setUsers(res.items);
      }
    } catch (err) {
      console.warn("Failed to load admin users:", err);
    } finally {
      setLoadingUsers(false);
    }
  }, [roleFilter]);

  const loadReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const res = await api.getAdminReports();
      if (res) {
        setReports(res);
      }
    } catch (err) {
      console.warn("Failed to load admin reports:", err);
    } finally {
      setLoadingReports(false);
    }
  }, []);

  const loadSubscriptions = useCallback(async () => {
    setLoadingSubscriptions(true);
    try {
      const [subsRes, revRes] = await Promise.all([
        api.getAdminSubscriptions({ limit: 50 }),
        api.getAdminRevenue()
      ]);
      setSubscriptions(subsRes || []);
      setRevenue(revRes || null);
    } catch (err) {
      console.warn("Failed to load admin subscriptions:", err);
    } finally {
      setLoadingSubscriptions(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
    loadReports();
    loadSubscriptions();
  }, [loadUsers, loadReports, loadSubscriptions]);

  const loadExtendedTab = useCallback(async (tab) => {
    if (['users', 'reports', 'subscriptions'].includes(tab)) return;
    setLoadingTab(true);
    try {
      if (tab === 'verifications') setVerifications((await api.getAdminVerifications()) || []);
      if (tab === 'emails') setSentEmails((await api.getAdminEmails()) || []);
      if (tab === 'teachers') setTeachersList((await api.getAdminTeachers()) || []);
      if (tab === 'venues') setVenuesList((await api.getAdminVenues()) || []);
      if (tab === 'casting-calls') setCastingCallsList((await api.getAdminCastingCalls()) || []);
      if (tab === 'meetups') setMeetupsList((await api.getAdminMeetups()) || []);
      if (tab === 'reviews') setReviewsList((await api.getAdminReviews()) || []);
      if (tab === 'audit-logs') setAuditLogs((await api.getAdminAuditLogs()) || []);
    } catch (err) {
      showToast(err.message || t('admin.tabLoadFailed', { tab, defaultValue: `Failed to load ${tab}.` }), 'error');
    } finally {
      setLoadingTab(false);
    }
  }, [showToast, t]);

  useEffect(() => {
    loadExtendedTab(activeTab);
  }, [activeTab, loadExtendedTab]);

  const handleGrantPlan = async (e) => {
    e.preventDefault();
    if (!targetGrantUser) return;
    try {
      setGranting(true);
      const uid = targetGrantUser.user_id || targetGrantUser.id || targetGrantUser._id;
      await api.adminGrantPlan(uid, grantForm);
      showToast(t('admin.planGrantedToast', { plan: grantForm.plan_id, name: targetGrantUser.user_name || targetGrantUser.name || t('admin.memberFallback', 'member'), defaultValue: `Granted ${grantForm.plan_id} to ${targetGrantUser.user_name || targetGrantUser.name || 'member'}.` }), "success");
      setGrantModalOpen(false);
      setTargetGrantUser(null);
      await loadSubscriptions();
    } catch (err) {
      showToast(err.message || t('admin.grantFailed', 'Failed to grant subscription'), "error");
    } finally {
      setGranting(false);
    }
  };

  const handleRevokePlan = async (sub) => {
    if (!window.confirm(t('admin.revokeConfirm', { name: sub.user_name || t('admin.memberFallback', 'member'), defaultValue: `Revoke paid plan benefits and revert ${sub.user_name || 'member'} to Free tier immediately?` }))) {
      return;
    }
    try {
      await api.adminRevokePlan(sub.user_id);
      showToast(t('admin.planRevokedToast', 'Subscription revoked and reverted to Free tier.'), "info");
      await loadSubscriptions();
    } catch (err) {
      showToast(err.message || t('admin.revokeFailed', 'Failed to revoke subscription'), "error");
    }
  };

  const handleToggleActive = async (targetUser) => {
    const nextActive = !targetUser.is_active;
    try {
      await api.toggleUserStatus(targetUser.id, nextActive, targetUser.is_verified);
      setUsers(prev => prev.map(u => u.id === targetUser.id ? { ...u, is_active: nextActive } : u));
      showToast(nextActive ? t('admin.userActivatedToast', { name: targetUser.name, defaultValue: `User ${targetUser.name} has been activated.` }) : t('admin.userDeactivatedToast', { name: targetUser.name, defaultValue: `User ${targetUser.name} has been deactivated.` }), "success");
    } catch (err) {
      showToast(t('admin.modifyStatusFailed', 'Unable to modify user active status.'), "error");
    }
  };

  const handleToggleVerified = async (targetUser) => {
    const nextVerified = !targetUser.is_verified;
    try {
      await api.toggleUserStatus(targetUser.id, targetUser.is_active, nextVerified);
      setUsers(prev => prev.map(u => u.id === targetUser.id ? { ...u, is_verified: nextVerified } : u));
      showToast(t('admin.verificationUpdatedToast', { name: targetUser.name, defaultValue: `Verification status for ${targetUser.name} updated!` }), "success");
    } catch (err) {
      showToast(t('admin.modifyVerificationFailed', 'Unable to modify verification status.'), "error");
    }
  };

  const handleResolveReport = async (reportId, newStatus) => {
    try {
      await api.resolveAdminReport(reportId, newStatus, "Processed by trust & safety team");
      setReports(prev => prev.map(r => r.id === reportId ? { ...r, status: newStatus } : r));
      showToast(newStatus === 'resolved' ? t('admin.reportResolvedToast', 'Report resolved.') : t('admin.reportDismissedToast', 'Report dismissed.'), "success");
    } catch (err) {
      showToast(t('admin.reportUpdateFailed', 'Unable to update report status.'), "error");
    }
  };

  const filteredUsers = users.filter(u => 
    u.name?.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.email?.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.city?.toLowerCase().includes(userSearch.toLowerCase())
  );

  const pendingReportsCount = reports.filter(r => r.status === 'pending').length;
  const artistsCount = users.filter(u => u.role === 'artist').length;
  const producersCount = users.filter(u => u.role === 'producer').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-line">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs text-accent-text font-semibold uppercase tracking-wider mb-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{t('admin.trustSafetyBadge', 'ArtistHub Trust & Safety')}</span>
          </div>
          <h1 className="font-serif text-3xl font-bold text-ink">
            {t('admin.heading', 'Platform Administration')}
          </h1>
          <p className="text-xs text-muted mt-0.5">
            {t('admin.subtitle', 'Manage verified talent status, oversee account activations, and resolve moderation flags.')}
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-wrap gap-1 p-1.5 bg-surface-2 rounded-2xl border border-line max-w-full overflow-x-auto">
          {[
            { id: 'users', label: t('admin.tabUsers', { count: formatNumber(users.length), defaultValue: `Users (${users.length})` }) },
            { id: 'reports', label: t('admin.tabReports', { count: formatNumber(reports.length), defaultValue: `Reports (${reports.length})` }), badge: pendingReportsCount },
            { id: 'subscriptions', label: t('admin.tabSubscriptions', 'Subscriptions & Revenue') },
            { id: 'verifications', label: t('admin.tabVerifications', 'Verifications') },
            { id: 'emails', label: t('admin.tabEmails', 'Sent Emails') },
            { id: 'teachers', label: t('admin.tabTeachers', 'Teachers') },
            { id: 'venues', label: t('admin.tabVenues', 'Venues') },
            { id: 'casting-calls', label: t('admin.tabCastingCalls', 'Casting Calls') },
            { id: 'meetups', label: t('admin.tabMeetups', 'Meetups') },
            { id: 'reviews', label: t('admin.tabReviews', 'Reviews') },
            { id: 'audit-logs', label: t('admin.tabAuditLogs', 'Audit Logs') },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap px-3.5 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                activeTab === tab.id ? 'bg-accent text-ink shadow-sm font-bold' : 'text-muted hover:text-ink'
              }`}
            >
              {tab.label}
              {tab.badge > 0 && (
                <span className="ml-1.5 px-1.5 py-0.2 bg-red-600 text-white rounded-full text-[10px]">
                  {formatNumber(tab.badge)}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Overview Metric Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-card bg-surface border border-line shadow-xs">
          <div className="text-[11px] text-muted">{t('admin.statTotalAccounts', 'Total Accounts')}</div>
          <div className="font-serif tabular-nums text-2xl font-bold text-ink mt-0.5">{formatNumber(users.length)}</div>
        </div>
        <div className="p-4 rounded-card bg-surface border border-line shadow-xs">
          <div className="text-[11px] text-muted">{t('admin.statRegisteredArtists', 'Registered Artists')}</div>
          <div className="font-serif tabular-nums text-2xl font-bold text-accent-text mt-0.5">{formatNumber(artistsCount)}</div>
        </div>
        <div className="p-4 rounded-card bg-surface border border-line shadow-xs">
          <div className="text-[11px] text-muted">{t('admin.statRegisteredProducers', 'Registered Producers')}</div>
          <div className="font-serif tabular-nums text-2xl font-bold text-ink mt-0.5">{formatNumber(producersCount)}</div>
        </div>
        <div className="p-4 rounded-card bg-surface border border-line shadow-xs">
          <div className="text-[11px] text-muted">{t('admin.statPendingFlags', 'Pending Flags')}</div>
          <div className={`font-serif tabular-nums text-2xl font-bold mt-0.5 ${pendingReportsCount > 0 ? 'text-amber-800' : 'text-emerald-700'}`}>
            {formatNumber(pendingReportsCount)}
          </div>
        </div>
      </div>

      {/* USERS TAB */}
      {activeTab === 'users' && (
        <div className="bg-surface border border-line rounded-card overflow-hidden shadow-warm">
          <div className="p-4 border-b border-line bg-surface-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-bold text-ink">{t('admin.platformAccounts', 'Platform Accounts')}</span>
              <div className="flex flex-wrap gap-1">
                {['All', 'artist', 'producer', 'teacher', 'venue_owner', 'admin'].map(r => (
                  <button
                    key={r}
                    onClick={() => setRoleFilter(r)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all capitalize cursor-pointer ${
                      roleFilter === r
                        ? 'bg-accent text-ink'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {r === 'All' ? t('common.all', 'All') : translateLabel(r)}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={t('admin.filterUsersPlaceholder', 'Filter by name, email, city...')}
                className="w-full pl-8 pr-3 py-1.5 bg-surface border border-line rounded-xl text-xs text-ink placeholder-muted focus-visible:outline-none focus-visible:border-accent"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            {loadingUsers ? (
              <div className="p-12 text-center text-xs text-muted">
                <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                {t('admin.loadingMembers', 'Loading member records...')}
              </div>
            ) : filteredUsers.length > 0 ? (
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-2 text-muted uppercase tracking-wider border-b border-line">
                  <tr>
                    <th className="p-4">{t('admin.colNameEmail', 'Name & Email')}</th>
                    <th className="p-4">{t('admin.colRole', 'Role')}</th>
                    <th className="p-4">{t('admin.colHub', 'Hub')}</th>
                    <th className="p-4">{t('admin.colStatus', 'Status')}</th>
                    <th className="p-4">{t('admin.colVerified', 'Verified')}</th>
                    <th className="p-4 text-right">{t('admin.colModeration', 'Moderation Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-surface-2/60 transition-colors">
                      <td className="p-4">
                        <div className="font-bold text-ink">{u.name}</div>
                        <div className="text-[11px] text-muted">{u.email}</div>
                      </td>
                      <td className="p-4">
                        <Badge variant={u.role === 'artist' ? 'saffron' : (u.role === 'admin' ? 'danger' : 'neutral')} size="xs">
                          {translateLabel(u.role)}
                        </Badge>
                      </td>
                      <td className="p-4 text-muted">{translateLabel(u.city || "Pune")}</td>
                      <td className="p-4">
                        {u.is_active ? (
                          <span className="text-emerald-700 font-medium flex items-center gap-1">● {t('admin.statusActive', 'Active')}</span>
                        ) : (
                          <span className="text-red-700 font-medium flex items-center gap-1">● {t('admin.statusDeactivated', 'Deactivated')}</span>
                        )}
                      </td>
                      <td className="p-4">
                        <button
                          onClick={() => handleToggleVerified(u)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-colors cursor-pointer ${
                            u.is_verified 
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : 'bg-surface-2 border-line text-muted'
                          }`}
                        >
                          {u.is_verified ? t('admin.verifiedCheck', 'Verified ✓') : t('admin.unverified', 'Unverified')}
                        </button>
                      </td>
                      <td className="p-4 text-right">
                        <Button
                          variant={u.is_active ? "danger" : "secondary"}
                          size="sm"
                          onClick={() => handleToggleActive(u)}
                        >
                          {u.is_active ? t('admin.deactivate', 'Deactivate') : t('admin.activate', 'Activate')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-8 text-center text-xs text-muted">
                {t('admin.noUsersMatch', 'No users found matching query.')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* REPORTS TAB */}
      {activeTab === 'reports' && (
        <div className="bg-surface border border-line rounded-card overflow-hidden shadow-warm space-y-4 p-6">
          <div className="flex items-center justify-between pb-3 border-b border-line">
            <h2 className="font-serif text-xl font-bold text-ink">
              {t('admin.reportsHeading', 'Community Safety Flags & Reports')}
            </h2>
            <Button variant="ghost" size="sm" onClick={loadReports}>
              <RefreshCw className="w-3.5 h-3.5 mr-1" /> {t('common.refresh', 'Refresh')}
            </Button>
          </div>

          {loadingReports ? (
            <div className="p-12 text-center text-xs text-muted">
              <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              {t('admin.loadingReports', 'Loading moderation reports...')}
            </div>
          ) : reports.length > 0 ? (
            <div className="space-y-3">
              {reports.map((r) => (
                <div key={r.id} className="p-4 rounded-2xl bg-surface-2 border border-line space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2 flex-wrap">
                      <AlertTriangle className="w-4 h-4 text-amber-700" />
                      <span className="text-xs font-bold text-ink">
                        {t('admin.entityLabel', 'Entity:')} {r.reported_entity_type} ({r.reported_entity_id})
                      </span>
                      <Badge variant={r.status === 'pending' ? 'saffron' : 'success'} size="xs">
                        {translateLabel(r.status)}
                      </Badge>
                    </div>
                    <span className="text-[10px] text-muted">
                      {formatDate(r.created_at)}
                    </span>
                  </div>

                  <p className="text-xs text-muted leading-relaxed bg-surface p-3 rounded-xl border border-line font-light">
                    "{r.reason}"
                  </p>

                  {r.status === 'pending' && (
                    <div className="flex justify-end gap-2 pt-2">
                      <Button variant="ghost" size="sm" onClick={() => handleResolveReport(r.id, 'dismissed')}>
                        {t('admin.dismissReport', 'Dismiss Report')}
                      </Button>
                      <Button variant="primary" size="sm" onClick={() => handleResolveReport(r.id, 'resolved')}>
                        {t('admin.resolveVerify', 'Resolve & Mark Verified')}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 text-center text-xs text-muted">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
              {t('admin.noReportsPending', 'All community reports have been resolved! No pending flags.')}
            </div>
          )}
        </div>
      )}

      {/* Subscriptions & Revenue Tab */}
      {activeTab === 'subscriptions' && (
        <div className="space-y-8">
          
          {/* Revenue Statistics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="p-5 rounded-2xl bg-surface border border-line shadow-card">
              <div className="flex items-center justify-between text-muted text-xs mb-1">
                <span>{t('admin.totalRevenueLabel', 'Total Revenue Collected')}</span>
                <CreditCard className="w-4 h-4 text-accent-text" />
              </div>
              <div className="font-serif tabular-nums text-2xl sm:text-3xl font-bold text-ink">
                {formatCurrency(revenue?.total_revenue_inr || 0)}
              </div>
              <span className="text-[11px] text-muted block mt-1">{t('admin.fromCapturedTx', 'From all captured transactions')}</span>
            </div>

            <div className="p-5 rounded-2xl bg-surface border border-line shadow-card">
              <div className="flex items-center justify-between text-muted text-xs mb-1">
                <span>{t('admin.estimatedMrrLabel', 'Estimated MRR')}</span>
                <TrendingUp className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="font-serif tabular-nums text-2xl sm:text-3xl font-bold text-emerald-700">
                {formatCurrency(revenue?.estimated_mrr_inr || 0)}
              </div>
              <span className="text-[11px] text-muted block mt-1">{t('admin.mrrSubtitle', 'Monthly recurring revenue')}</span>
            </div>

            <div className="p-5 rounded-2xl bg-surface border border-line shadow-card">
              <div className="flex items-center justify-between text-muted text-xs mb-1">
                <span>{t('admin.paidSubscribersLabel', 'Paid Subscribers')}</span>
                <Sparkles className="w-4 h-4 text-accent-text" />
              </div>
              <div className="font-serif tabular-nums text-2xl sm:text-3xl font-bold text-ink">
                {formatNumber(revenue?.active_paid_subscriptions || 0)}
              </div>
              <span className="text-[11px] text-muted block mt-1">
                {t('admin.paidSubscribersBreakdown', { artists: formatNumber(revenue?.artist_paid_subscribers || 0), producers: formatNumber(revenue?.producer_paid_subscribers || 0), defaultValue: `${revenue?.artist_paid_subscribers || 0} Artists • ${revenue?.producer_paid_subscribers || 0} Producers` })}
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-surface border border-line shadow-card">
              <div className="flex items-center justify-between text-muted text-xs mb-1">
                <span>{t('admin.completedTxLabel', 'Completed Transactions')}</span>
                <ShieldCheck className="w-4 h-4 text-accent-text" />
              </div>
              <div className="font-serif tabular-nums text-2xl sm:text-3xl font-bold text-ink">
                {formatNumber(revenue?.successful_transactions || 0)}
              </div>
              <span className="text-[11px] text-muted block mt-1">{t('admin.verifiedCapturesSubtitle', 'Razorpay verified captures')}</span>
            </div>
          </div>

          {/* Subscribers Table */}
          <div className="p-6 sm:p-8 rounded-card bg-surface border border-line shadow-warm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-line">
              <div>
                <h3 className="font-serif text-lg font-bold text-ink">
                  {t('admin.membershipsHeading', 'Platform Memberships & Subscriptions')}
                </h3>
                <span className="text-xs text-muted">
                  {t('admin.membershipsSubtitle', 'Active member tiers, recurring billing cycles, and manual grants.')}
                </span>
              </div>
              <Button variant="ghost" size="sm" onClick={loadSubscriptions}>
                <RefreshCw className="w-3.5 h-3.5 mr-1" /> {t('common.refresh', 'Refresh')}
              </Button>
            </div>

            {loadingSubscriptions ? (
              <div className="p-12 text-center text-xs text-muted">
                <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                {t('admin.loadingSubscriptions', 'Loading subscriptions...')}
              </div>
            ) : subscriptions.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-line text-muted">
                      <th className="py-3 px-4 font-semibold">{t('admin.colUser', 'User')}</th>
                      <th className="py-3 px-4 font-semibold">{t('admin.colRole', 'Role')}</th>
                      <th className="py-3 px-4 font-semibold">{t('admin.colTierPlan', 'Tier / Plan')}</th>
                      <th className="py-3 px-4 font-semibold">{t('admin.colBillingCycle', 'Billing Cycle')}</th>
                      <th className="py-3 px-4 font-semibold">{t('admin.colStatus', 'Status')}</th>
                      <th className="py-3 px-4 font-semibold">{t('admin.colPeriodEnd', 'Period End')}</th>
                      <th className="py-3 px-4 font-semibold">{t('admin.colGateway', 'Gateway')}</th>
                      <th className="py-3 px-4 font-semibold text-right">{t('admin.colActions', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {subscriptions.map((sub) => {
                      const isFree = sub.plan_tier === 'free';
                      return (
                        <tr key={sub.user_id} className="hover:bg-surface-2/60 transition-colors">
                          <td className="py-3.5 px-4">
                            <strong className="text-ink font-serif block">{sub.user_name || t('admin.memberCap', 'Member')}</strong>
                            <span className="text-[11px] text-muted">{sub.user_email}</span>
                          </td>
                          <td className="py-3.5 px-4 capitalize text-muted">{translateLabel(sub.role)}</td>
                          <td className="py-3.5 px-4">
                            <Badge variant={isFree ? 'default' : 'saffron'} size="xs" className="font-bold">
                              {sub.plan_id ? t(`pricing.plan_${sub.plan_id}_name`, sub.plan_name) : sub.plan_name}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 capitalize text-muted">{translateLabel(sub.billing_cycle || 'monthly')}</td>
                          <td className="py-3.5 px-4">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              sub.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-line text-muted'
                            }`}>
                              {translateLabel(sub.status)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-muted">
                            {sub.current_period_end ? formatDate(sub.current_period_end) : t('billing.lifetime', 'Lifetime')}
                          </td>
                          <td className="py-3.5 px-4 text-muted capitalize text-[11px]">
                            {sub.gateway || translateLabel('free')}
                          </td>
                          <td className="py-3.5 px-4 text-right space-x-1.5">
                            <button
                              onClick={() => {
                                setTargetGrantUser(sub);
                                setGrantForm({
                                  plan_id: sub.role === 'producer' ? 'producer_pro' : 'artist_pro',
                                  duration_days: 30,
                                  billing_cycle: 'monthly',
                                  reason: 'Admin Granted VIP Access'
                                });
                                setGrantModalOpen(true);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-surface border border-line hover:border-accent text-accent-text text-xs font-semibold shadow-2xs transition-colors"
                            >
                              {t('admin.grantTierBtn', 'Grant Tier')}
                            </button>
                            {!isFree && (
                              <button
                                onClick={() => handleRevokePlan(sub)}
                                className="px-2.5 py-1 rounded-lg bg-surface border border-line hover:border-red-400 text-red-600 text-xs font-semibold shadow-2xs transition-colors"
                              >
                                {t('admin.revokeBtn', 'Revoke')}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-12 text-center text-xs text-muted">
                {t('admin.noSubscriptionsFound', 'No active subscriptions found.')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VERIFICATIONS TAB */}
      {activeTab === 'verifications' && (
        <div className="bg-surface border border-line rounded-card p-6 space-y-4 shadow-warm">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-ink">{t('admin.verificationsHeading', 'Artist Verification Applications')}</h2>
            <Button variant="ghost" size="sm" onClick={() => loadExtendedTab('verifications')}>{t('common.refresh', 'Refresh')}</Button>
          </div>
          {loadingTab ? (
            <p className="text-xs text-muted">{t('admin.loadingVerifications', 'Loading verification queue...')}</p>
          ) : verifications.length === 0 ? (
            <p className="text-xs text-muted py-8 text-center">{t('admin.noVerifications', 'No pending or processed verification applications.')}</p>
          ) : (
            <div className="space-y-3">
              {verifications.map((v) => (
                <div key={v.id} className="p-4 rounded-2xl bg-surface-2 border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-ink">{v.artist_name || v.user_id}</span>
                      <Badge variant={v.status === 'verified' ? 'success' : v.status === 'rejected' ? 'error' : 'accent'}>{translateLabel(v.status)}</Badge>
                    </div>
                    <p className="text-muted">{t('admin.proofUrlLabel', 'Proof URL:')} {v.proof_url || v.id_reference || t('admin.submittedInStudio', 'Submitted in studio')}</p>
                    {v.notes && <p className="text-ink/80">{v.notes}</p>}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={async () => {
                        await api.reviewAdminVerification(v.id, 'verified', 'Approved by Trust & Safety');
                        showToast(t('admin.artistVerifiedToast', 'Artist verified!'), 'success');
                        loadExtendedTab('verifications');
                      }}
                    >
                      {t('admin.approveBadgeBtn', 'Approve Badge')}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={async () => {
                        await api.reviewAdminVerification(v.id, 'rejected', 'Insufficient production proof');
                        showToast(t('admin.verificationRejectedToast', 'Verification rejected.'), 'info');
                        loadExtendedTab('verifications');
                      }}
                    >
                      {t('admin.rejectBtn', 'Reject')}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SENT EMAILS & DEV-OUTBOX TAB */}
      {activeTab === 'emails' && (
        <div className="bg-surface border border-line rounded-card p-6 space-y-4 shadow-warm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-xl font-bold text-ink">{t('admin.sentEmailsHeading', 'Sent Emails & Dev-Outbox Log')}</h2>
              <p className="text-xs text-muted">{t('admin.sentEmailsSubtitle', 'Payment receipts, failure alerts, audition reminders, and HTML files saved in /dev-outbox when SMTP is not set.')}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => loadExtendedTab('emails')}>{t('common.refresh', 'Refresh')}</Button>
          </div>
          {loadingTab ? (
            <p className="text-xs text-muted">{t('admin.loadingEmails', 'Loading dispatched emails...')}</p>
          ) : sentEmails.length === 0 ? (
            <p className="text-xs text-muted py-8 text-center">{t('admin.noEmailsYet', 'No emails dispatched yet.')}</p>
          ) : (
            <div className="space-y-2.5">
              {sentEmails.map((em) => (
                <div key={em.id} className="p-4 rounded-2xl bg-surface-2 border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant={em.mode === 'smtp' ? 'success' : 'accent'}>{em.mode || 'dev-outbox'}</Badge>
                      <span className="font-bold text-ink">{em.subject}</span>
                    </div>
                    <p className="text-muted mt-1">{t('admin.emailToLabel', 'To:')} {em.to_email} • {em.created_at ? formatDateTime(em.created_at) : ''}</p>
                    {em.outbox_path && <p className="text-[11px] text-accent-text font-mono mt-0.5">{em.outbox_path}</p>}
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => setPreviewEmail(em)}>{t('admin.previewHtmlBtn', 'Preview HTML')}</Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TEACHERS MODERATION TAB */}
      {activeTab === 'teachers' && (
        <div className="bg-surface border border-line rounded-card p-6 space-y-4 shadow-warm">
          <h2 className="font-serif text-xl font-bold text-ink">{t('admin.teachersModHeading', { count: formatNumber(teachersList.length), defaultValue: `Teachers & Mentors (${teachersList.length})` })}</h2>
          <div className="space-y-2.5">
            {teachersList.map((tItem) => (
              <div key={tItem.id} className="p-4 rounded-2xl bg-surface-2 border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-ink">{tItem.name}</span>
                    <Badge variant="accent">{translateLabel(tItem.category)}</Badge>
                    {tItem.is_sample && <Badge variant="default">{t('common.sampleListing', 'Sample listing')}</Badge>}
                    {!tItem.is_active && <Badge variant="error">{t('admin.hiddenBadge', 'Hidden')}</Badge>}
                  </div>
                  <p className="text-muted mt-0.5">{translateLabel(tItem.city)} • {translateLabel(tItem.mode)} • {formatCurrency(tItem.fee_per_month || 0)}{t('admin.perMoShort', '/mo')}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      await api.moderateAdminTeacher(tItem.id, { is_featured: !tItem.is_featured });
                      showToast(t('admin.teacherFeaturedToast', 'Teacher featured status updated.'), 'success');
                      loadExtendedTab('teachers');
                    }}
                  >
                    {tItem.is_featured ? t('admin.unfeatureBtn', 'Unfeature') : t('admin.featureBtn', 'Feature')}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      await api.moderateAdminTeacher(tItem.id, { is_active: !tItem.is_active });
                      showToast(t('admin.teacherVisibilityToast', 'Teacher visibility updated.'), 'success');
                      loadExtendedTab('teachers');
                    }}
                  >
                    {tItem.is_active ? t('admin.deactivate', 'Deactivate') : t('admin.activate', 'Activate')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VENUES MODERATION TAB */}
      {activeTab === 'venues' && (
        <div className="bg-surface border border-line rounded-card p-6 space-y-4 shadow-warm">
          <h2 className="font-serif text-xl font-bold text-ink">{t('admin.venuesModHeading', { count: formatNumber(venuesList.length), defaultValue: `Shooting Locations & Venues (${venuesList.length})` })}</h2>
          <div className="space-y-2.5">
            {venuesList.map((v) => (
              <div key={v.id} className="p-4 rounded-2xl bg-surface-2 border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-ink">{v.name}</span>
                    <Badge variant="accent">{translateLabel(v.category)}</Badge>
                    {v.is_sample && <Badge variant="default">{t('common.sampleListing', 'Sample listing')}</Badge>}
                    {!v.is_active && <Badge variant="error">{t('admin.hiddenBadge', 'Hidden')}</Badge>}
                  </div>
                  <p className="text-muted mt-0.5">{translateLabel(v.city)} • {formatCurrency(v.price_per_day || 0)}{t('locations.perDayShort', '/day')}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      await api.moderateAdminVenue(v.id, { is_featured: !v.is_featured });
                      showToast(t('admin.venueFeaturedToast', 'Venue featured status updated.'), 'success');
                      loadExtendedTab('venues');
                    }}
                  >
                    {v.is_featured ? t('admin.unfeatureBtn', 'Unfeature') : t('admin.featureBtn', 'Feature')}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      await api.moderateAdminVenue(v.id, { is_active: !v.is_active });
                      showToast(t('admin.venueVisibilityToast', 'Venue visibility updated.'), 'success');
                      loadExtendedTab('venues');
                    }}
                  >
                    {v.is_active ? t('admin.deactivate', 'Deactivate') : t('admin.activate', 'Activate')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CASTING CALLS TAB */}
      {activeTab === 'casting-calls' && (
        <div className="bg-surface border border-line rounded-card p-6 space-y-4 shadow-warm">
          <h2 className="font-serif text-xl font-bold text-ink">{t('admin.castingCallsModHeading', { count: formatNumber(castingCallsList.length), defaultValue: `Casting Calls (${castingCallsList.length})` })}</h2>
          <div className="space-y-2.5">
            {castingCallsList.map((c) => (
              <div key={c.id} className="p-4 rounded-2xl bg-surface-2 border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-ink">{c.role_title} ({c.project_title})</span>
                    <Badge variant={c.status === 'open' ? 'success' : 'default'}>{translateLabel(c.status)}</Badge>
                    {c.is_sample && <Badge variant="default">{t('common.sampleListing', 'Sample listing')}</Badge>}
                  </div>
                  <p className="text-muted mt-0.5">{c.producer_name} • {translateLabel(c.city)} • {translateLabel(c.profession)}</p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    const nextStatus = c.status === 'open' ? 'closed' : 'open';
                    await api.moderateAdminCastingCall(c.id, nextStatus);
                    showToast(nextStatus === 'open' ? t('admin.callReopenedToast', 'Casting call marked open.') : t('admin.callClosedToast', 'Casting call marked closed.'), 'success');
                    loadExtendedTab('casting-calls');
                  }}
                >
                  {c.status === 'open' ? t('admin.closeCallBtn', 'Close Call') : t('admin.reopenCallBtn', 'Reopen Call')}
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MEETUPS TAB */}
      {activeTab === 'meetups' && (
        <div className="bg-surface border border-line rounded-card p-6 space-y-4 shadow-warm">
          <h2 className="font-serif text-xl font-bold text-ink">{t('admin.meetupsModHeading', { count: formatNumber(meetupsList.length), defaultValue: `Meetups & Workshops (${meetupsList.length})` })}</h2>
          <div className="space-y-2.5">
            {meetupsList.map((m) => (
              <div key={m.id} className="p-4 rounded-2xl bg-surface-2 border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-ink">{m.title}</span>
                    <Badge variant="accent">{translateLabel(m.meetup_type)}</Badge>
                    {m.is_sample && <Badge variant="default">{t('common.sampleListing', 'Sample listing')}</Badge>}
                  </div>
                  <p className="text-muted mt-0.5">{m.venue_name}, {translateLabel(m.city)} • {t('admin.hostLabel', 'Host:')} {m.organizer_name}</p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    await api.deleteAdminMeetup(m.id);
                    showToast(t('admin.meetupRemovedToast', 'Meetup removed.'), 'info');
                    loadExtendedTab('meetups');
                  }}
                >
                  {t('common.remove', 'Remove')}
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* REVIEWS TAB */}
      {activeTab === 'reviews' && (
        <div className="bg-surface border border-line rounded-card p-6 space-y-4 shadow-warm">
          <h2 className="font-serif text-xl font-bold text-ink">{t('admin.reviewsModHeading', { count: formatNumber(reviewsList.length), defaultValue: `Reviews Moderation (${reviewsList.length})` })}</h2>
          {reviewsList.length === 0 ? (
            <p className="text-xs text-muted py-6 text-center">{t('admin.noReviewsSubmitted', 'No user reviews submitted yet.')}</p>
          ) : (
            <div className="space-y-2.5">
              {reviewsList.map((r) => (
                <div key={r.id} className="p-4 rounded-2xl bg-surface-2 border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-ink">{r.reviewer_name}</span>
                      <Badge variant="accent">{translateLabel(r.target_type)}</Badge>
                      <Badge variant={r.status === 'approved' ? 'success' : 'error'}>{translateLabel(r.status)}</Badge>
                    </div>
                    <p className="text-ink/90 mt-1">{'★'.repeat(r.rating || 5)} — {r.comment}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={async () => {
                        await api.moderateAdminReview(r.id, 'approved');
                        loadExtendedTab('reviews');
                      }}
                    >
                      {t('admin.approveBtn', 'Approve')}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={async () => {
                        await api.moderateAdminReview(r.id, 'hidden');
                        loadExtendedTab('reviews');
                      }}
                    >
                      {t('admin.hideBtn', 'Hide')}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* AUDIT LOGS TAB */}
      {activeTab === 'audit-logs' && (
        <div className="bg-surface border border-line rounded-card p-6 space-y-4 shadow-warm">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-ink">{t('admin.auditLogsHeading', { count: formatNumber(auditLogs.length), defaultValue: `Audit Logs (${auditLogs.length})` })}</h2>
            <Button variant="ghost" size="sm" onClick={() => loadExtendedTab('audit-logs')}>{t('common.refresh', 'Refresh')}</Button>
          </div>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-muted py-6 text-center">{t('admin.noAuditLogs', 'No audit log entries recorded yet.')}</p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-3 rounded-xl bg-surface-2 border border-line text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-ink">{log.action}</span>
                    <span className="text-muted"> • {log.entity_type} ({log.entity_id}) • {t('admin.actorLabel', 'actor:')} {translateLabel(log.actor_role)}</span>
                  </div>
                  <span className="text-[11px] text-muted">{log.created_at ? formatDateTime(log.created_at) : ''}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Email HTML Preview Modal */}
      {previewEmail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/70 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-surface rounded-3xl border border-line shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-line">
              <div>
                <h3 className="font-serif font-bold text-lg text-ink">{previewEmail.subject}</h3>
                <p className="text-xs text-muted">{t('admin.emailToLabel', 'To:')} {previewEmail.to_email}</p>
              </div>
              <button onClick={() => setPreviewEmail(null)} aria-label={t('common.close', 'Close')} className="text-muted hover:text-ink">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto bg-white">
              <iframe
                title={t('admin.emailPreviewIframe', 'Email Preview')}
                srcDoc={previewEmail.html_body || `<p>${previewEmail.subject}</p>`}
                className="w-full h-96 border border-line rounded-xl"
              />
            </div>
          </div>
        </div>
      )}

      {/* Manual Grant Modal */}
      {grantModalOpen && targetGrantUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/70 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md bg-surface rounded-3xl border border-line shadow-2xl p-6 text-ink">
            <div className="flex items-center justify-between pb-4 border-b border-line">
              <div>
                <h3 className="font-serif font-bold text-lg text-ink">{t('admin.grantModalTitle', 'Grant Plan to Member')}</h3>
                <p className="text-xs text-muted">{targetGrantUser.user_name} ({targetGrantUser.user_email})</p>
              </div>
              <button
                onClick={() => setGrantModalOpen(false)}
                aria-label={t('common.close', 'Close')}
                className="p-1 text-muted hover:text-ink rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleGrantPlan} className="space-y-4 pt-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-ink">{t('admin.selectPlanLabel', 'Select Tier / Plan')}</label>
                <select
                  value={grantForm.plan_id}
                  onChange={(e) => setGrantForm({ ...grantForm, plan_id: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-line bg-surface-2 text-ink focus:outline-none focus:border-accent text-xs"
                >
                  <optgroup label={t('admin.optgroupArtist', 'Artist Plans')}>
                    <option value="artist_free">{t('pricing.plan_artist_free_name', 'Artist Free')}</option>
                    <option value="artist_pro">{t('pricing.plan_artist_pro_name', 'Artist Pro Performer')}</option>
                    <option value="artist_premium">{t('pricing.plan_artist_premium_name', 'Artist Elite Premium')}</option>
                  </optgroup>
                  <optgroup label={t('admin.optgroupProducer', 'Producer Plans')}>
                    <option value="producer_free">{t('pricing.plan_producer_free_name', 'Producer Free Starter')}</option>
                    <option value="producer_pro">{t('pricing.plan_producer_pro_name', 'Producer Casting Pro')}</option>
                    <option value="producer_studio">{t('pricing.plan_producer_studio_name', 'Producer Studio Enterprise')}</option>
                  </optgroup>
                  <optgroup label={t('admin.optgroupTeacherVenue', 'Teacher & Venue Plans')}>
                    <option value="teacher_featured">{t('pricing.plan_teacher_featured_name', 'Teacher Featured Mentor')}</option>
                    <option value="venue_featured">{t('pricing.plan_venue_featured_name', 'Venue Featured Location')}</option>
                  </optgroup>
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-ink">{t('admin.grantDurationLabel', 'Grant Duration (Days)')}</label>
                <input
                  type="number"
                  min="1"
                  max="3650"
                  value={grantForm.duration_days}
                  onChange={(e) => setGrantForm({ ...grantForm, duration_days: parseInt(e.target.value) || 30 })}
                  className="w-full p-2.5 rounded-xl border border-line bg-surface-2 text-ink focus:outline-none focus:border-accent text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-ink">{t('admin.grantReasonLabel', 'Administrative Reason / Notes')}</label>
                <input
                  type="text"
                  value={grantForm.reason}
                  onChange={(e) => setGrantForm({ ...grantForm, reason: e.target.value })}
                  placeholder={t('admin.grantReasonPlaceholder', 'e.g. VIP Trial, Partner Studio, Festival Press...')}
                  className="w-full p-2.5 rounded-xl border border-line bg-surface-2 text-ink focus:outline-none focus:border-accent text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-line">
                <Button variant="ghost" size="sm" type="button" onClick={() => setGrantModalOpen(false)}>
                  {t('common.cancel', 'Cancel')}
                </Button>
                <Button variant="primary" size="sm" type="submit" disabled={granting}>
                  {granting ? t('admin.grantingBtn', 'Granting...') : t('admin.confirmGrantBtn', 'Confirm Grant')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
