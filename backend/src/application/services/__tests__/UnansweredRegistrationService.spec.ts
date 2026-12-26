import { UnansweredRegistrationService } from '../UnansweredRegistrationService';

describe('UnansweredRegistrationService', () => {
    const now = new Date('2027-01-10T12:00:00Z');
    const expired = { eventId: 'event-1', eventTitle: 'Jantar',
        guest: { id: 'guest-1', expoPushToken: 'g' }, host: { id: 'host-1', expoPushToken: null } };
    const registrations = { listOverduePaidPending: jest.fn(), expireUnanswered: jest.fn(), reconcileEventCapacity: jest.fn() };
    const notifications = { execute: jest.fn() };
    const build = (enabled: boolean) => new UnansweredRegistrationService(registrations, notifications as any, enabled);

    beforeEach(() => {
        jest.resetAllMocks();
        jest.spyOn(console, 'error').mockImplementation(() => {});
        registrations.listOverduePaidPending.mockResolvedValue(['b1']);
        registrations.expireUnanswered.mockResolvedValue(expired);
    });
    afterEach(() => jest.restoreAllMocks());

    it('closes the registration, frees the spot and tells both sides', async () => {
        await build(true).reconcile(now);
        expect(registrations.expireUnanswered).toHaveBeenCalledWith('b1', now);
        expect(registrations.reconcileEventCapacity).toHaveBeenCalledWith('event-1');
        expect(notifications.execute.mock.calls.map((call) => call[0])).toEqual(['guest-1', 'host-1']);
    });
    it('only reports while disabled, once per change', async () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        const service = build(false);
        await service.reconcile(now);
        await service.reconcile(now);
        expect(registrations.expireUnanswered).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledTimes(1);
    });
    it('stays silent when the host answered in the meantime', async () => {
        registrations.expireUnanswered.mockResolvedValue(null);
        await build(true).reconcile(now);
        expect(notifications.execute).not.toHaveBeenCalled();
    });
    it('continues with the next registration after a failure', async () => {
        registrations.listOverduePaidPending.mockResolvedValue(['b1', 'b2']);
        registrations.expireUnanswered.mockRejectedValueOnce(new Error('db'));
        await build(true).reconcile(now);
        expect(registrations.expireUnanswered).toHaveBeenCalledTimes(2);
    });
    it('still tells the host when the guest notification fails', async () => {
        notifications.execute.mockRejectedValueOnce(new Error('push'));
        await build(true).reconcile(now);
        expect(notifications.execute).toHaveBeenCalledTimes(2);
    });
});
