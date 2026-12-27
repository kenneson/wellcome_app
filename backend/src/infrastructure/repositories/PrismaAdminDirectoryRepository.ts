import { Prisma, Role } from '@prisma/client';
import {
    AdminDirectoryRepository,
    DirectoryEvent,
    DirectoryPage,
    DirectoryQuery,
    DirectoryUser,
    EventStatusFilter,
    UserStatusFilter,
} from '../../domain/repositories/AdminDirectoryRepository';
import { prisma } from '../database/prismaClient';

/** Same folding as `folded`, for the text the administrator typed. */
function fold(text: string): string {
    return text.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Lets "leo" find "Léo" without needing a database extension. */
const folded = (column: Prisma.Sql) =>
    Prisma.sql`regexp_replace(normalize(lower(coalesce(${column}, '')), NFD), '[\\u0300-\\u036f]', '', 'g')`;

const contains = (column: Prisma.Sql, term: string) => Prisma.sql`position(${term} in ${folded(column)}) > 0`;

export class PrismaAdminDirectoryRepository implements AdminDirectoryRepository {
    async listUsers({ search, status, limit, offset }: DirectoryQuery & { status: UserStatusFilter }): Promise<DirectoryPage<DirectoryUser>> {
        // Deleted accounts stay as anonymized rows, with nobody behind them to moderate.
        const conditions = [Prisma.sql`(p.email is not null or coalesce(p.username, '') not like 'deleted-%')`];
        if (status === 'SUSPENDED') conditions.push(Prisma.sql`p.suspended_at is not null`);
        const term = fold(search);
        if (term) {
            conditions.push(Prisma.sql`(${contains(Prisma.sql`p.full_name`, term)}
                or ${contains(Prisma.sql`p.email`, term)}
                or p.id::text = ${term})`);
        }

        const { ids, total } = await this.page(
            Prisma.sql`public.profiles p where ${Prisma.join(conditions, ' and ')}`,
            Prisma.sql`p.id`,
            Prisma.sql`p.created_at desc nulls last, p.id`,
            limit,
            offset
        );
        const users = await prisma.user.findMany({
            where: { id: { in: ids } },
            select: {
                id: true,
                fullName: true,
                email: true,
                city: true,
                avatarUrl: true,
                role: true,
                created_at: true,
                suspendedAt: true,
                suspensionReason: true,
                _count: { select: { events: true } },
            },
        });

        return {
            total,
            items: this.inOrder(ids, users).map(({ role, created_at, _count, ...user }) => ({
                ...user,
                isAdmin: role === Role.ADMIN,
                createdAt: created_at,
                eventCount: _count.events,
            })),
        };
    }

    async listEvents({ search, status, limit, offset }: DirectoryQuery & { status: EventStatusFilter }): Promise<DirectoryPage<DirectoryEvent>> {
        const conditions = [Prisma.sql`true`];
        if (status === 'CANCELLED') conditions.push(Prisma.sql`e.cancelled_at is not null`);
        if (status === 'UPCOMING') {
            conditions.push(Prisma.sql`e.cancelled_at is null and coalesce(e.end_time, e.event_date) > now()`);
        }
        const term = fold(search);
        if (term) {
            conditions.push(Prisma.sql`(${contains(Prisma.sql`e.title`, term)}
                or ${contains(Prisma.sql`h.full_name`, term)}
                or ${contains(Prisma.sql`e.city`, term)})`);
        }

        const { ids, total } = await this.page(
            Prisma.sql`public.events e join public.profiles h on h.id = e.host_id where ${Prisma.join(conditions, ' and ')}`,
            Prisma.sql`e.id`,
            status === 'UPCOMING' ? Prisma.sql`e.event_date, e.id` : Prisma.sql`e.event_date desc, e.id`,
            limit,
            offset
        );
        const events = await prisma.event.findMany({
            where: { id: { in: ids } },
            select: {
                id: true,
                title: true,
                coverImageUrl: true,
                eventDate: true,
                endTime: true,
                city: true,
                price: true,
                cancelledAt: true,
                cancellationReason: true,
                host: { select: { id: true, fullName: true, suspendedAt: true } },
                bookings: {
                    where: { status: { in: ['PENDING', 'APPROVED', 'WAITLIST'] } },
                    select: { status: true, payment: { select: { status: true } } },
                },
            },
        });

        return {
            total,
            items: this.inOrder(ids, events).map(({ bookings, price, ...event }) => ({
                ...event,
                price: Number(price ?? 0),
                confirmedGuests: bookings.filter((booking) => booking.status === 'APPROVED').length,
                refundablePayments: bookings.filter(({ payment }) =>
                    payment?.status === 'CONFIRMED' || payment?.status === 'PARTIALLY_REFUNDED').length,
            })),
        };
    }

    private async page(source: Prisma.Sql, id: Prisma.Sql, order: Prisma.Sql, limit: number, offset: number) {
        const [rows, [{ total }]] = await Promise.all([
            prisma.$queryRaw<{ id: string }[]>`select ${id} as id from ${source} order by ${order} limit ${limit} offset ${offset}`,
            prisma.$queryRaw<{ total: number }[]>`select count(*)::int as total from ${source}`,
        ]);
        return { ids: rows.map((row) => row.id), total };
    }

    private inOrder<T extends { id: string }>(ids: string[], rows: T[]): T[] {
        const byId = new Map(rows.map((row) => [row.id, row]));
        return ids.flatMap((id) => byId.get(id) ?? []);
    }
}
