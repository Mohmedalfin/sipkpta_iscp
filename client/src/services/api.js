import axios from 'axios';
import { clearSession, getSession, saveSession } from './session.js';

const api = axios.create({
  baseURL: import.meta.env?.VITE_API_URL || 'http://localhost:5000',
  timeout: 5000,
});

api.interceptors.request.use((config) => {
  const token = getSession()?.accessToken;
  if (token && !config.headers.Authorization) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let pendingRefresh;
let lastRefresh;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const session = getSession();
    const isAuthRequest = /\/api\/auth\/(?:login|refresh)$/.test(request?.url || '');
    if (error.response?.status !== 401 || !request || request._retried || isAuthRequest || !session) {
      return Promise.reject(error);
    }

    const sentToken = request.headers?.Authorization;
    const currentToken = `Bearer ${session.accessToken}`;
    const wasRefreshed = lastRefresh?.from === sentToken && lastRefresh?.to === currentToken;
    if (sentToken !== currentToken && !wasRefreshed) return Promise.reject(error);

    request._retried = true;
    if (wasRefreshed && sentToken !== currentToken) {
      request.headers.Authorization = currentToken;
      return api(request);
    }

    if (pendingRefresh && pendingRefresh.token !== currentToken) return Promise.reject(error);

    try {
      pendingRefresh ??= {
        token: currentToken,
        promise: axios.post(
          `${api.defaults.baseURL}/api/auth/refresh`,
          { refreshToken: session.refreshToken },
          { timeout: api.defaults.timeout },
        ).then(({ data }) => {
          if (getSession()?.accessToken !== session.accessToken) return null;
          const refreshed = saveSession(data.data);
          lastRefresh = { from: currentToken, to: `Bearer ${refreshed.accessToken}` };
          return refreshed;
        }).finally(() => { pendingRefresh = null; }),
      };
      const refreshed = await pendingRefresh.promise;
      if (!refreshed || getSession()?.accessToken !== refreshed.accessToken) return Promise.reject(error);
      request.headers.Authorization = `Bearer ${refreshed.accessToken}`;
      return api(request);
    } catch (refreshError) {
      if (refreshError.response?.status === 401 &&
          getSession()?.accessToken === session.accessToken) {
        clearSession();
        window.dispatchEvent(new Event('sipkita:session-expired'));
      }
      return Promise.reject(refreshError);
    }
  },
);

export default api;
