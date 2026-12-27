import { adminRequest } from '../lib/admin-api';

export interface ModeratedPerson {
  id: string;
  fullName: string | null;
  suspendedAt: string | null;
}

/**
 * Suspending accounts and cancelling events, asked the same way on every screen.
 * Each function resolves to null when the administrator gives up, otherwise to the
 * action to run, which returns the message to show.
 */
export function useModeration() {
  const { ask } = useActionDialog();

  async function toggleSuspension({ id, fullName, suspendedAt }: ModeratedPerson) {
    const name = fullName || 'A pessoa';
    if (suspendedAt) {
      const answer = await ask({
        title: 'Reativar esta conta?',
        message: `${name} volta a usar o app.`,
        confirmLabel: 'Reativar conta',
      });
      if (answer === null) return null;
      return async () => {
        await adminRequest(`/admin/users/${id}/reactivate`, { method: 'POST', body: '{}' });
        return 'Conta reativada.';
      };
    }

    const reason = await ask({
      title: 'Suspender esta conta?',
      message: `${name} não poderá usar o app, e os eventos dela saem da busca. Os eventos já marcados continuam até serem cancelados.`,
      confirmLabel: 'Suspender conta',
      danger: true,
      reasonLabel: 'Motivo da suspensão',
    });
    if (reason === null) return null;
    return async () => {
      await adminRequest(`/admin/users/${id}/suspend`, { method: 'POST', body: JSON.stringify({ reason }) });
      return 'Conta suspensa.';
    };
  }

  async function cancelEvent(eventId: string, message = 'Os convidados recebem o dinheiro de volta e a multa de cancelamento do anfitrião também se aplica. Não dá para desfazer.') {
    const reason = await ask({
      title: 'Cancelar este evento?',
      message,
      confirmLabel: 'Cancelar evento',
      danger: true,
      reasonLabel: 'Motivo do cancelamento',
    });
    if (reason === null) return null;
    return async () => {
      const { outcome } = await adminRequest<{ outcome: string }>(`/admin/events/${eventId}/remove`, { method: 'POST', body: JSON.stringify({ reason }) });
      return outcome === 'DELETED' ? 'Evento apagado. Ele não tinha reservas.' : 'Evento cancelado.';
    };
  }

  return { toggleSuspension, cancelEvent };
}
