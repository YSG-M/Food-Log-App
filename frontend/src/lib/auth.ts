import { ApiError, request } from './api';

export const login = (password: string) => request<void>('POST', '/auth/login', { password });
export const logout = () => request<void>('POST', '/auth/logout');

/** True when the session cookie is valid. Other errors (offline, 500) are rethrown. */
export async function checkSession(): Promise<boolean> {
  try {
    await request<{ ok: true }>('GET', '/auth/me');
    return true;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return false;
    throw err;
  }
}
