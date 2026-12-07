import { apiClient } from './apiClient';

export const transactionService = {
  async list(params = {}) {
    const res = await apiClient.get('/transactions', { params });
    return {
      items: res.data.data || [],
      pagination: res.data.meta?.pagination || null,
    };
  },

  async summary(params = {}) {
    const res = await apiClient.get('/transactions/summary', { params });
    return res.data.data;
  },

  async create(payload) {
    const res = await apiClient.post('/transactions', payload);
    return res.data.data;
  },

  async update(id, payload) {
    const res = await apiClient.patch(`/transactions/${id}`, payload);
    return res.data.data;
  },

  async remove(id) {
    const res = await apiClient.delete(`/transactions/${id}`);
    return res.data.data;
  },

  async exportCsv(params = {}) {
    const res = await apiClient.get('/transactions/export', {
      params,
      responseType: 'blob',
    });
    return res.data;
  },
};

export const budgetService = {
  async list(periodKey) {
    const res = await apiClient.get('/budgets', { params: { periodKey } });
    return res.data.data || [];
  },

  async create(payload) {
    const res = await apiClient.post('/budgets', payload);
    return res.data.data;
  },

  async update(id, payload) {
    const res = await apiClient.patch(`/budgets/${id}`, payload);
    return res.data.data;
  },

  async remove(id) {
    const res = await apiClient.delete(`/budgets/${id}`);
    return res.data.data;
  },

  async copyPrevious(fromPeriodKey, toPeriodKey) {
    const res = await apiClient.post('/budgets/copy-previous', { fromPeriodKey, toPeriodKey });
    return res.data.data;
  },
};

export const goalService = {
  async list(params = {}) {
    const res = await apiClient.get('/goals', { params });
    return res.data.data || [];
  },

  async create(payload) {
    const res = await apiClient.post('/goals', payload);
    return res.data.data;
  },

  async update(id, payload) {
    const res = await apiClient.patch(`/goals/${id}`, payload);
    return res.data.data;
  },

  async contribute(id, payload) {
    const res = await apiClient.post(`/goals/${id}/contributions`, payload);
    return res.data.data;
  },

  async listContributions(id) {
    const res = await apiClient.get(`/goals/${id}/contributions`);
    return res.data.data || [];
  },

  async deleteContribution(goalId, contributionId) {
    const res = await apiClient.delete(`/goals/${goalId}/contributions/${contributionId}`);
    return res.data.data;
  },

  async remove(id) {
    const res = await apiClient.delete(`/goals/${id}`);
    return res.data.data;
  },
};
