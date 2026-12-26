import { FastifyReply, FastifyRequest } from 'fastify';
import { DeleteUserAccountBlockedError, DeleteUserAccountUseCase } from '../../../application/use-cases/DeleteUserAccountUseCase';
import { GetUserProfileUseCase } from '../../../application/use-cases/GetUserProfileUseCase';
import { UpdateUserProfileUseCase } from '../../../application/use-cases/UpdateUserProfileUseCase';
import { getAuthenticatedUserContext, getAuthenticatedUserId, getOptionalAuthenticatedUserContext, UnauthorizedRequestError } from '../helpers/auth';
import { isEventOpenForRegistration } from '../../../domain/services/EventAvailability';
import { isTrustedImageUrl } from '../../../domain/services/ImageUrlPolicy';
import { InvalidPixKeyError } from '../../../domain/services/PixKeyValidation';

export class UserController {
    constructor(
        private getUserProfileUseCase: GetUserProfileUseCase,
        private updateUserProfileUseCase: UpdateUserProfileUseCase,
        private deleteUserAccountUseCase: DeleteUserAccountUseCase
    ) { }

    async getProfile(request: FastifyRequest, reply: FastifyReply) {
        const { id } = request.params as { id: string };
        try {
            const viewer = await getOptionalAuthenticatedUserContext(request);
            const canSeePrivateProfile = viewer?.userId === id || viewer?.role === 'ADMIN';
            const user = await this.getUserProfileUseCase.execute(id, canSeePrivateProfile);
            if (!user) {
                return reply.code(404).send({ message: 'User not found' });
            }

            return reply.send(canSeePrivateProfile ? user : this.toPublicProfile(user));
        } catch (error: any) {
            if (error instanceof UnauthorizedRequestError) {
                return reply.code(401).send({ message: error.message });
            }

            request.log.error(error, 'Failed to load user profile');
            return reply.code(500).send({ message: 'Internal server error' });
        }
    }

    async updateProfile(request: FastifyRequest, reply: FastifyReply) {
        const { id } = request.params as { id: string };
        const body = request.body as any;
        try {
            const authenticatedUserId = await getAuthenticatedUserId(request);

            if (authenticatedUserId !== id) {
                return reply.code(403).send({ message: 'You can only update your own profile' });
            }

            if (typeof body.avatar_url === 'string' && body.avatar_url && !isTrustedImageUrl(body.avatar_url)) {
                return reply.code(400).send({ message: 'Envie sua foto pelo aplicativo.' });
            }

            const updateData = {
                fullName: body.full_name,
                occupation: body.occupation,
                bio: body.bio,
                lookingFor: body.looking_for,
                city: body.city,
                neighborhood: body.neighborhood,
                languages: body.languages,
                dietaryRestrictions: body.dietary_restrictions,
                avatarUrl: body.avatar_url,
                phoneNumber: body.phone_number,
                expoPushToken: body.expo_push_token,
                username: body.username,
                website: body.website,
                birthDecade: body.birth_decade,
                pets: body.pets,
                pixKey: body.pix_key,
                pixKeyType: body.pix_key_type,
                // The server decides the moment; the app can only say yes.
                ...(body.confirm_adult_and_terms === true ? { adultConfirmedAt: new Date(), termsAcceptedAt: new Date() } : {}),
            };

            const user = await this.updateUserProfileUseCase.execute(id, updateData);
            return reply.send(user);
        } catch (error) {
            if (error instanceof UnauthorizedRequestError) {
                return reply.code(401).send({ message: error.message });
            }

            if (error instanceof InvalidPixKeyError || (error instanceof Error && error.message.includes('chave Pix'))) {
                return reply.code(400).send({ message: error.message });
            }

            // username is the only unique profile field a user can type.
            if ((error as { code?: string })?.code === 'P2002') {
                return reply.code(409).send({ message: 'Este nome de usuário já está em uso. Escolha outro.' });
            }

            request.log.error(error, 'Failed to update user profile');
            return reply.code(500).send({ message: 'Internal server error' });
        }
    }

    async deleteAccount(request: FastifyRequest, reply: FastifyReply) {
        try {
            // A suspended person can still leave and take their data with them.
            const { userId } = await getAuthenticatedUserContext(request, { allowSuspended: true });
            const { appleAuthorizationCode } = (request.body ?? {}) as { appleAuthorizationCode?: string };

            await this.deleteUserAccountUseCase.execute(userId, appleAuthorizationCode);

            return reply.code(204).send();
        } catch (error) {
            if (error instanceof UnauthorizedRequestError) {
                return reply.code(401).send({ message: error.message });
            }

            if (error instanceof DeleteUserAccountBlockedError) {
                return reply.code(409).send({ message: error.message, blockers: error.blockers });
            }

            if (error instanceof Error && error.message === 'User not found') {
                return reply.code(404).send({ message: error.message });
            }

            request.log.error(error, 'Failed to delete user account');
            return reply.code(500).send({ message: 'Internal server error' });
        }
    }

    private toPublicProfile(user: NonNullable<Awaited<ReturnType<GetUserProfileUseCase['execute']>>>) {
        return {
            id: user.id,
            fullName: user.fullName,
            username: user.username ?? null,
            avatarUrl: user.avatarUrl,
            occupation: user.occupation ?? null,
            bio: user.bio ?? null,
            lookingFor: user.lookingFor ?? null,
            city: user.city ?? null,
            neighborhood: user.neighborhood ?? null,
            languages: user.languages ?? [],
            isSuperhost: user.isSuperhost ?? false,
            events: (user.events ?? [])
                .filter((event: any) => isEventOpenForRegistration(event))
                .map((event: any) => ({
                    id: event.id,
                    title: event.title,
                    description: event.description,
                    eventDate: event.eventDate,
                    location: [event.city, event.state].filter(Boolean).join(' - ')
                        || 'Local exato informado após a confirmação',
                    coverImageUrl: event.coverImageUrl ?? null,
                })),
            bookings: (user.bookings ?? [])
                .filter((booking: any) => booking.status === 'APPROVED')
                .map((booking: any) => ({
                    id: booking.id,
                    status: booking.status,
                })),
            updatedAt: user.updatedAt,
        };
    }
}
