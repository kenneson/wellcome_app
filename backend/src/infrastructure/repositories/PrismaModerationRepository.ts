import { Report, ReportStatus, ReportTargetType, Role } from '@prisma/client';
import { CreateReportDTO, ModerationRepository, ReportWithContext } from '../../domain/repositories/ModerationRepository';
import { prisma } from '../database/prismaClient';

export class PrismaModerationRepository implements ModerationRepository {
    async canReport(reporterId: string, targetType: ReportTargetType, targetId: string): Promise<boolean> {
        const where = { id: targetId };
        const select = { id: true } as const;
        if (targetType === 'EVENT') return Boolean(await prisma.event.findUnique({ where, select }));
        if (targetType === 'USER') return Boolean(await prisma.user.findUnique({ where, select }));
        if (targetType === 'REVIEW') return Boolean(await prisma.eventReview.findUnique({ where, select }));
        // Messages are private: only who is in the conversation can report one, and not their own.
        return Boolean(await prisma.chatMessage.findFirst({
            where: {
                id: targetId,
                senderId: { not: reporterId },
                conversation: { OR: [{ hostId: reporterId }, { guestId: reporterId }] },
            },
            select,
        }));
    }

    async setSuspension(userId: string, reason: string | null): Promise<boolean> {
        const result = await prisma.user.updateMany({
            where: { id: userId, role: Role.USER },
            data: { suspendedAt: reason === null ? null : new Date(), suspensionReason: reason },
        });
        return result.count > 0;
    }

    async deleteReview(reviewId: string): Promise<boolean> {
        const result = await prisma.eventReview.deleteMany({ where: { id: reviewId } });
        return result.count > 0;
    }

    async findEventHostId(eventId: string): Promise<string | null> {
        const event = await prisma.event.findUnique({ where: { id: eventId }, select: { hostId: true } });
        return event?.hostId ?? null;
    }

    async createReport(data: CreateReportDTO): Promise<Report> {
        return prisma.report.create({
            data: {
                reporterId: data.reporterId,
                targetType: data.targetType,
                targetId: data.targetId,
                reason: data.reason,
                details: data.details ?? null,
            },
        });
    }

    async listReports(status?: ReportStatus): Promise<ReportWithContext[]> {
        const reports = await prisma.report.findMany({
            where: status ? { status } : undefined,
            orderBy: { createdAt: 'desc' },
            include: { reporter: { select: { fullName: true } } },
        });

        // Resolve o alvo por tipo (targetId é polimórfico, sem FK). Batch por tipo.
        const idsOf = (t: string) => reports.filter((r) => r.targetType === t).map((r) => r.targetId);
        const person = { select: { id: true, fullName: true, suspendedAt: true } };
        const [events, users, reviews, messages] = await Promise.all([
            prisma.event.findMany({
                where: { id: { in: idsOf('EVENT') } },
                select: { id: true, title: true, cancelledAt: true, host: person },
            }),
            prisma.user.findMany({
                where: { id: { in: idsOf('USER') } },
                ...person,
            }),
            prisma.eventReview.findMany({
                where: { id: { in: idsOf('REVIEW') } },
                select: { id: true, comment: true, user: person, event: { select: { title: true } } },
            }),
            prisma.chatMessage.findMany({
                where: { id: { in: idsOf('MESSAGE') } },
                select: { id: true, body: true, sender: person },
            }),
        ]);

        const eventMap = new Map(events.map((e) => [e.id, e]));
        const userMap = new Map(users.map((u) => [u.id, u]));
        const reviewMap = new Map(reviews.map((r) => [r.id, r]));

        const messageMap = new Map(messages.map((m) => [m.id, m]));

        return reports.map((r) => {
            let author: ReportWithContext['author'] = null;
            let targetLabel = '';
            let targetDetail = '';
            if (r.targetType === 'EVENT') {
                const e = eventMap.get(r.targetId);
                author = e?.host ?? null;
                targetLabel = e ? `${e.title}${e.cancelledAt ? ' (cancelado)' : ''}` : '(evento removido)';
                targetDetail = e?.host?.fullName ? `Anfitrião: ${e.host.fullName}` : '';
            } else if (r.targetType === 'USER') {
                author = userMap.get(r.targetId) ?? null;
                targetLabel = userMap.get(r.targetId)?.fullName ?? '(usuário removido)';
            } else if (r.targetType === 'REVIEW') {
                const rv = reviewMap.get(r.targetId);
                targetLabel = rv?.comment || '(avaliação sem texto)';
                author = rv?.user ?? null;
                if (!rv) targetLabel = '(avaliação removida)';
                targetDetail = author?.fullName ? `Autor: ${author.fullName}${rv?.event?.title ? ` · ${rv.event.title}` : ''}` : '';
            } else if (r.targetType === 'MESSAGE') {
                const message = messageMap.get(r.targetId);
                author = message?.sender ?? null;
                targetLabel = message?.body ?? '(mensagem removida)';
                targetDetail = author?.fullName ? `Autor: ${author.fullName}` : '';
            }
            const { reporter, ...rest } = r;
            return { ...rest, reporterName: reporter?.fullName ?? null, targetLabel, targetDetail, author };
        });
    }

    async resolveReport(id: string, reviewerId: string, status: ReportStatus): Promise<boolean> {
        const result = await prisma.report.updateMany({
            where: { id, status: ReportStatus.PENDING },
            data: { status, reviewedBy: reviewerId, reviewedAt: new Date() },
        });
        return result.count > 0;
    }

    async blockUser(blockerId: string, blockedId: string): Promise<void> {
        // Idempotente: bloquear duas vezes não é erro.
        await prisma.userBlock.upsert({
            where: { blockerId_blockedId: { blockerId, blockedId } },
            create: { blockerId, blockedId },
            update: {},
        });
    }

    async unblockUser(blockerId: string, blockedId: string): Promise<void> {
        await prisma.userBlock.deleteMany({ where: { blockerId, blockedId } });
    }

    async listBlockedIds(blockerId: string): Promise<string[]> {
        const blocks = await prisma.userBlock.findMany({
            where: { blockerId },
            select: { blockedId: true },
        });
        return blocks.map((b) => b.blockedId);
    }

    async listIdsBlockedEitherWay(userId: string): Promise<string[]> {
        const blocks = await prisma.userBlock.findMany({
            where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
            select: { blockerId: true, blockedId: true },
        });
        return [...new Set(blocks.map((b) => (b.blockerId === userId ? b.blockedId : b.blockerId)))];
    }

    async isBlockedEitherWay(userId: string, otherId: string): Promise<boolean> {
        const block = await prisma.userBlock.findFirst({
            where: { OR: [{ blockerId: userId, blockedId: otherId }, { blockerId: otherId, blockedId: userId }] },
            select: { id: true },
        });
        return block !== null;
    }
}
