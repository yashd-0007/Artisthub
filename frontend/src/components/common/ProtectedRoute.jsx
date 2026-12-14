import React, { useEffect, useRef } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { ROLE_DEFAULT_HOME } from '../../config/permissions';

export const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const { user, token, loading } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const location = useLocation();
  const hasToastedRef = useRef(false);

  useEffect(() => {
    if (!loading && user && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
      if (!hasToastedRef.current) {
        hasToastedRef.current = true;
        if (user.role === 'artist') {
          showToast(t('errors.artistOnlyPrivacyToast'), 'warning');
        } else {
          showToast(t('errors.forbiddenSub'), 'warning');
        }
      }
    }
  }, [loading, user, allowedRoles, showToast, t]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center">
        <div className="w-10 h-10 border-2 border-accent border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-xs text-muted font-medium">{t('common.loading')}</p>
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    const fallbackHome = ROLE_DEFAULT_HOME[user.role] || '/forbidden';
    return <Navigate to={fallbackHome} replace />;
  }

  return children;
};
