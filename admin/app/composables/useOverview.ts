import { adminRequest } from '../lib/admin-api';

export interface AdminOverview {
  totalUsers: number;
  pendingKyc: number;
  pendingReports: number;
  pendingWithdrawals: number;
  processingWithdrawals: number;
}

/** Queue counters shared by the home screen and the menu badges. */
export function useOverview() {
  const overview = useState<AdminOverview | null>('admin-overview', () => null);
  const error = useState('admin-overview-error', () => '');

  async function refresh() {
    try {
      overview.value = await adminRequest<AdminOverview>('/admin/overview', {}, 'Não foi possível carregar o resumo.');
      error.value = '';
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Não foi possível carregar o resumo.';
    }
  }

  return { overview, error, refresh };
}
