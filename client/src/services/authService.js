import { apiClient, setAccessToken } from './apiClient';

export const authService = {
  async register(payload) {
    const res = await apiClient.post('/auth/register', payload);
    const { accessToken, user } = res.data.data;
    setAccessToken(accessToken);
    return user;
  },

  async login(payload) {
    const res = await apiClient.post('/auth/login', payload);
    const { accessToken, user } = res.data.data;
    setAccessToken(accessToken);
    return user;
  },

  async refresh() {
    const res = await apiClient.post('/auth/refresh');
    const { accessToken } = res.data.data;
    setAccessToken(accessToken);
    return accessToken;
  },

  async getMe() {
    const res = await apiClient.get('/auth/me');
    return res.data.data;
  },

  async logout() {
    try {
      await apiClient.post('/auth/logout');
    } finally {
      setAccessToken(null);
    }
  },

  async logoutAll() {
    try {
      await apiClient.post('/auth/logout-all');
    } finally {
      setAccessToken(null);
    }
  },
};
