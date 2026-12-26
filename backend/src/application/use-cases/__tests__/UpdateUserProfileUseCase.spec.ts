import { UpdateUserProfileUseCase } from '../UpdateUserProfileUseCase';

describe('UpdateUserProfileUseCase and the Pix key', () => {
    const users = { findById: jest.fn(), update: jest.fn(async (id: string, data: object) => ({ id, ...data })) };
    const notifications = { execute: jest.fn() };
    const useCase = new UpdateUserProfileUseCase(users as any, notifications);
    const change = (pixKey: string) => useCase.execute('host-1', { pixKey, pixKeyType: 'EMAIL' });

    beforeEach(() => {
        jest.clearAllMocks();
        notifications.execute.mockResolvedValue(undefined);
    });

    it('starts the hold and warns the host when the key is replaced', async () => {
        users.findById.mockResolvedValue({ pixKey: 'old@example.com', expoPushToken: 'token' });
        await change('New@example.com');
        expect(users.update).toHaveBeenCalledWith('host-1', expect.objectContaining({
            pixKey: 'new@example.com', pixKeyChangedAt: expect.any(Date),
        }));
        expect(notifications.execute).toHaveBeenCalledWith(
            'host-1', 'token', 'Sua chave Pix foi trocada', expect.any(String), 'ACCOUNT_SECURITY', {}
        );
    });

    it.each([['the first key', null], ['the same key', 'new@example.com']])('does not hold for %s', async (_name, current) => {
        users.findById.mockResolvedValue({ pixKey: current });
        await change('new@example.com');
        expect(users.update.mock.calls[0][1]).not.toHaveProperty('pixKeyChangedAt');
        expect(notifications.execute).not.toHaveBeenCalled();
    });

    it('keeps the change when the warning cannot be sent', async () => {
        jest.spyOn(console, 'error').mockImplementationOnce(() => undefined);
        users.findById.mockResolvedValue({ pixKey: 'old@example.com' });
        notifications.execute.mockRejectedValue(new Error('push down'));
        await expect(change('new@example.com')).resolves.toMatchObject({ pixKey: 'new@example.com' });
    });
});
