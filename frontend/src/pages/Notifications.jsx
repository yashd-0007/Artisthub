import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import {
  Bell,
  Bookmark,
  Mail,
  CheckCircle2,
  Calendar,
  CreditCard,
  ChevronRight,
  Users,
  Megaphone,
  RefreshCw,
} from 'lucide-react';

export const Notifications = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, formatNumber, formatDateTime } = useLanguage();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getNotifications();
      setNotifications(res.items || []);
      setUnreadCount(res.unread_count || 0);
    } catch (err) {
      setError(err.message || t('notifications.loadError', 'Unable to load notifications.'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (notifId) => {
    try {
      await api.markNotificationRead(notifId);
      setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, is_read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // non-fatal
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
      showToast(t('notifications.markedAllRead', 'All notifications marked as read.'), 'success');
    } catch (err) {
      showToast(err.message || t('notifications.markReadError', 'Could not update notifications.'), 'error');
    }
  };

  const getIcon = (type) => {
    switch (type) {
      case 'shortlist':
        return <Bookmark className="w-5 h-5 text-accent-text" />;
      case 'message':
        return <Mail className="w-5 h-5 text-blue-600" />;
      case 'audition':
        return <Calendar className="w-5 h-5 text-accent-text" />;
      case 'meetup':
        return <Users className="w-5 h-5 text-emerald-700" />;
      case 'payment':
        return <CreditCard className="w-5 h-5 text-accent-text" />;
      case 'casting_call':
      case 'application':
        return <Megaphone className="w-5 h-5 text-accent-text" />;
      case 'verification':
      case 'verify':
        return <CheckCircle2 className="w-5 h-5 text-emerald-600" />;
      default:
        return <Bell className="w-5 h-5 text-accent-text" />;
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 min-h-screen">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-line">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs text-accent-text font-semibold uppercase tracking-wider mb-1">
            <Bell className="w-3.5 h-3.5" />
            <span>{t('notifications.activityAlerts', 'Activity & Alerts')} {unreadCount > 0 ? `• ${t('notifications.unreadCount', { count: formatNumber(unreadCount), defaultValue: `${unreadCount} Unread` })}` : ''}</span>
          </div>
          <h1 className="font-serif text-3xl font-bold text-ink">{t('notifications.heading', 'Notifications')}</h1>
          <p className="text-xs text-muted mt-0.5">
            {t('notifications.subtitle', 'Messages, casting call applications, audition slots, meetup invites, bookings, and payment receipts.')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={loadNotifications} aria-label={t('notifications.refreshAria', 'Refresh notifications')}>
            <RefreshCw className="w-3.5 h-3.5 mr-1" /> {t('common.refresh', 'Refresh')}
          </Button>
          {unreadCount > 0 && (
            <Button variant="secondary" size="sm" onClick={handleMarkAllRead}>
              {t('notifications.markAllRead', 'Mark All Read')}
            </Button>
          )}
        </div>
      </div>

      {/* Body */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-24 rounded-card bg-surface border border-line animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-8 rounded-card bg-surface border border-line text-center">
          <p className="text-sm text-ink mb-3">{error}</p>
          <Button variant="primary" size="sm" onClick={loadNotifications}>{t('common.retry', 'Retry')}</Button>
        </div>
      ) : notifications.length === 0 ? (
        <div className="p-12 rounded-card bg-surface border border-line text-center space-y-2">
          <Bell className="w-9 h-9 text-accent-text mx-auto opacity-80" />
          <h2 className="font-serif text-xl font-semibold text-ink">{t('notifications.caughtUpTitle', "You're all caught up")}</h2>
          <p className="text-xs text-muted max-w-md mx-auto">
            {user?.role === 'artist' ? t('notifications.artistEmptyHint', 'Notifications for audition invites, casting calls, meetups, and receipts will appear here.') : t('notifications.producerEmptyHint', 'Notifications for applications, venue bookings, meetups, and receipts will appear here.')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => {
            const isUnread = !n.is_read;
            return (
              <div
                key={n.id}
                onClick={() => isUnread && handleMarkRead(n.id)}
                className={`p-4 sm:p-5 rounded-card border transition-all flex items-start gap-4 cursor-pointer ${
                  isUnread
                    ? 'bg-surface-2 border-accent/50 shadow-xs ring-1 ring-accent/20'
                    : 'bg-surface border-line'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-surface border border-line flex items-center justify-center flex-shrink-0 shadow-xs">
                  {getIcon(n.type)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <h4 className="font-serif font-bold text-sm text-ink truncate">{n.title}</h4>
                      {isUnread && <Badge variant="accent" size="xs">{t('notifications.newBadge', 'New')}</Badge>}
                    </div>
                    <span className="text-[10px] text-muted flex-shrink-0">
                      {n.created_at ? formatDateTime(n.created_at) : ''}
                    </span>
                  </div>
                  <p className="text-xs text-muted leading-relaxed font-normal">{n.body}</p>
                  {n.link && (
                    <div className="pt-2">
                      <Link
                        to={n.link}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isUnread) handleMarkRead(n.id);
                        }}
                        className="text-xs text-accent-text hover:underline font-semibold inline-flex items-center gap-1"
                      >
                        {t('notifications.viewDetails', 'View Details')} <ChevronRight className="w-3 h-3" />
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
export default Notifications;
