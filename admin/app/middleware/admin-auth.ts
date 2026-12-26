import { ensureAdminSession, hasSecondFactor } from '../lib/admin-api';

export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server || to.path === '/login') {
    return;
  }

  if (!await hasSecondFactor() || !await ensureAdminSession()) {
    return navigateTo('/login');
  }
});
