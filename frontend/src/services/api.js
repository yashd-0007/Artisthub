/**
 * ArtistHub API Client
 * Centralized fetch wrapper handling JWT authentication,
 * base URL configuration, 401 interception, and error responses.
 */

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

class ApiClient {
  constructor() {
    this.token = localStorage.getItem('artisthub_token');
  }

  setToken(token) {
    this.token = token;
    if (token) {
      localStorage.setItem('artisthub_token', token);
    } else {
      localStorage.removeItem('artisthub_token');
    }
  }

  getToken() {
    if (!this.token) {
      this.token = localStorage.getItem('artisthub_token');
    }
    return this.token;
  }

  async request(endpoint, options = {}) {
    const url = `${BASE_URL}${endpoint}`;
    const headers = {
      ...options.headers,
    };

    // Attach Accept-Language header for localized API errors, emails, and AI replies
    const currentLang = (typeof document !== 'undefined' && document.documentElement.lang) || localStorage.getItem('artisthub_lang') || 'en';
    if (!headers['Accept-Language']) {
      headers['Accept-Language'] = currentLang;
    }

    // Attach authorization bearer token if available
    const token = this.getToken();
    if (token && !headers['Authorization']) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    // Set JSON content-type if body is not FormData
    if (options.body && !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }

    try {
      const response = await fetch(url, { ...options, headers });
      
      if (response.status === 204) {
        return null;
      }

      let data;
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        const text = await response.text();
        data = { detail: text };
      }

      if (!response.ok) {
        // Auto-handle 401 expired or invalid JWT session
        if (response.status === 401 && !endpoint.includes('/auth/login')) {
          this.setToken(null);
          window.dispatchEvent(new CustomEvent('artisthub:unauthorized'));
        }

        const error = new Error(data.detail || 'An unexpected error occurred');
        error.status = response.status;
        error.data = data;
        throw error;
      }

      return data;
    } catch (err) {
      throw err;
    }
  }

  // Auth endpoints
  async register(userData) {
    const data = await this.request('/auth/register', {
      method: 'POST',
      body: userData,
    });
    if (data.access_token) {
      this.setToken(data.access_token);
    }
    return data;
  }

  async login(email, password) {
    const data = await this.request('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    if (data.access_token) {
      this.setToken(data.access_token);
    }
    return data;
  }

  async getMe() {
    return this.request('/auth/me');
  }

  async changePassword(currentPassword, newPassword) {
    return this.request('/auth/change-password', {
      method: 'POST',
      body: { current_password: currentPassword, new_password: newPassword },
    });
  }

  async deleteAccount() {
    return this.request('/auth/account', {
      method: 'DELETE',
    });
  }

  async requestPasswordReset(email) {
    return this.request('/auth/forgot-password', {
      method: 'POST',
      body: { email },
    });
  }

  async resetPassword(token, newPassword) {
    return this.request('/auth/reset-password', {
      method: 'POST',
      body: { token, new_password: newPassword },
    });
  }

  // Artists & Profiles
  async getPlatformStats() {
    return this.request('/artists/stats');
  }

  async getFeaturedArtists(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        query.append(key, val);
      }
    });
    return this.request(`/artists/featured?${query.toString()}`);
  }

  async getMyProfile() {
    return this.request('/artists/me');
  }

  async updateMyProfile(profileData) {
    return this.request('/artists/me', {
      method: 'PUT',
      body: profileData,
    });
  }

  async browseArtists(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        query.append(key, val);
      }
    });
    return this.request(`/artists/browse?${query.toString()}`);
  }

  async getArtistById(artistId) {
    return this.request(`/artists/${artistId}`);
  }

  // Media Uploads
  async uploadMedia(formData) {
    return this.request('/uploads/upload', {
      method: 'POST',
      body: formData,
    });
  }

  async deleteMedia(assetIndex) {
    return this.request(`/artists/me/media/${assetIndex}`, {
      method: 'DELETE',
    });
  }

  // Projects & Roles
  async getProjects() {
    return this.request('/projects/');
  }

  async getProjectDetail(projectId) {
    return this.request(`/projects/${projectId}`);
  }

  async createProject(projectData) {
    return this.request('/projects/', {
      method: 'POST',
      body: projectData,
    });
  }

  async addRole(projectId, roleData) {
    return this.request(`/projects/${projectId}/roles`, {
      method: 'POST',
      body: roleData,
    });
  }

  // Shortlists & Kanban
  async getRoleShortlists(roleId) {
    return this.request(`/shortlists/roles/${roleId}`);
  }

  async addToShortlist(roleId, artistId, status = 'Considering', notes = '') {
    return this.request('/shortlists/', {
      method: 'POST',
      body: { role_id: roleId, artist_id: artistId, status, notes },
    });
  }

  async updateShortlistStatus(shortlistId, status, notes) {
    return this.request(`/shortlists/${shortlistId}`, {
      method: 'PATCH',
      body: { status, notes },
    });
  }

  async removeFromShortlist(shortlistId) {
    return this.request(`/shortlists/${shortlistId}`, {
      method: 'DELETE',
    });
  }

  // Casting Copilot
  async copilotParse(requirementText) {
    return this.request('/copilot/parse', {
      method: 'POST',
      body: { requirement_text: requirementText },
    });
  }

  async copilotChat({ message, history = [], currentCriteria = null, activeArtistIds = [], roleId = null, projectTitle = null, roleTitle = null }) {
    return this.request('/copilot/chat', {
      method: 'POST',
      body: {
        message,
        history,
        current_criteria: currentCriteria,
        active_artist_ids: activeArtistIds,
        role_id: roleId,
        project_title: projectTitle,
        role_title: roleTitle,
      },
    });
  }

  async copilotMatch(criteria, limit = 10, roleId = null) {
    return this.request('/copilot/match', {
      method: 'POST',
      body: { criteria, limit, role_id: roleId },
    });
  }

  async copilotAction(action, data = {}) {
    return this.request('/copilot/action', {
      method: 'POST',
      body: { action, ...data },
    });
  }

  // Messages
  async getThreads() {
    return this.request('/messages/threads');
  }

  async getThreadMessages(contactId) {
    return this.request(`/messages/threads/${contactId}`);
  }

  async sendMessage(receiverId, content, projectId = null, roleId = null) {
    return this.request('/messages/', {
      method: 'POST',
      body: { receiver_id: receiverId, content, project_id: projectId, role_id: roleId },
    });
  }

  async getUnreadCount() {
    return this.request('/messages/unread-count');
  }

  // Reports
  async submitReport(entityType, entityId, reason) {
    return this.request('/reports/', {
      method: 'POST',
      body: { reported_entity_type: entityType, reported_entity_id: entityId, reason },
    });
  }

  // Admin
  async getAdminUsers(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/admin/users?${query}`);
  }

  async toggleUserStatus(userId, isActive, isVerified) {
    return this.request(`/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: { is_active: isActive, is_verified: isVerified },
    });
  }

  async getAdminReports() {
    return this.request('/admin/reports');
  }

  async resolveAdminReport(reportId, status, notes) {
    return this.request(`/admin/reports/${reportId}?status_update=${status}&admin_notes=${encodeURIComponent(notes || '')}`, {
      method: 'PATCH',
    });
  }

  // Payments & Subscriptions
  async getPaymentConfig() {
    return this.request('/payments/config');
  }

  async getPlans(role = null) {
    const query = role ? `?role=${role}` : '';
    return this.request(`/payments/plans${query}`);
  }

  async validateCoupon(planId, billingCycle, couponCode) {
    return this.request('/payments/validate-coupon', {
      method: 'POST',
      body: { plan_id: planId, billing_cycle: billingCycle, coupon_code: couponCode },
    });
  }

  async getMySubscription() {
    return this.request('/payments/my-subscription');
  }

  async getPaymentHistory() {
    return this.request('/payments/history');
  }

  async createPaymentOrder(payloadOrPlanId, billingCycle = 'monthly', idempotencyKey = null) {
    const body = typeof payloadOrPlanId === 'object'
      ? payloadOrPlanId
      : {
          plan_id: payloadOrPlanId,
          billing_cycle: billingCycle,
          accepted_terms: true,
          ...(idempotencyKey ? { idempotency_key: idempotencyKey } : {}),
        };
    return this.request('/payments/create-order', {
      method: 'POST',
      body,
    });
  }

  async getOrderStatus(orderId) {
    return this.request(`/payments/orders/${orderId}/status`);
  }

  async mockSimulatePayment(payload) {
    return this.request('/payments/mock/simulate', {
      method: 'POST',
      body: payload,
    });
  }

  async verifyPayment(payload) {
    return this.request('/payments/verify', {
      method: 'POST',
      body: payload,
    });
  }

  async switchToFreeTier() {
    return this.request('/payments/free-switch', {
      method: 'POST',
    });
  }

  async cancelSubscription() {
    return this.request('/payments/cancel', {
      method: 'POST',
    });
  }

  async getInvoices() {
    return this.request('/payments/invoices');
  }

  async getInvoiceDetail(invoiceId) {
    return this.request(`/payments/invoices/${invoiceId}`);
  }

  async downloadAuthenticatedFile(endpoint, filename) {
    const url = `${BASE_URL}${endpoint}`;
    const headers = {};
    const token = this.getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(url, { headers });
    if (!res.ok) {
      let msg = 'Download failed';
      try {
        const j = await res.json();
        msg = j.detail || msg;
      } catch (e) {}
      throw new Error(msg);
    }
    const blob = await res.blob();
    const objUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(objUrl);
  }

  async updatePreferences(prefs) {
    return this.request('/auth/preferences', { method: 'PATCH', body: prefs });
  }

  // Artist Strength, Analytics & Verification
  async getMyCompleteness() {
    return this.request('/artists/me/completeness');
  }

  async getMyAnalytics() {
    return this.request('/artists/me/analytics');
  }

  async submitVerification(payload) {
    return this.request('/artists/me/verification', { method: 'POST', body: payload });
  }

  // Casting Calls
  async getCastingCalls(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/casting-calls/${query ? `?${query}` : ''}`);
  }

  async createCastingCall(payload) {
    return this.request('/casting-calls/', { method: 'POST', body: payload });
  }

  async applyToCastingCall(callId, payload) {
    return this.request(`/casting-calls/${callId}/apply`, { method: 'POST', body: payload });
  }

  async getCastingCallApplicants(callId) {
    return this.request(`/casting-calls/${callId}/applicants`);
  }

  async shortlistCastingApplicant(callId, appId) {
    return this.request(`/casting-calls/${callId}/applicants/${appId}/shortlist`, { method: 'POST' });
  }

  // Skill-Gap Coach
  async analyzeSkillGap(payload) {
    return this.request('/copilot/skill-gap', { method: 'POST', body: payload });
  }

  // Auditions
  async getMyAuditions() {
    return this.request('/auditions/my');
  }

  async proposeAuditionSlots(payload) {
    return this.request('/auditions/', { method: 'POST', body: payload });
  }

  async respondToAudition(auditionId, payload) {
    return this.request(`/auditions/${auditionId}/respond`, { method: 'POST', body: payload });
  }

  // Learn & Teachers Directory
  async getTeacherCategories() {
    return this.request('/teachers/categories');
  }

  async getTeachers(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/teachers/${query ? `?${query}` : ''}`);
  }

  async getTeacherDetail(id) {
    return this.request(`/teachers/${id}`);
  }

  async toggleSaveTeacher(id) {
    return this.request(`/teachers/${id}/save`, { method: 'POST' });
  }

  async sendTeacherEnquiry(id, payload) {
    return this.request(`/teachers/${id}/enquire`, { method: 'POST', body: payload });
  }

  async enrollTeacherBatch(id, payload) {
    return this.request(`/teachers/${id}/enroll`, { method: 'POST', body: payload });
  }

  async getMyEnrollments() {
    return this.request('/teachers/enrollments/my');
  }

  async getTeacherDashboard() {
    return this.request('/teachers/me/dashboard');
  }

  async updateTeacherProfile(payload) {
    return this.request('/teachers/me/profile', { method: 'PUT', body: payload });
  }

  async addTeacherBatch(payload) {
    return this.request('/teachers/me/batches', { method: 'POST', body: payload });
  }

  async deleteTeacherBatch(batchId) {
    return this.request(`/teachers/me/batches/${batchId}`, { method: 'DELETE' });
  }

  // Shooting Locations & Venues
  async getVenueCategories() {
    return this.request('/venues/categories');
  }

  async getVenues(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/venues/${query ? `?${query}` : ''}`);
  }

  async getVenueDetail(id) {
    return this.request(`/venues/${id}`);
  }

  async toggleSaveVenue(id) {
    return this.request(`/venues/${id}/save`, { method: 'POST' });
  }

  async bookVenue(id, payload) {
    return this.request(`/venues/${id}/book`, { method: 'POST', body: payload });
  }

  async getMyVenueBookings() {
    return this.request('/venues/bookings/my');
  }

  async getVenueOwnerDashboard() {
    return this.request('/venues/owner/dashboard');
  }

  async createVenueListing(payload) {
    return this.request('/venues/', { method: 'POST', body: payload });
  }

  async respondVenueBooking(bookingId, payload) {
    return this.request(`/venues/bookings/${bookingId}/respond`, { method: 'PATCH', body: payload });
  }

  // Meetups
  async getMeetups(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/meetups/${query ? `?${query}` : ''}`);
  }

  async createMeetup(payload) {
    return this.request('/meetups/', { method: 'POST', body: payload });
  }

  async rsvpMeetup(id, statusVal) {
    return this.request(`/meetups/${id}/rsvp`, { method: 'POST', body: { status: statusVal } });
  }

  async checkinMeetup(id, code) {
    return this.request(`/meetups/${id}/checkin`, { method: 'POST', body: { code } });
  }

  async updateMeetupStatus(id, statusVal, postNotes = '') {
    return this.request(`/meetups/${id}/status?status_val=${statusVal}&post_notes=${encodeURIComponent(postNotes)}`, {
      method: 'PATCH',
    });
  }

  // Reviews
  async submitReview(payload) {
    return this.request('/reviews/', { method: 'POST', body: payload });
  }

  // Notifications, Global Search & Community Feed
  async getNotifications() {
    return this.request('/notifications');
  }

  async markNotificationRead(id) {
    return this.request(`/notifications/${id}/read`, { method: 'PATCH' });
  }

  async markAllNotificationsRead() {
    return this.request('/notifications/read-all', { method: 'POST' });
  }

  async globalSearch(q) {
    return this.request(`/search?q=${encodeURIComponent(q)}`);
  }

  async getCommunityUpdates() {
    return this.request('/community/updates');
  }

  // Extended Admin
  async getAdminSubscriptions(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/admin/subscriptions?${query}`);
  }

  async getAdminRevenue() {
    return this.request('/admin/revenue');
  }

  async adminGrantPlan(userId, payload) {
    return this.request(`/admin/subscriptions/${userId}/grant`, { method: 'POST', body: payload });
  }

  async adminRevokePlan(userId) {
    return this.request(`/admin/subscriptions/${userId}/revoke`, { method: 'POST' });
  }

  async getAdminVerifications() {
    return this.request('/admin/verifications');
  }

  async reviewAdminVerification(id, decision, notes = '') {
    return this.request(`/admin/verifications/${id}?decision=${decision}&notes=${encodeURIComponent(notes)}`, {
      method: 'PATCH',
    });
  }

  async getAdminEmails() {
    return this.request('/admin/emails');
  }

  async getAdminTeachers() {
    return this.request('/admin/teachers');
  }

  async moderateAdminTeacher(id, params) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/admin/teachers/${id}?${query}`, { method: 'PATCH' });
  }

  async getAdminVenues() {
    return this.request('/admin/venues');
  }

  async moderateAdminVenue(id, params) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/admin/venues/${id}?${query}`, { method: 'PATCH' });
  }

  async getAdminCastingCalls() {
    return this.request('/admin/casting-calls');
  }

  async moderateAdminCastingCall(id, statusVal) {
    return this.request(`/admin/casting-calls/${id}?status_val=${statusVal}`, { method: 'PATCH' });
  }

  async getAdminMeetups() {
    return this.request('/admin/meetups');
  }

  async deleteAdminMeetup(id) {
    return this.request(`/admin/meetups/${id}`, { method: 'DELETE' });
  }

  async getAdminReviews() {
    return this.request('/admin/reviews');
  }

  async moderateAdminReview(id, statusVal) {
    return this.request(`/admin/reviews/${id}?status_val=${statusVal}`, { method: 'PATCH' });
  }

  async getAdminAuditLogs() {
    return this.request('/admin/audit-logs');
  }

  // On-demand AI Translation for user-written content
  async translateText(text, targetLang) {
    return this.request('/copilot/translate', {
      method: 'POST',
      body: { text, target_lang: targetLang },
    });
  }

  // Producer Management & Production Tracking System
  async getProductionOverview(productionId) {
    const q = productionId ? `?production_id=${encodeURIComponent(productionId)}` : '';
    return this.request(`/production-ops/overview${q}`);
  }
  async createProductionOps(data) {
    return this.request('/production-ops/productions', { method: 'POST', body: data });
  }
  async addCastMember(data) {
    return this.request('/production-ops/cast', { method: 'POST', body: data });
  }
  async recordCastPayment(castId, data) {
    return this.request(`/production-ops/cast/${castId}/payments`, { method: 'POST', body: data });
  }
  async createScheduleOps(data) {
    return this.request('/production-ops/schedules', { method: 'POST', body: data });
  }
  async setAvailabilityOps(data) {
    return this.request('/production-ops/availability', { method: 'POST', body: data });
  }
  async createVenueOps(data) {
    return this.request('/production-ops/venues', { method: 'POST', body: data });
  }
  async addExpenseOps(data) {
    return this.request('/production-ops/expenses', { method: 'POST', body: data });
  }
  async addCrewOps(data) {
    return this.request('/production-ops/crew', { method: 'POST', body: data });
  }
  async addTaskOps(data) {
    return this.request('/production-ops/tasks', { method: 'POST', body: data });
  }
  async updateTaskStatusOps(taskId, status) {
    return this.request(`/production-ops/tasks/${taskId}?status=${encodeURIComponent(status)}`, { method: 'PATCH' });
  }
  async addDocumentOps(data) {
    return this.request('/production-ops/documents', { method: 'POST', body: data });
  }
  async getCalendarOps(productionId, eventType = 'all') {
    const p = new URLSearchParams();
    if (productionId) p.set('production_id', productionId);
    if (eventType) p.set('event_type', eventType);
    return this.request(`/production-ops/calendar?${p.toString()}`);
  }
  async quickSearchOps(q) {
    return this.request(`/production-ops/search?q=${encodeURIComponent(q)}`);
  }
}

export const api = new ApiClient();
export default api;
