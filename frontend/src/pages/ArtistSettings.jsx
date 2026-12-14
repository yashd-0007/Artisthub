import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { ConfirmationModal } from '../components/common/ConfirmationModal';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Settings, Lock, Eye, Trash2, KeyRound, ShieldAlert, Globe } from 'lucide-react';
import api from '../services/api';

export const ArtistSettings = () => {
  const { user, logout, updateUser } = useAuth();
  const { showToast } = useToast();
  const { lang, setLang, t } = useLanguage();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);

  const [visibility, setVisibility] = useState('public');
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast(t('validation.passwordMin', "New password must be at least 8 characters long."), "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast(t('validation.passwordMismatch', "Passwords do not match."), "error");
      return;
    }

    setPasswordLoading(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      showToast(t('artist.passwordUpdatedToast', "Password updated successfully!"), "success");
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      showToast(err.message || t('artist.passwordUpdateError', "Failed to update password."), "error");
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleVisibilityChange = async (newVisibility) => {
    setVisibility(newVisibility);
    try {
      await api.updateMyProfile({ visibility: newVisibility });
      updateUser({ visibility: newVisibility });
      showToast(t('artist.visibilityUpdatedToast', "Profile visibility switched to {{visibility}}.", { visibility: t(`artist.vis_${newVisibility}`, newVisibility) }), "success");
    } catch (err) {
      showToast(t('artist.visibilityUpdateError', "Failed to update visibility."), "error");
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteLoading(true);
    try {
      await api.deleteAccount();
      showToast(t('artist.accountDeletedToast', "Your account and portfolio have been permanently removed."), "info");
      logout();
    } catch (err) {
      showToast(err.message || t('artist.accountDeleteError', "Failed to delete account."), "error");
    } finally {
      setDeleteLoading(false);
      setDeleteModalOpen(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Header */}
      <div className="pb-6 border-b border-line">
        <div className="inline-flex items-center gap-1.5 text-xs text-accent-text font-semibold uppercase tracking-wider mb-1">
          <Settings className="w-3.5 h-3.5" />
          <span>{t('artist.settingsKicker', 'Account & Security')}</span>
        </div>
        <h1 className="font-serif text-3xl font-bold text-ink">
          {t('artist.settingsTitle', 'Artist Account Settings')}
        </h1>
        <p className="text-xs text-muted mt-0.5">
          {t('artist.settingsSubtitle', 'Manage your credentials, directory visibility, and privacy preferences.')}
        </p>
      </div>

      <div className="space-y-8">
        
        {/* Display Language Preference */}
        <div className="p-6 sm:p-8 rounded-card bg-surface border border-line shadow-warm space-y-4">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-accent-text" />
            <h3 className="font-serif text-lg font-bold text-ink">
              {t('common.interfaceLanguageTitle', 'Interface & Notification Language')}
            </h3>
          </div>
          <p className="text-xs text-muted">
            {t('common.interfaceLanguageSub', 'Choose the language for menus, labels, notifications, invoices, and automated emails.')}
          </p>
          <div className="grid grid-cols-3 gap-3 max-w-md pt-1">
            {[
              { code: 'en', label: 'English' },
              { code: 'mr', label: 'मराठी' },
              { code: 'hi', label: 'हिंदी' },
            ].map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLang(item.code)}
                className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  lang === item.code
                    ? 'border-accent bg-accent/15 text-accent-text shadow-xs'
                    : 'border-line bg-surface-2 text-ink hover:border-accent/50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Profile Visibility Preferences */}
        <div className="p-6 sm:p-8 rounded-card bg-surface border border-line shadow-warm space-y-4">
          <div className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-accent-text" />
            <h3 className="font-serif text-lg font-bold text-ink">
              {t('artist.visibilityTitle', 'Directory Discovery & Visibility')}
            </h3>
          </div>
          <p className="text-xs text-muted">
            {t('artist.visibilitySubtitle', 'Control whether your portfolio appears in public searches or remains private for direct links only.')}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <label
              className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                visibility === 'public'
                  ? 'border-accent bg-accent/10 shadow-xs'
                  : 'border-line bg-surface-2 hover:border-accent/40'
              }`}
            >
              <input
                type="radio"
                name="visibility"
                checked={visibility === 'public'}
                onChange={() => handleVisibilityChange('public')}
                className="sr-only"
              />
              <div className="text-sm font-bold text-ink mb-1">{t('artist.visibilityPublicTitle', 'Public (Recommended)')}</div>
              <p className="text-xs text-muted leading-relaxed">
                {t('artist.visibilityPublicSettingsDesc', 'Indexed in talent searches, Casting Copilot queries, and regional discovery.')}
              </p>
            </label>

            <label
              className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                visibility === 'private'
                  ? 'border-accent bg-accent/10 shadow-xs'
                  : 'border-line bg-surface-2 hover:border-accent/40'
              }`}
            >
              <input
                type="radio"
                name="visibility"
                checked={visibility === 'private'}
                onChange={() => handleVisibilityChange('private')}
                className="sr-only"
              />
              <div className="text-sm font-bold text-ink mb-1">{t('artist.visibilityPrivateTitle', 'Audition-Only / Private')}</div>
              <p className="text-xs text-muted leading-relaxed">
                {t('artist.visibilityPrivateSettingsDesc', 'Hidden from public searches. Accessible solely via direct portfolio URL.')}
              </p>
            </label>
          </div>
        </div>

        {/* Change Password Form */}
        <div className="p-6 sm:p-8 rounded-card bg-surface border border-line shadow-warm space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-accent-text" />
            <h3 className="font-serif text-lg font-bold text-ink">
              {t('artist.changePasswordTitle', 'Change Security Password')}
            </h3>
          </div>

          <form onSubmit={handlePasswordChange} className="space-y-4 max-w-lg">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="currentPassword">
                {t('artist.currentPasswordLabel', 'Current Password *')}
              </label>
              <input
                id="currentPassword"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 bg-surface-2 border border-line rounded-xl text-xs text-ink focus-visible:outline-none focus-visible:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="newPassword">
                {t('auth.newPasswordLabel', 'New Password * (min 8 characters)')}
              </label>
              <input
                id="newPassword"
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 bg-surface-2 border border-line rounded-xl text-xs text-ink focus-visible:outline-none focus-visible:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="confirmPassword">
                {t('auth.confirmNewPasswordLabel', 'Confirm New Password *')}
              </label>
              <input
                id="confirmPassword"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 bg-surface-2 border border-line rounded-xl text-xs text-ink focus-visible:outline-none focus-visible:border-accent"
              />
            </div>

            <Button type="submit" variant="primary" size="sm" disabled={passwordLoading}>
              {passwordLoading ? t('artist.updatingPassword', "Updating...") : t('artist.updatePasswordBtn', "Update Password")}
            </Button>
          </form>
        </div>

        {/* Danger Zone: Delete Account */}
        <div className="p-6 sm:p-8 rounded-card bg-surface border border-red-200 shadow-warm space-y-4">
          <div className="flex items-center gap-2 text-red-700">
            <ShieldAlert className="w-5 h-5" />
            <h3 className="font-serif text-lg font-bold">
              {t('artist.dangerZoneTitle', 'Danger Zone: Account Deletion')}
            </h3>
          </div>
          <p className="text-xs text-muted leading-relaxed">
            {t('artist.dangerZoneDesc', 'Permanently remove your artist credentials, credits timeline, and portfolio media. This action is irreversible.')}
          </p>

          <Button
            variant="danger"
            size="sm"
            onClick={() => setDeleteModalOpen(true)}
          >
            <Trash2 className="w-4 h-4 mr-1.5" /> {t('artist.deleteAccountBtn', 'Delete My Account & Profile')}
          </Button>
        </div>

      </div>

      {/* Confirmation Dialog */}
      <ConfirmationModal
        isOpen={deleteModalOpen}
        title={t('artist.deleteConfirmTitle', "Permanently Delete Artist Account?")}
        message={t('artist.deleteConfirmMsg', "This will immediately unpublish your portfolio, delete all stage & screen credit records, and remove your account from all audition pipelines. Are you sure?")}
        confirmText={t('artist.deleteConfirmYes', "Yes, Delete Permanently")}
        cancelText={t('artist.deleteConfirmNo', "Keep My Profile")}
        isDestructive={true}
        loading={deleteLoading}
        onConfirm={handleDeleteAccount}
        onClose={() => setDeleteModalOpen(false)}
      />

    </div>
  );
};
