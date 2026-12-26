import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ApproveRegistrationUseCase } from '../../../application/use-cases/ApproveRegistrationUseCase';
import { CancelEventRegistrationUseCase } from '../../../application/use-cases/CancelEventRegistrationUseCase';
import { JoinEventUseCase, RegistrationUnavailableError } from '../../../application/use-cases/JoinEventUseCase';
import { RejectRegistrationUseCase } from '../../../application/use-cases/RejectRegistrationUseCase';
import { EventRegistration } from '../../../domain/entities/EventRegistration';
import { EventRegistrationRepository } from '../../../domain/repositories/EventRegistrationRepository';
import { checkInWindowError } from '../../../domain/services/TicketCheckInPolicy';
import { UnauthorizedRequestError, getAuthenticatedUserId } from '../helpers/auth';

const createRegistrationSchema = z.object({
    eventId: z.string(),
    answers: z.array(z.object({
        questionId: z.string(),
        answer: z.string()
    })).optional()
});

const approveRejectSchema = z.object({
    registrationId: z.string(),
    reason: z.string().optional()
});

const validateTicketSchema = z.object({
    bookingId: z.string().uuid(),
    eventId: z.string().uuid().optional()
});

export class EventRegistrationController {
    constructor(
        private joinEventUseCase: JoinEventUseCase,
        private cancelEventRegistrationUseCase: CancelEventRegistrationUseCase,
        private approveRegistrationUseCase: ApproveRegistrationUseCase,
        private rejectRegistrationUseCase: RejectRegistrationUseCase,
        private eventRegistrationRepository: EventRegistrationRepository
    ) { }

    /** Hosts talk to guests in the app chat: contact data and device tokens stay on the server. */
    private toHostView(registration: EventRegistration) {
        if (!registration.user) return registration;
        const { phoneNumber: _phone, email: _email, expoPushToken: _token, ...user } = registration.user;
        return { ...registration, user };
    }

    async create(request: FastifyRequest, reply: FastifyReply) {
        try {
            const body = createRegistrationSchema.parse(request.body);
            const userId = await getAuthenticatedUserId(request);
            const registration = await this.joinEventUseCase.execute({ ...body, userId });
            return reply.code(201).send(registration);
        } catch (error: any) {
            if (error instanceof UnauthorizedRequestError) {
                return reply.code(401).send({ message: error.message });
            }
            if (error instanceof z.ZodError) {
                return reply.code(400).send({ message: 'Validation error', errors: error.issues });
            }
            if (error instanceof RegistrationUnavailableError) {
                return reply.code(403).send({ code: 'REGISTRATION_UNAVAILABLE', message: error.message });
            }
            if (error.message === 'Event not found') {
                return reply.code(404).send({ message: error.message });
            }
            if (error.message === 'Event is full' || error.message === 'User already registered for this event') {
                return reply.code(409).send({ message: error.message });
            }
            if (error.message === 'Registration deadline has passed' || error.message === 'Host cannot join their own event') {
                return reply.code(400).send({ message: error.message });
            }
            request.log.error({ err: error }, 'Failed to create event booking');
            return reply.code(500).send({
                code: 'INTERNAL_ERROR',
                message: 'Não foi possível realizar a inscrição. Tente novamente.',
            });
        }
    }

    async delete(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { eventId } = request.body as { eventId: string };
            if (!eventId) {
                return reply.code(400).send({ message: 'eventId is required' });
            }
            const userId = await getAuthenticatedUserId(request);
            await this.cancelEventRegistrationUseCase.execute(eventId, userId);
            return reply.code(204).send();
        } catch (error) {
            if (error instanceof UnauthorizedRequestError) {
                return reply.code(401).send({ message: error.message });
            }
            request.log.error({ err: error }, 'Booking request failed');
            return reply.code(500).send({ message: 'Internal server error' });
        }
    }

    async approve(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { registrationId } = approveRejectSchema.parse(request.body);
            const hostId = await getAuthenticatedUserId(request);
            const registration = await this.approveRegistrationUseCase.execute(registrationId, hostId);
            return reply.send(this.toHostView(registration));
        } catch (error) {
            if (error instanceof UnauthorizedRequestError) {
                return reply.code(401).send({ message: error.message });
            }
            if (error instanceof Error && ['Aguarde a confirmação do pagamento para aprovar a inscrição', 'A inscrição não está aguardando aprovação'].includes(error.message)) {
                return reply.code(409).send({ message: error.message });
            }
            if (error instanceof Error && error.message === 'Event is full') {
                return reply.code(409).send({ message: error.message });
            }
            if (error instanceof Error && (error.message === 'Registration not found' || error.message === 'Event not found')) {
                return reply.code(404).send({ message: error.message });
            }
            if (error instanceof Error && error.message.startsWith('Unauthorized:')) {
                return reply.code(403).send({ message: error.message });
            }
            request.log.error({ err: error }, 'Booking request failed');
            return reply.code(500).send({ message: 'Internal server error' });
        }
    }

    async reject(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { registrationId, reason } = approveRejectSchema.parse(request.body);
            const hostId = await getAuthenticatedUserId(request);
            if (!reason) {
                return reply.code(400).send({ message: 'Reason is required for rejection' });
            }
            const registration = await this.rejectRegistrationUseCase.execute(registrationId, hostId, reason);
            return reply.send(this.toHostView(registration));
        } catch (error) {
            if (error instanceof UnauthorizedRequestError) {
                return reply.code(401).send({ message: error.message });
            }
            request.log.error({ err: error }, 'Booking request failed');
            return reply.code(500).send({ message: 'Internal server error' });
        }
    }

    async validateTicket(request: FastifyRequest, reply: FastifyReply) {
        try {
            const { bookingId, eventId } = validateTicketSchema.parse(request.body);
            const hostId = await getAuthenticatedUserId(request);

            const registration = await this.eventRegistrationRepository.findById(bookingId);

            if (!registration) {
                return reply.code(404).send({ valid: false, message: 'Ingresso não encontrado' });
            }

            if (registration.event?.hostId !== hostId) {
                return reply.code(403).send({ valid: false, message: 'Você não é o anfitrião deste evento' });
            }

            if (eventId && registration.eventId !== eventId) {
                return reply.code(400).send({ valid: false, message: 'Este ingresso é de outro evento.' });
            }

            if (Number(registration.event?.price) > 0 && !['CONFIRMED', 'PARTIALLY_REFUNDED'].includes(registration.paymentStatus || '')) {
                return reply.code(400).send({ valid: false, message: 'Pagamento não confirmado ou estornado' });
            }
            if (registration.status !== 'APPROVED') {
                return reply.code(400).send({ valid: false, message: 'Esta inscrição não está aprovada.' });
            }

            const windowError = checkInWindowError(registration.event);
            if (windowError) return reply.code(400).send({ valid: false, message: windowError });

            if (registration.checkedInAt || !await this.eventRegistrationRepository.checkIn(bookingId, hostId)) {
                const usedAt = registration.checkedInAt
                    ?? (await this.eventRegistrationRepository.findById(bookingId))?.checkedInAt;
                const when = usedAt && new Date(usedAt).toLocaleString('pt-BR', {
                    timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
                });
                return reply.code(409).send({
                    valid: false,
                    message: `Ingresso já utilizado${when ? ` em ${when}` : ''}. Confira se é a mesma pessoa.`,
                });
            }

            return reply.send({
                valid: true,
                message: 'Entrada registrada.',
                booking: {
                    id: registration.id,
                    status: registration.status,
                    user: registration.user ? {
                        id: registration.user.id,
                        fullName: registration.user.fullName,
                        avatarUrl: registration.user.avatarUrl,
                    } : null,
                    event: registration.event ? {
                        id: registration.event.id,
                        title: registration.event.title,
                    } : null,
                }
            });
        } catch (error: any) {
            if (error instanceof UnauthorizedRequestError) {
                return reply.code(401).send({ valid: false, message: error.message });
            }
            if (error instanceof z.ZodError) {
                return reply.code(400).send({ valid: false, message: 'Dados invalidos' });
            }
            request.log.error({ err: error }, 'Ticket validation failed');
            return reply.code(500).send({ valid: false, message: 'Não foi possível conferir o ingresso. Tente de novo.' });
        }
    }
}
