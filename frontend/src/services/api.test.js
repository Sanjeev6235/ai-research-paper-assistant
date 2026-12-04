import { describe, test, expect, beforeEach, vi } from 'vitest';
import api, { getToken, apiErrorMessage } from './api';

const store = (token) => localStorage.setItem('auth-storage', JSON.stringify({ state: { token } }));

describe('api client', () => {
  beforeEach(() => localStorage.clear());

  test('getToken reads persisted token and tolerates corrupt storage', () => {
    expect(getToken()).toBeNull();
    store('abc');
    expect(getToken()).toBe('abc');
    localStorage.setItem('auth-storage', '{not json');
    expect(getToken()).toBeNull();
  });

  test('attaches the bearer token on the very first request after a reload', async () => {
    store('tok123');
    let seen;
    const res = await api.get('/x', {
      adapter: async (config) => { seen = config.headers.Authorization; return { data: {}, status: 200, statusText: 'OK', headers: {}, config }; }
    });
    expect(res.status).toBe(200);
    expect(seen).toBe('Bearer tok123');
  });

  test('401 on a normal call clears the session and redirects; 401 on login does not', async () => {
    const assign = vi.fn();
    Object.defineProperty(window, 'location', { value: { pathname: '/dashboard', assign }, writable: true });
    const reject401 = (config) => Promise.reject({ config, response: { status: 401, data: {} }, isAxiosError: true });

    store('tok');
    await expect(api.get('/papers', { adapter: reject401 })).rejects.toBeTruthy();
    expect(localStorage.getItem('auth-storage')).toBeNull();
    expect(assign).toHaveBeenCalledWith('/auth');

    assign.mockClear();
    store('tok');
    await expect(api.post('/auth/login', {}, { adapter: reject401 })).rejects.toBeTruthy();
    expect(assign).not.toHaveBeenCalled();
    expect(localStorage.getItem('auth-storage')).not.toBeNull();
  });

  test('apiErrorMessage prefers server message, then network/timeouts', () => {
    expect(apiErrorMessage({ response: { data: { error: 'Nope' } } })).toBe('Nope');
    expect(apiErrorMessage({ message: 'Network Error' })).toMatch(/Cannot reach/);
    expect(apiErrorMessage({ code: 'ECONNABORTED' })).toMatch(/timed out/);
    expect(apiErrorMessage({}, 'fallback')).toBe('fallback');
  });
});
