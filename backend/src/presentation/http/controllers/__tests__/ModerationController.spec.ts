// Mock via factory para não carregar auth.ts -> supabaseClient (exige env).
jest.mock('../../helpers/auth', () => ({
    getAuthenticatedUserId: jest.fn(),
    requireAdminUser: jest.fn(),
    UnauthorizedRequestError: class extends Error {},
    ForbiddenRequestError: class extends Error {},
}));

import { ModerationController } from '../ModerationController';
import { ModerationRepository } from '../../../../domain/repositories/ModerationRepository';
import * as auth from '../../helpers/auth';

const mockedAuth = auth as jest.Mocked<typeof auth>;

function makeReply() {
    const reply: any = {};
    reply.status = jest.fn(() => reply);
    reply.send = jest.fn(() => reply);
    return reply;
}

describe('ModerationController', () => {
    let repo: jest.Mocked<ModerationRepository>;
    let controller: ModerationController;

    beforeEach(() => {
        repo = {
            createReport: jest.fn(),
            listReports: jest.fn(),
            resolveReport: jest.fn(),
            blockUser: jest.fn(),
            unblockUser: jest.fn(),
            listBlockedIds: jest.fn(),
            listIdsBlockedEitherWay: jest.fn(),
            isBlockedEitherWay: jest.fn(),
            canReport: jest.fn().mockResolvedValue(true),
            setSuspension: jest.fn(),
            deleteReview: jest.fn(),
            findEventHostId: jest.fn(),
        };
        controller = new ModerationController(repo);
        jest.clearAllMocks();
    });

    const USER_A = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
    const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    it('recusa auto-bloqueio com 400 e não grava', async () => {
        mockedAuth.getAuthenticatedUserId.mockResolvedValue(USER_A);
        const reply = makeReply();

        await controller.block({ body: { blockedId: USER_A } } as any, reply);

        expect(reply.status).toHaveBeenCalledWith(400);
        expect(repo.blockUser).not.toHaveBeenCalled();
    });

    it('bloqueia outro usuário com 204', async () => {
        mockedAuth.getAuthenticatedUserId.mockResolvedValue(USER_A);
        const reply = makeReply();

        await controller.block({ body: { blockedId: USER_B } } as any, reply);

        expect(repo.blockUser).toHaveBeenCalledWith(USER_A, USER_B);
        expect(reply.status).toHaveBeenCalledWith(204);
    });

    it('resolve inexistente/já-resolvido retorna 404', async () => {
        mockedAuth.requireAdminUser.mockResolvedValue({ userId: 'admin-1', role: 'ADMIN' as any });
        repo.resolveReport.mockResolvedValue(false);
        const reply = makeReply();

        await controller.resolveReport(
            { params: { id: 'x' }, body: { status: 'RESOLVED' } } as any,
            reply,
        );

        expect(reply.status).toHaveBeenCalledWith(404);
    });

    it('não registra denúncia de mensagem que a pessoa não pode ver', async () => {
        mockedAuth.getAuthenticatedUserId.mockResolvedValue(USER_A);
        repo.canReport.mockResolvedValue(false);
        const reply = makeReply();

        await controller.createReport({ body: { targetType: 'MESSAGE', targetId: USER_B, reason: 'HARASSMENT' } } as any, reply);

        expect(reply.status).toHaveBeenCalledWith(404);
        expect(repo.createReport).not.toHaveBeenCalled();
    });

    it('exige motivo para suspender uma conta', async () => {
        mockedAuth.requireAdminUser.mockResolvedValue({ userId: 'admin-1', role: 'ADMIN' as any });
        repo.setSuspension.mockResolvedValue(true);
        const reply = makeReply();

        await controller.suspendUser({ params: { id: USER_B }, body: { reason: '' } } as any, reply);
        expect(repo.setSuspension).not.toHaveBeenCalled();

        await controller.suspendUser({ params: { id: USER_B }, body: { reason: 'Golpe confirmado' } } as any, reply);
        expect(repo.setSuspension).toHaveBeenCalledWith(USER_B, 'Golpe confirmado');
    });

    it('quem não é administrador não suspende nem remove', async () => {
        mockedAuth.requireAdminUser.mockRejectedValue(new mockedAuth.ForbiddenRequestError());
        const reply = makeReply();

        await controller.suspendUser({ params: { id: USER_B }, body: { reason: 'Teste' } } as any, reply);
        await controller.removeReview({ params: { id: USER_B } } as any, reply);

        expect(reply.status).toHaveBeenCalledWith(403);
        expect(repo.setSuspension).not.toHaveBeenCalled();
        expect(repo.deleteReview).not.toHaveBeenCalled();
    });

    it('remove o evento pelo mesmo caminho do cancelamento, que devolve o dinheiro', async () => {
        mockedAuth.requireAdminUser.mockResolvedValue({ userId: 'admin-1', role: 'ADMIN' as any });
        repo.findEventHostId.mockResolvedValue(USER_A);
        const execute = jest.fn().mockResolvedValue({ outcome: 'CANCELLED', cancellationFee: 0 });

        await new ModerationController(repo, { execute })
            .removeEvent({ params: { id: 'e1' }, body: { reason: 'Evento falso' } } as any, makeReply());

        expect(execute).toHaveBeenCalledWith('e1', USER_A, 'Removido pela moderação: Evento falso');
    });

    it('explains why an event that already started cannot be cancelled', async () => {
        mockedAuth.requireAdminUser.mockResolvedValue({ userId: 'admin-1', role: 'ADMIN' as any });
        repo.findEventHostId.mockResolvedValue(USER_A);
        const execute = jest.fn().mockRejectedValue(new Error('Cannot cancel past events'));
        const reply = makeReply();

        await new ModerationController(repo, { execute })
            .removeEvent({ params: { id: 'e1' }, body: { reason: 'Evento falso' } } as any, reply);

        expect(reply.status).toHaveBeenCalledWith(409);
    });
});
