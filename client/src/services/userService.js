import { apiClient } from './apiClient';

export const userService = {
  async updateProfile(payload) {
    const res = await apiClient.patch('/users/me', payload);
    return res.data.data;
  },

  async changePassword(payload) {
    const res = await apiClient.patch('/users/me/password', payload);
    return res.data.data;
  },
};

export const settingsService = {
  async get() {
    const res = await apiClient.get('/settings');
    return res.data.data;
  },

  async update(payload) {
    const res = await apiClient.patch('/settings', payload);
    return res.data.data;
  },
};

export const categoryService = {
  async list(params = {}) {
    const res = await apiClient.get('/categories', { params });
    return res.data.data;
  },

  async create(payload) {
    const res = await apiClient.post('/categories', payload);
    return res.data.data;
  },

  async update(id, payload) {
    const res = await apiClient.patch(`/categories/${id}`, payload);
    return res.data.data;
  },

  async remove(id) {
    const res = await apiClient.delete(`/categories/${id}`);
    return res.data.data;
  },
};
