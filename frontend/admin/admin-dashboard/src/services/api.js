const API_BASE_URL = 'http://localhost:5000/api';

export const api = {
  // Authentication
  login: async (username, password) => {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    return response.json();
  },

  // Statistics
  getStats: async () => {
    const response = await fetch(`${API_BASE_URL}/stats`);
    return response.json();
  },

  // Transactions
  getTransactions: async (limit = 100) => {
    const response = await fetch(`${API_BASE_URL}/transactions?limit=${limit}`);
    return response.json();
  },

  // Alerts
  getAlerts: async (unresolved = true) => {
    const response = await fetch(`${API_BASE_URL}/alerts?unresolved=${unresolved}`);
    return response.json();
  },

  // Users
  getUsers: async () => {
    const response = await fetch(`${API_BASE_URL}/users`);
    return response.json();
  },

  // Reports
  getReports: async () => {
    const response = await fetch(`${API_BASE_URL}/reports`);
    return response.json();
  }
};