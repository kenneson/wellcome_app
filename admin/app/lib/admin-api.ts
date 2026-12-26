import { useAdminSupabase } from './supabase';

function joinUrl(baseUrl: string, path: string) {
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

function getPublicConfig() {
  if (import.meta.client) {
    const clientConfig = (window as any).__NUXT__?.config?.public;
    if (clientConfig) {
      return clientConfig;
    }
  }

  return useRuntimeConfig().public;
}

export async function getAdminAccessToken() {
  const { data: { session } } = await useAdminSupabase().auth.getSession();
  return session?.access_token || null;
}

export async function hasSecondFactor() {
  const { data, error } = await useAdminSupabase().auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) throw error;
  return data.currentLevel === 'aal2';
}

async function requestAdminContext() {
  const token = await getAdminAccessToken();
  if (!token) {
    return null;
  }

  const config = getPublicConfig();
  return fetch(joinUrl(config.apiUrl, '/admin/me'), {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

/** Tells an administrator apart from an app user before the second factor is given. */
export async function isAdminAccount() {
  const response = await requestAdminContext();
  if (!response) return false;
  if (response.ok) return true;
  if (response.status === 401) return false;
  if (response.status === 403) {
    const body = await response.json().catch(() => null);
    return body?.message === 'Second factor is required';
  }

  throw new Error('Falha ao validar acesso admin');
}

export async function ensureAdminSession() {
  const response = await requestAdminContext();
  if (!response) {
    return null;
  }

  // With ADMIN_REQUIRE_MFA on, the API refuses until the second factor is given.
  if (response.status === 401 || response.status === 403) {
    return null;
  }

  if (!response.ok) {
    throw new Error('Falha ao validar acesso admin');
  }

  return response.json();
}

export async function adminFetch(path: string, init: RequestInit = {}) {
  const token = await getAdminAccessToken();
  if (!token) {
    throw new Error('Sessão expirada. Entre de novo.');
  }

  const config = getPublicConfig();
  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${token}`);

  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(joinUrl(config.apiUrl, path), {
    ...init,
    headers,
  });
}

/** Calls the API and returns its JSON, or throws with the server's message so the screen can show why. */
export async function adminRequest<T = any>(path: string, init: RequestInit = {}, fallback = 'Não foi possível concluir a ação.'): Promise<T> {
  let response: Response;
  try {
    response = await adminFetch(path, init);
  } catch (error) {
    // fetch reports a lost connection as a TypeError with a browser message in English.
    if (error instanceof TypeError) throw new Error('Sem conexão com o servidor. Tente de novo.');
    throw error;
  }

  if (response.ok) {
    return response.status === 204 ? (undefined as T) : response.json();
  }

  const payload = await response.json().catch(() => null);
  const message = payload?.message;
  throw new Error(message && message !== 'Internal server error' ? message : fallback);
}
