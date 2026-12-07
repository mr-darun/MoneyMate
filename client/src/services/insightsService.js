import { apiClient } from './apiClient';

export const analyticsService = {
  async report(params = {}) {
    const res = await apiClient.get('/analytics/report', { params });
    return res.data.data;
  },

  async exportReport(params = {}) {
    const res = await apiClient.get('/analytics/export', {
      params,
      responseType: 'blob',
    });
    return res.data;
  },

  async overview(periodKey) {
    const res = await apiClient.get('/analytics/overview', { params: { periodKey } });
    return res.data.data;
  },

  async cashflow(params = {}) {
    const res = await apiClient.get('/analytics/cashflow', { params });
    return res.data.data || [];
  },

  async categoryBreakdown(params = {}) {
    const res = await apiClient.get('/analytics/category-breakdown', { params });
    return res.data.data || [];
  },

  async spendingPace(periodKey) {
    const res = await apiClient.get('/analytics/spending-pace', { params: { periodKey } });
    return res.data.data || [];
  },
};

export const notificationService = {
  async list(params = {}) {
    const res = await apiClient.get('/notifications', { params });
    return {
      items: res.data.data || [],
      unreadCount: res.data.meta?.unreadCount ?? 0,
      pagination: res.data.meta?.pagination || null,
    };
  },

  async markRead(id) {
    const res = await apiClient.patch(`/notifications/${id}/read`);
    return res.data.data;
  },

  async markAllRead() {
    const res = await apiClient.patch('/notifications/read-all');
    return res.data.data;
  },

  async remove(id) {
    const res = await apiClient.delete(`/notifications/${id}`);
    return res.data.data;
  },
};

export const aiService = {
  async getDashboardInsight(periodKey) {
    const res = await apiClient.get('/ai/insight', { params: { periodKey } });
    return res.data.data;
  },

  async listThreads() {
    const res = await apiClient.get('/ai/threads');
    return res.data.data || [];
  },

  async createThread(payload = {}) {
    const res = await apiClient.post('/ai/threads', payload);
    return res.data.data;
  },

  async getThread(threadId) {
    const res = await apiClient.get(`/ai/threads/${threadId}`);
    return res.data.data;
  },

  async sendMessage(threadId, payload) {
    const url = threadId ? `/ai/threads/${threadId}/messages` : '/ai/ask';
    const res = await apiClient.post(url, payload, {
      timeout: 30000,
    });
    return res.data.data;
  },

  async deleteThread(threadId) {
    const res = await apiClient.delete(`/ai/threads/${threadId}`);
    return res.data.data;
  },

  async clearAllThreads() {
    const res = await apiClient.delete('/ai/threads');
    return res.data.data;
  },
};
