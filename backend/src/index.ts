import fastifyCors from '@fastify/cors';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import { ChatService } from './application/services/ChatService';
import { RegistrationRefundService } from './application/services/RegistrationRefundService';
import { UnansweredRegistrationService } from './application/services/UnansweredRegistrationService';
import Fastify, { type FastifyRequest } from 'fastify';
import { AddPaymentCardUseCase } from './application/use-cases/AddPaymentCardUseCase';
import { ApproveRegistrationUseCase } from './application/use-cases/ApproveRegistrationUseCase';
import { ApproveWithdrawalUseCase } from './application/use-cases/ApproveWithdrawalUseCase';
import { LoginUseCase } from './application/use-cases/Auth/LoginUseCase';
import { RegisterUseCase } from './application/use-cases/Auth/RegisterUseCase';
import { CancelEventRegistrationUseCase } from './application/use-cases/CancelEventRegistrationUseCase';
import { CheckPaymentUseCase } from './application/use-cases/CheckPaymentUseCase';
import { CreateEventUseCase } from './application/use-cases/CreateEventUseCase';
import { CreatePaymentCheckoutUseCase } from './application/use-cases/CreatePaymentCheckoutUseCase';
import { CreateReviewUseCase } from './application/use-cases/CreateReviewUseCase';
import { CreatePixPaymentUseCase, PayWithSavedCardUseCase } from './application/use-cases/CreateTransparentPaymentUseCases';
import { DeleteEventUseCase } from './application/use-cases/DeleteEventUseCase';
import { DeleteReviewUseCase } from './application/use-cases/DeleteReviewUseCase';
import { DeleteUserAccountUseCase } from './application/use-cases/DeleteUserAccountUseCase';
import { GetBillingWalletUseCase } from './application/use-cases/GetBillingWalletUseCase';
import { GetUserProfileUseCase } from './application/use-cases/GetUserProfileUseCase';
import { GetPlatformEconomicsUseCase } from './application/use-cases/GetPlatformEconomicsUseCase';
import { HandleAsaasWebhookUseCase } from './application/use-cases/HandleAsaasWebhookUseCase';
import { JoinEventUseCase } from './application/use-cases/JoinEventUseCase';
import { ListEventsUseCase } from './application/use-cases/ListEventsUseCase';
import { ManageEventDraftsUseCase } from './application/use-cases/ManageEventDraftsUseCase';
import { DeletePaymentCardUseCase, SetDefaultPaymentCardUseCase } from './application/use-cases/ManagePaymentCardUseCases';
import { RejectRegistrationUseCase } from './application/use-cases/RejectRegistrationUseCase';
import { RequestWithdrawalUseCase } from './application/use-cases/RequestWithdrawalUseCase';
import { ReconcileWithdrawalUseCase } from './application/use-cases/ReconcileWithdrawalUseCase';
import { SaveBillingProfileUseCase } from './application/use-cases/SaveBillingProfileUseCase';
import { SendNotificationUseCase } from './application/use-cases/SendNotificationUseCase';
import { UpdateEventUseCase } from './application/use-cases/UpdateEventUseCase';
import { UpdateUserProfileUseCase } from './application/use-cases/UpdateUserProfileUseCase';
import './env';
import { AsaasPaymentService } from './infrastructure/external/AsaasPaymentService';
import { GeoapifyLocationService } from './infrastructure/external/GeoapifyLocationService';
import { SupabaseAccountDeletionService } from './infrastructure/external/SupabaseAccountDeletionService';
import { PrismaBillingRepository } from './infrastructure/repositories/PrismaBillingRepository';
import { PrismaChatRepository } from './infrastructure/repositories/PrismaChatRepository';
import { PrismaEventDraftRepository } from './infrastructure/repositories/PrismaEventDraftRepository';
import { PrismaEventQuestionRepository } from './infrastructure/repositories/PrismaEventQuestionRepository';
import { PrismaEventRegistrationRepository } from './infrastructure/repositories/PrismaEventRegistrationRepository';
import { PrismaEventRepository } from './infrastructure/repositories/PrismaEventRepository';
import { PrismaEventReviewRepository } from './infrastructure/repositories/PrismaEventReviewRepository';
import { PrismaModerationRepository } from './infrastructure/repositories/PrismaModerationRepository';
import { PrismaNotificationRepository } from './infrastructure/repositories/PrismaNotificationRepository';
import { PrismaPaymentRepository } from './infrastructure/repositories/PrismaPaymentRepository';
import { PrismaUserRepository } from './infrastructure/repositories/PrismaUserRepository';
import { PrismaWebhookEventRepository } from './infrastructure/repositories/PrismaWebhookEventRepository';
import { PrismaWithdrawalRequestRepository } from './infrastructure/repositories/PrismaWithdrawalRequestRepository';
import { PrismaAdminDirectoryRepository } from './infrastructure/repositories/PrismaAdminDirectoryRepository';
import { AdminController } from './presentation/http/controllers/AdminController';
import { AuthController } from './presentation/http/controllers/AuthController';
import { BillingController } from './presentation/http/controllers/BillingController';
import { EventController } from './presentation/http/controllers/EventController';
import { EventDraftController } from './presentation/http/controllers/EventDraftController';
import { EventRegistrationController } from './presentation/http/controllers/EventRegistrationController';
import { LocationController } from './presentation/http/controllers/LocationController';
import { ModerationController } from './presentation/http/controllers/ModerationController';
import { NotificationController } from './presentation/http/controllers/NotificationController';
import { ChatController } from './presentation/http/controllers/ChatController';
import { PaymentController } from './presentation/http/controllers/PaymentController';
import { ReviewController } from './presentation/http/controllers/ReviewController';
import { UserController } from './presentation/http/controllers/UserController';
import { WithdrawalController } from './presentation/http/controllers/WithdrawalController';
import { ForbiddenRequestError, getAuthenticatedUserContext, getAuthenticatedUserId } from './presentation/http/helpers/auth';
import { getMinimumWithdrawalAmount, getProcessingFeePayer } from './domain/services/PaymentEconomics';
import { eventListResponseSchema } from './presentation/http/schemas/EventResponseSchemas';
import { registerContentFilter } from './presentation/http/security/contentFilter';
import { AppleSignInService } from './infrastructure/external/AppleSignInService';
import { registerSecurityHeaders } from './presentation/http/security/securityHeaders';
import { registerRateLimit } from './presentation/http/security/rateLimit';
import { AuditTrail } from './application/services/AuditTrail';
import { KYC_RETENTION_INTERVAL_MS, KycPhotoRetentionJob } from './application/services/KycPhotoRetentionJob';
import { HOST_FUNDS_SETTLEMENT_INTERVAL_MS, HostFundsSettlementJob } from './application/services/HostFundsSettlementJob';
import { OpsAlerter, createWebhookAlertTransport } from './application/services/OpsAlerter';
import { PrismaAuditLogRepository } from './infrastructure/repositories/PrismaAuditLogRepository';
import { PrismaHostFundsLedgerRepository } from './infrastructure/repositories/PrismaHostFundsLedgerRepository';
import { registerAuditTrail } from './presentation/http/security/audit';


const fastify = Fastify({
    logger: {
        redact: [
            'req.headers.authorization',
            'req.headers.asaas-access-token',
            'req.params.token',
            'req.url',
            'req.body.number',
            'req.body.ccv',
            'req.body.creditCard.number',
            'req.body.creditCard.ccv',
        ],
    },
    // Easypanel's proxy reaches the container over the private Docker network. A direct client
    // comes from a public address, so its X-Forwarded-For is ignored by the rate limiter.
    trustProxy: ['loopback', 'uniquelocal'],
    // The largest payload is an event draft, far below this.
    bodyLimit: 256 * 1024,
    routerOptions: { ignoreTrailingSlash: true },
});

fastify.addContentTypeParser('application/json', { parseAs: 'string' }, function (req, body, done) {
    const rawBody = body === null || body === undefined ? '' : body.toString();
    if (rawBody === '') {
        done(null, {});
        return;
    }

    try {
        done(null, JSON.parse(rawBody));
    } catch (error) {
        done(error as Error, undefined);
    }
});

const corsAllowedOrigins = (process.env.CORS_ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

const start = async () => {
    try {
        await fastify.register(fastifyCors, {
            origin: (origin, callback) => {
                if (!origin || corsAllowedOrigins.includes(origin)) {
                    callback(null, true);
                    return;
                }
                callback(new Error('Origin not allowed by CORS'), false);
            },
            methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
            credentials: true
        });

        registerSecurityHeaders(fastify);
        registerContentFilter(fastify);
        registerRateLimit(fastify);

        const enableApiDocs = process.env.NODE_ENV !== 'production' || process.env.ENABLE_API_DOCS === 'true';

        if (enableApiDocs) {
            await fastify.register(fastifySwagger, {
                openapi: {
                    info: {
                        title: 'Wellcome API',
                        description: 'API documentation for Wellcome application',
                        version: '1.0.0'
                    },
                    tags: [
                        { name: 'Auth', description: 'Authentication endpoints' },
                        { name: 'Bookings', description: 'Event registration and approval endpoints' },
                        { name: 'Events', description: 'Event management endpoints' },
                        { name: 'Notifications', description: 'Push and in-app notification endpoints' },
                        { name: 'Revews', description: 'Event review endpoints' },
                        { name: 'Users', description: 'User profile endpoints' },
                        { name: 'Payments', description: 'Event payment endpoints' },
                        { name: 'Withdrawals', description: 'Host Withdrawal endpoints' },
                        { name: 'General', description: 'General and health endpoints' }
                    ],
                    components: {
                        schemas: {
                            ErrorResponse: {
                                type: 'object',
                                properties: {
                                    message: { type: 'string' }
                                }
                            }
                        }
                    }
                }
            });

            await fastify.register(fastifySwaggerUi, {
                routePrefix: '/docs',
                uiConfig: {
                    docExpansion: 'list',
                    deepLinking: false
                },
                staticCSP: true,
            });

            fastify.get('/docs-spec/json', {
                schema: {
                    hide: true
                }
            }, async (_req, reply) => {
                return reply.send(fastify.swagger());
            });

            fastify.get('/docs-spec/yaml', {
                schema: {
                    hide: true
                }
            }, async (_req, reply) => {
                reply.type('application/yaml');
                return reply.send(fastify.swagger({ yaml: true }));
            });
        }



        // Dependency Injection (Manual for now)
        const eventRepository = new PrismaEventRepository();
        const eventDraftRepository = new PrismaEventDraftRepository();
        const eventQuestionRepository = new PrismaEventQuestionRepository();
        const userRepository = new PrismaUserRepository();
        const accountDeletionGateway = new SupabaseAccountDeletionService();
        const { notificationService } = require('./application/services/NotificationService'); // Import service
        const notificationRepository = new PrismaNotificationRepository();
        const moderationRepository = new PrismaModerationRepository();
        const sendNotificationUseCase = new SendNotificationUseCase(notificationRepository, notificationService);
        const chatRepository = new PrismaChatRepository();
        const chatService = new ChatService(chatRepository, sendNotificationUseCase);
        const eventRegistrationRepository = new PrismaEventRegistrationRepository();
        const eventReviewRepository = new PrismaEventReviewRepository();
        const paymentRepository = new PrismaPaymentRepository();
        const billingRepository = new PrismaBillingRepository();
        const withdrawalRepository = new PrismaWithdrawalRequestRepository();
        const webhookEventRepository = new PrismaWebhookEventRepository();
        const asaasPaymentService = new AsaasPaymentService();
        const registrationRefundService = new RegistrationRefundService(paymentRepository, asaasPaymentService, eventRepository);
        const unansweredRegistrationService = new UnansweredRegistrationService(
            eventRegistrationRepository,
            sendNotificationUseCase,
            process.env.AUTO_REFUND_UNANSWERED_REGISTRATIONS === 'true',
        );
        let refundRun: Promise<void> | null = null;
        const reconcileRegistrationRefunds = () => {
            if (refundRun) return;
            refundRun = unansweredRegistrationService.reconcile()
                .catch((error) => fastify.log.error({ err: error }, 'Unanswered registration reconciliation failed'))
                .then(() => registrationRefundService.reconcile())
                .catch((error) => fastify.log.error({ err: error }, 'Registration refund reconciliation failed'))
                .finally(() => { refundRun = null; });
        };
        const refundTimer = setInterval(reconcileRegistrationRefunds, 60_000);
        refundTimer.unref();
        fastify.addHook('onClose', async () => { clearInterval(refundTimer); await refundRun; });
        reconcileRegistrationRefunds();

        registerAuditTrail(fastify, new AuditTrail(new PrismaAuditLogRepository(), fastify.log));

        const hostFundsSettlementJob = new HostFundsSettlementJob(
            paymentRepository,
            new PrismaHostFundsLedgerRepository(),
            new OpsAlerter(fastify.log, createWebhookAlertTransport()),
            fastify.log
        );
        let settlementRun: Promise<unknown> = Promise.resolve();
        const runHostFundsSettlement = () => {
            settlementRun = hostFundsSettlementJob.run()
                .catch((error) => fastify.log.error({ err: error, alert: true }, 'Host funds settlement failed'));
        };
        const settlementTimer = setInterval(runHostFundsSettlement, HOST_FUNDS_SETTLEMENT_INTERVAL_MS);
        settlementTimer.unref();
        fastify.addHook('onClose', async () => { clearInterval(settlementTimer); await settlementRun; });
        runHostFundsSettlement();
        const kycPhotoRetentionJob = new KycPhotoRetentionJob(accountDeletionGateway);
        const runKycPhotoRetention = () => {
            kycPhotoRetentionJob.run()
                .catch((error) => fastify.log.error({ err: error }, 'KYC photo retention failed'));
        };
        const kycRetentionTimer = setInterval(runKycPhotoRetention, KYC_RETENTION_INTERVAL_MS);
        kycRetentionTimer.unref();
        fastify.addHook('onClose', async () => { clearInterval(kycRetentionTimer); });
        runKycPhotoRetention();
        const geoapifyLocationService = new GeoapifyLocationService();

        // Use Cases
        const requestWithdrawalUseCase = new RequestWithdrawalUseCase(
            userRepository,
            withdrawalRepository,
            paymentRepository
        );
        const approveWithdrawalUseCase = new ApproveWithdrawalUseCase(
            withdrawalRepository,
            asaasPaymentService,
            userRepository
        );
        const reconcileWithdrawalUseCase = new ReconcileWithdrawalUseCase(
            withdrawalRepository,
            asaasPaymentService
        );
        const createEventUseCase = new CreateEventUseCase(eventRepository, eventQuestionRepository, userRepository);
        const manageEventDraftsUseCase = new ManageEventDraftsUseCase(
            eventDraftRepository,
            eventRepository,
            createEventUseCase,
        );
        const listEventsUseCase = new ListEventsUseCase(eventRepository);
        const updateEventUseCase = new UpdateEventUseCase(eventRepository, eventQuestionRepository, userRepository);
        const deleteEventUseCase = new DeleteEventUseCase(eventRepository, eventRegistrationRepository, chatService, {
            payments: paymentRepository,
            gateway: asaasPaymentService,
            refunds: registrationRefundService,
            notifications: sendNotificationUseCase,
        });
        
        const joinEventUseCase = new JoinEventUseCase(eventRegistrationRepository, eventRepository, sendNotificationUseCase, chatService, moderationRepository);
        const cancelEventRegistrationUseCase = new CancelEventRegistrationUseCase(
            eventRegistrationRepository,
            eventRepository,
            sendNotificationUseCase,
            paymentRepository,
            asaasPaymentService,
            chatService,
            registrationRefundService
        );
        const approveRegistrationUseCase = new ApproveRegistrationUseCase(
            eventRegistrationRepository,
            sendNotificationUseCase,
            paymentRepository,
            eventRepository,
            chatService
        );
        const rejectRegistrationUseCase = new RejectRegistrationUseCase(eventRegistrationRepository, sendNotificationUseCase, paymentRepository, asaasPaymentService, chatService, registrationRefundService);

        const createPaymentCheckoutUseCase = new CreatePaymentCheckoutUseCase(
            asaasPaymentService,
            eventRepository,
            eventRegistrationRepository,
            paymentRepository
        );
        const createPixPaymentUseCase = new CreatePixPaymentUseCase(
            asaasPaymentService,
            eventRepository,
            eventRegistrationRepository,
            paymentRepository,
            billingRepository,
            sendNotificationUseCase
        );
        const payWithSavedCardUseCase = new PayWithSavedCardUseCase(
            asaasPaymentService,
            eventRepository,
            eventRegistrationRepository,
            paymentRepository,
            billingRepository,
            sendNotificationUseCase
        );
        const checkPaymentUseCase = new CheckPaymentUseCase(
            paymentRepository,
            asaasPaymentService,
            eventRepository,
            sendNotificationUseCase,
            chatService
        );
        const handleAsaasWebhookUseCase = new HandleAsaasWebhookUseCase(
            asaasPaymentService,
            paymentRepository,
            eventRepository,
            withdrawalRepository,
            webhookEventRepository,
            sendNotificationUseCase,
            chatService
        );
        const getBillingWalletUseCase = new GetBillingWalletUseCase(billingRepository);
        const saveBillingProfileUseCase = new SaveBillingProfileUseCase(
            billingRepository,
            asaasPaymentService
        );
        const addPaymentCardUseCase = new AddPaymentCardUseCase(
            billingRepository,
            asaasPaymentService
        );
        const deletePaymentCardUseCase = new DeletePaymentCardUseCase(billingRepository);
        const setDefaultPaymentCardUseCase = new SetDefaultPaymentCardUseCase(billingRepository);

        const createReviewUseCase = new CreateReviewUseCase(eventReviewRepository, eventRepository, sendNotificationUseCase);
        const deleteReviewUseCase = new DeleteReviewUseCase(eventReviewRepository);

        const getUserProfileUseCase = new GetUserProfileUseCase(userRepository, paymentRepository);
        const updateUserProfileUseCase = new UpdateUserProfileUseCase(userRepository, sendNotificationUseCase);
        const deleteUserAccountUseCase = new DeleteUserAccountUseCase(userRepository, accountDeletionGateway, new AppleSignInService());

        const loginUseCase = new LoginUseCase();
        const registerUseCase = new RegisterUseCase();

        // Controllers
        const eventController = new EventController(createEventUseCase, listEventsUseCase, updateEventUseCase, deleteEventUseCase, moderationRepository);
        const eventDraftController = new EventDraftController(
            manageEventDraftsUseCase,
            eventController.serializeEvent.bind(eventController),
        );
        const reviewController = new ReviewController(createReviewUseCase, deleteReviewUseCase);
        const authController = new AuthController(loginUseCase, registerUseCase);
        const eventRegistrationController = new EventRegistrationController(
            joinEventUseCase,
            cancelEventRegistrationUseCase,
            approveRegistrationUseCase,
            rejectRegistrationUseCase,
            eventRegistrationRepository
        );
        const userController = new UserController(getUserProfileUseCase, updateUserProfileUseCase, deleteUserAccountUseCase);
        const notificationController = new NotificationController(notificationRepository);
        const chatController = new ChatController(chatService);
        const locationController = new LocationController(geoapifyLocationService);
        const moderationController = new ModerationController(moderationRepository, deleteEventUseCase);
        const paymentController = new PaymentController(
            createPaymentCheckoutUseCase,
            createPixPaymentUseCase,
            payWithSavedCardUseCase,
            checkPaymentUseCase,
            handleAsaasWebhookUseCase
        );
        const billingController = new BillingController(
            getBillingWalletUseCase,
            saveBillingProfileUseCase,
            addPaymentCardUseCase,
            deletePaymentCardUseCase,
            setDefaultPaymentCardUseCase
        );
        const withdrawalController = new WithdrawalController(
            requestWithdrawalUseCase,
            approveWithdrawalUseCase,
            reconcileWithdrawalUseCase,
            withdrawalRepository
        );
        const getPlatformEconomicsUseCase = new GetPlatformEconomicsUseCase(paymentRepository);
        const adminController = new AdminController(getPlatformEconomicsUseCase, hostFundsSettlementJob, sendNotificationUseCase, new PrismaAdminDirectoryRepository());

        // Auth Routes
        fastify.post('/auth/login', {
            schema: {
                summary: 'Authenticate with email and password',
                description: 'Login user',
                tags: ['Auth'],
                body: {
                    type: 'object',
                    required: ['email', 'password'],
                    properties: {
                        email: { type: 'string' },
                        password: { type: 'string' }
                    }
                },
                response: {
                    200: {
                        description: 'Login successful',
                        type: 'object',
                        properties: {
                            user: { type: 'object', additionalProperties: true },
                            session: { type: 'object', additionalProperties: true }
                        }
                    }
                }
            }
        }, (req, reply) => authController.login(req, reply));

        fastify.post('/auth/register', {
            schema: {
                summary: 'Register a new user account',
                description: 'Register user',
                tags: ['Auth'],
                body: {
                    type: 'object',
                    required: ['email', 'password', 'fullName', 'acceptedTerms'],
                    properties: {
                        email: { type: 'string' },
                        password: { type: 'string' },
                        fullName: { type: 'string' },
                        phoneNumber: { type: 'string' },
                        acceptedTerms: { type: 'boolean', const: true }
                    }
                },
                response: {
                    201: {
                        description: 'Registration successful',
                        type: 'object',
                        properties: {
                            user: { type: 'object', additionalProperties: true },
                            session: { type: 'object', additionalProperties: true }
                        }
                    }
                }
            }
        }, (req, reply) => authController.register(req, reply));

        // Routes
        fastify.get('/locations/suggest', {
            schema: { summary: 'Suggest Brazilian addresses', tags: ['General'] },
        }, (req, reply) => locationController.suggest(req, reply));

        fastify.get('/locations/retrieve/:id', {
            schema: { summary: 'Resolve a Brazilian address', tags: ['General'] },
        }, (req, reply) => locationController.retrieve(req, reply));

        fastify.get('/locations/reverse', {
            schema: { summary: 'Reverse geocode coordinates', tags: ['General'] },
        }, (req, reply) => locationController.reverse(req, reply));

        fastify.get('/event-drafts', {
            schema: { summary: 'List current user event drafts', tags: ['Events'] },
        }, (req, reply) => eventDraftController.list(req, reply));

        fastify.post('/event-drafts', {
            schema: { summary: 'Create event draft', tags: ['Events'] },
        }, (req, reply) => eventDraftController.create(req, reply));

        fastify.get('/event-drafts/:id', {
            schema: {
                summary: 'Get event draft',
                tags: ['Events'],
                params: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
            },
        }, (req, reply) => eventDraftController.get(req, reply));

        fastify.patch('/event-drafts/:id', {
            schema: {
                summary: 'Autosave event draft',
                tags: ['Events'],
                params: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
            },
        }, (req, reply) => eventDraftController.update(req, reply));

        fastify.delete('/event-drafts/:id', {
            schema: {
                summary: 'Delete event draft',
                tags: ['Events'],
                params: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
            },
        }, (req, reply) => eventDraftController.delete(req, reply));

        fastify.post('/event-drafts/:id/publish', {
            schema: {
                summary: 'Validate and publish event draft',
                tags: ['Events'],
                params: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
            },
        }, (req, reply) => eventDraftController.publish(req, reply));

        fastify.post('/events', {
            schema: {
                summary: 'Create event',
                description: 'Create a new event',
                tags: ['Events'],
                body: {
                    type: 'object',
                    required: [
                        'title', 'description', 'price', 'maxGuests', 'eventDate', 'endTime',
                        'location', 'city', 'state', 'latitude', 'longitude', 'coverImageUrl',
                        'eventType', 'cuisineTypes', 'dishes'
                    ],
                    properties: {
                        title: { type: 'string' },
                        description: { type: 'string' },
                        price: { type: 'number' },
                        maxGuests: { type: 'integer' },
                        eventDate: { type: 'string', format: 'date-time' },
                        endTime: { type: 'string', format: 'date-time' },
                        reservationDeadline: { type: 'string', format: 'date-time', nullable: true },
                        location: { type: 'string' },
                        city: { type: 'string' },
                        state: { type: 'string' },
                        latitude: { type: 'number' },
                        longitude: { type: 'number' },
                        venueType: { type: 'string', enum: ['CONDO', 'RENTED', 'OUTDOOR', 'HOME'] },
                        venuePermissionConfirmed: { type: 'boolean' },
                        coverImageUrl: { type: 'string', format: 'uri' },
                        eventType: { type: 'string' },
                        cuisineTypes: { type: 'array', minItems: 1, maxItems: 5, items: { type: 'string' } },
                        isServedInSequence: { type: 'boolean' },
                        accessType: { type: 'string', enum: ['OPEN', 'OPEN_WITH_APPROVAL'] },
                        dishes: {
                            type: 'array',
                            minItems: 1,
                            items: {
                                type: 'object',
                                required: ['name', 'category'],
                                properties: {
                                    name: { type: 'string' },
                                    description: { type: 'string' },
                                    category: { type: 'string', enum: ['ENTRADA', 'PRATO_PRINCIPAL', 'SOBREMESA', 'BEBIDA'] },
                                    order: { type: 'integer' }
                                }
                            }
                        },
                        questions: {
                            type: 'array',
                            items: {
                                type: 'object',
                                required: ['question', 'questionType'],
                                properties: {
                                    question: { type: 'string' },
                                    questionType: { type: 'string' },
                                    required: { type: 'boolean' },
                                    options: { type: 'array', items: { type: 'string' } }
                                }
                            }
                        }
                    }
                },
                response: {
                    201: {
                        description: 'Event created successfully',
                        type: 'object',
                        properties: {
                            id: { type: 'string' },
                            title: { type: 'string' },
                            description: { type: 'string' },
                            price: { type: 'number' },
                            maxGuests: { type: 'integer' },
                            eventDate: { type: 'string' },
                            location: { type: 'string' },
                            createdAt: { type: 'string' },
                            updatedAt: { type: 'string' }
                        }
                    }
                }
            }
        }, (req, reply) => eventController.create(req, reply));

        fastify.get('/events', {
            schema: {
                summary: 'List events',
                description: 'List events with optional filtering',
                tags: ['Events'],
                querystring: {
                    type: 'object',
                    properties: {
                        lat: { type: 'string', description: 'Latitude' },
                        lon: { type: 'string', description: 'Longitude' },
                        radius: { type: 'string', description: 'Radius in KM' },
                        city: { type: 'string', minLength: 1, maxLength: 120, description: 'Municipality name' },
                        cuisine: {
                            anyOf: [
                                { type: 'string' },
                                { type: 'array', items: { type: 'string' } }
                            ],
                            description: 'Cuisine types'
                        },
                        vibe: {
                            anyOf: [
                                { type: 'string' },
                                { type: 'array', items: { type: 'string' } }
                            ],
                            description: 'Event vibes'
                        },
                        priceMin: { type: 'string', description: 'Minimum price' },
                        priceMax: { type: 'string', description: 'Maximum price' },
                        eventType: { type: 'string', description: 'Event type' },
                        excludeHostId: { type: 'string', description: 'Host to exclude' }
                    }
                },
                response: {
                    200: eventListResponseSchema,
                }
            }
        }, (req, reply) => eventController.list(req, reply));

        fastify.post('/reviews', {
            schema: {
                summary: 'Create review',
                description: 'Create a review',
                tags: ['Reviews'],
                body: {
                    type: 'object',
                    required: ['eventId', 'rating'],
                    properties: {
                        eventId: { type: 'string' },
                        userId: { type: 'string' },
                        rating: { type: 'number', minimum: 1, maximum: 5 },
                        comment: { type: 'string' }
                    }
                },
                response: {
                    201: {
                        description: 'Review created',
                        type: 'object',
                        properties: {
                            id: { type: 'string' },
                            eventId: { type: 'string' },
                            userId: { type: 'string' },
                            rating: { type: 'number' },
                            comment: { type: 'string', nullable: true },
                            createdAt: { type: 'string' }
                        }
                    }
                }
            }
        }, (req, reply) => reviewController.create(req, reply));

        // --- Moderação: denúncia e bloqueio (Apple 1.2 / Google UGC) ---
        fastify.post('/reports', {
            schema: {
                summary: 'Report content',
                description: 'Denuncia um evento, usuário, avaliação ou mensagem',
                tags: ['Moderation'],
                body: {
                    type: 'object',
                    required: ['targetType', 'targetId', 'reason'],
                    properties: {
                        targetType: { type: 'string', enum: ['EVENT', 'USER', 'REVIEW', 'MESSAGE'] },
                        targetId: { type: 'string' },
                        reason: { type: 'string', enum: ['SPAM', 'HARASSMENT', 'INAPPROPRIATE_CONTENT', 'SCAM', 'VIOLENCE', 'OTHER'] },
                        details: { type: 'string' },
                    },
                },
            },
        }, (req, reply) => moderationController.createReport(req, reply));

        fastify.get('/blocks', {
            schema: { summary: 'List blocked users', tags: ['Moderation'] },
        }, (req, reply) => moderationController.listBlocks(req, reply));

        fastify.post('/blocks', {
            schema: {
                summary: 'Block a user',
                tags: ['Moderation'],
                body: {
                    type: 'object',
                    required: ['blockedId'],
                    properties: { blockedId: { type: 'string' } },
                },
            },
        }, (req, reply) => moderationController.block(req, reply));

        fastify.delete('/blocks/:blockedId', {
            schema: { summary: 'Unblock a user', tags: ['Moderation'] },
        }, (req, reply) => moderationController.unblock(req, reply));

        fastify.get('/admin/reports', {
            schema: { summary: 'List reports (admin)', tags: ['Moderation', 'Admin'] },
        }, (req, reply) => moderationController.listReports(req, reply));

        fastify.post('/admin/reports/:id/resolve', {
            schema: {
                summary: 'Resolve a report (admin)',
                tags: ['Moderation', 'Admin'],
                body: {
                    type: 'object',
                    required: ['status'],
                    properties: { status: { type: 'string', enum: ['RESOLVED', 'DISMISSED'] } },
                },
            },
        }, (req, reply) => moderationController.resolveReport(req, reply));

        const moderationReasonBody = {
            type: 'object',
            required: ['reason'],
            properties: { reason: { type: 'string' } },
        };

        const moderationReason = (req: FastifyRequest) => {
            const reason = (req.body as { reason?: unknown } | undefined)?.reason;
            return typeof reason === 'string' ? { reason: reason.slice(0, 500) } : undefined;
        };

        fastify.get('/admin/users', {
            config: { audit: { action: 'user.list' } },
            schema: { summary: 'List and search accounts (admin)', tags: ['Users', 'Admin'] },
        }, (req, reply) => adminController.listUsers(req, reply));

        fastify.get('/admin/events', {
            schema: { summary: 'List and search events (admin)', tags: ['Events', 'Admin'] },
        }, (req, reply) => adminController.listEvents(req, reply));

        fastify.post('/admin/users/:id/suspend', {
            config: {
                audit: {
                    action: 'user.suspend',
                    targetType: 'user',
                    target: (req) => (req.params as { id?: string }).id,
                    metadata: moderationReason,
                },
            },
            schema: { summary: 'Suspend an account (admin)', tags: ['Moderation', 'Admin'], body: moderationReasonBody },
        }, (req, reply) => moderationController.suspendUser(req, reply));

        fastify.post('/admin/users/:id/reactivate', {
            config: {
                audit: {
                    action: 'user.reactivate',
                    targetType: 'user',
                    target: (req) => (req.params as { id?: string }).id,
                },
            },
            schema: { summary: 'Reactivate a suspended account (admin)', tags: ['Moderation', 'Admin'] },
        }, (req, reply) => moderationController.reactivateUser(req, reply));

        fastify.post('/admin/events/:id/remove', {
            config: {
                audit: {
                    action: 'event.remove',
                    targetType: 'event',
                    target: (req) => (req.params as { id?: string }).id,
                    metadata: moderationReason,
                },
            },
            schema: { summary: 'Cancel an event and refund guests (admin)', tags: ['Moderation', 'Admin'], body: moderationReasonBody },
        }, (req, reply) => moderationController.removeEvent(req, reply));

        fastify.delete('/admin/reviews/:id', {
            schema: { summary: 'Remove a review (admin)', tags: ['Moderation', 'Admin'] },
        }, (req, reply) => moderationController.removeReview(req, reply));


        fastify.get('/', {
            schema: {
                summary: 'Health check',
                description: 'Health check endpoint',
                tags: ['General'],
                response: {
                    200: {
                        type: 'object',
                        properties: {
                            hello: { type: 'string' }
                        }
                    }
                }
            }
        }, async () => {
            return { hello: 'Wellcome API' };
        });

        fastify.post('/bookings', {
            schema: {
                summary: 'Create event booking',
                description: 'Join an event',
                tags: ['Bookings'],
                body: {
                    type: 'object',
                    required: ['eventId'],
                    properties: {
                        eventId: { type: 'string' },
                        userId: { type: 'string' },
                        answers: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    questionId: { type: 'string' },
                                    answer: { type: 'string' }
                                }
                            }
                        }
                    }
                },
                response: {
                    201: {
                        description: 'Booking created successfully',
                        type: 'object',
                        properties: {
                            id: { type: 'string' },
                            eventId: { type: 'string' },
                            userId: { type: 'string' },
                            status: { type: 'string' },
                            createdAt: { type: 'string' },
                            updatedAt: { type: 'string' }
                        }
                    },
                    409: {
                        description: 'Event full or user already booked',
                        type: 'object',
                        properties: {
                            message: { type: 'string' }
                        }
                    }
                }
            }
        }, (req, reply) => eventRegistrationController.create(req, reply));

        // Get registrations for an event (for host to manage)
        fastify.get('/bookings/event/:eventId', {
            schema: {
                summary: 'List event bookings',
                description: 'Get all registrations for an event',
                tags: ['Bookings'],
                params: {
                    type: 'object',
                    properties: {
                        eventId: { type: 'string' }
                    }
                },
                response: {
                    200: {
                        description: 'List of registrations',
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                id: { type: 'string' },
                                eventId: { type: 'string' },
                                userId: { type: 'string' },
                                status: { type: 'string' },
                                user: {
                                    type: 'object',
                                    properties: {
                                        id: { type: 'string' },
                                        fullName: { type: 'string', nullable: true },
                                        avatarUrl: { type: 'string', nullable: true },
                                        occupation: { type: 'string', nullable: true },
                                        bio: { type: 'string', nullable: true },
                                        lookingFor: { type: 'string', nullable: true },
                                        city: { type: 'string', nullable: true },
                                        neighborhood: { type: 'string', nullable: true },
                                        languages: { type: 'array', items: { type: 'string' } },
                                        dietaryRestrictions: { type: 'array', items: { type: 'string' } },
                                    }
                                },
                                createdAt: { type: 'string' },
                                answers: {
                                    type: 'array',
                                    items: {
                                        type: 'object',
                                        properties: {
                                            questionId: { type: 'string' },
                                            question: { type: 'string' },
                                            answer: { type: 'string' }
                                        }
                                    }
                                }
                            }
                        }
                    },
                    500: {
                        description: 'Internal server error',
                        type: 'object',
                        properties: {
                            message: { type: 'string' }
                        }
                    },
                    401: {
                        description: 'Authentication required',
                        type: 'object',
                        properties: { message: { type: 'string' } }
                    },
                    403: {
                        description: 'Host access required',
                        type: 'object',
                        properties: { message: { type: 'string' } }
                    },
                    404: {
                        description: 'Event not found',
                        type: 'object',
                        properties: { message: { type: 'string' } }
                    }
                }
            }
        }, async (req, reply) => {
            const { eventId } = req.params as { eventId: string };
            try {
                const user = await getAuthenticatedUserContext(req);
                const event = await eventRepository.findById(eventId);
                if (!event) {
                    return reply.code(404).send({ message: 'Event not found' });
                }
                if (event.hostId !== user.userId && user.role !== 'ADMIN') {
                    throw new ForbiddenRequestError('Only the event host can view registrations');
                }
                const registrations = await eventRegistrationRepository.findByEventIdWithUser(eventId);
                return reply.send(registrations.map((registration: any) => ({
                    ...registration,
                    user: registration.user ? {
                        id: registration.user.id,
                        fullName: registration.user.fullName,
                        avatarUrl: registration.user.avatarUrl,
                        occupation: registration.user.occupation,
                        bio: registration.user.bio,
                        lookingFor: registration.user.lookingFor,
                        city: registration.user.city,
                        neighborhood: registration.user.neighborhood,
                        languages: registration.user.languages,
                        dietaryRestrictions: registration.user.dietaryRestrictions,
                    } : undefined,
                })));
            } catch (error) {
                if (error instanceof ForbiddenRequestError) {
                    return reply.code(403).send({ message: error.message });
                }
                if (error instanceof Error && error.name === 'UnauthorizedRequestError') {
                    return reply.code(401).send({ message: 'Missing or invalid bearer token' });
                }
                console.error('Error fetching registrations:', error);
                return reply.code(500).send({ message: 'Internal server error' });
            }
        });

        // Approval endpoints
        fastify.post('/bookings/approve', {
            schema: {
                summary: 'Approve booking',
                description: 'Approve a registration',
                tags: ['Bookings'],
                body: {
                    type: 'object',
                    required: ['registrationId'],
                    properties: {
                        registrationId: { type: 'string' },
                        hostId: { type: 'string' }
                    }
                },
                response: {
                    200: { description: 'Registration approved' }
                }
            }
        }, (req, reply) => eventRegistrationController.approve(req, reply));

        fastify.post('/bookings/reject', {
            schema: {
                summary: 'Reject booking',
                description: 'Reject a registration',
                tags: ['Bookings'],
                body: {
                    type: 'object',
                    required: ['registrationId', 'reason'],
                    properties: {
                        registrationId: { type: 'string' },
                        hostId: { type: 'string' },
                        reason: { type: 'string' }
                    }
                },
                response: {
                    200: { description: 'Registration rejected' }
                }
            }
        }, (req, reply) => eventRegistrationController.reject(req, reply));

        fastify.post('/bookings/validate-ticket', {
            config: {
                audit: {
                    action: 'ticket.validate',
                    targetType: 'booking',
                    target: (req) => (req.body as { bookingId?: unknown } | undefined)?.bookingId,
                },
            },
            schema: {
                summary: 'Validate event ticket',
                description: 'Host scans QR code to validate participant ticket',
                tags: ['Bookings'],
                body: {
                    type: 'object',
                    required: ['bookingId'],
                    properties: {
                        bookingId: { type: 'string' },
                        eventId: { type: 'string' },
                        hostId: { type: 'string' }
                    }
                },
                response: {
                    200: {
                        description: 'Ticket validation result',
                        type: 'object',
                        properties: {
                            valid: { type: 'boolean' },
                            message: { type: 'string' },
                            booking: {
                                type: 'object',
                                properties: {
                                    id: { type: 'string' },
                                    status: { type: 'string' },
                                    user: {
                                        type: 'object',
                                        nullable: true,
                                        properties: {
                                            id: { type: 'string' },
                                            fullName: { type: 'string' },
                                            avatarUrl: { type: 'string', nullable: true }
                                        }
                                    },
                                    event: {
                                        type: 'object',
                                        nullable: true,
                                        properties: {
                                            id: { type: 'string' },
                                            title: { type: 'string' }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }, (req, reply) => eventRegistrationController.validateTicket(req, reply));

        interface NotificationTestBody {
            title: string;
            body: string;
            data?: Record<string, any>;
        }

        fastify.post<{ Body: NotificationTestBody }>('/notifications/test', {
            schema: {
                summary: 'Send test push notification',
                description: 'Send a test push notification',
                tags: ['Notifications'],
                body: {
                    type: 'object',
                    required: ['title', 'body'],
                    properties: {
                        token: { type: 'string' },
                        title: { type: 'string' },
                        body: { type: 'string' },
                        data: { type: 'object', additionalProperties: true }
                    }
                },
                response: {
                    200: {
                        description: 'Notification sent',
                        type: 'object',
                        properties: { success: { type: 'boolean' } }
                    }
                }
            }
        }, async (req, reply) => {
            try {
                const { title, body, data } = req.body;
                const userId = await getAuthenticatedUserId(req);
                const user = await userRepository.findById(userId);

                if (!user?.expoPushToken) {
                    return reply.code(404).send({ message: 'Push token not found for authenticated user' });
                }

                await notificationService.sendPushBlocking(user.expoPushToken, title, body, data);
                return { success: true };
            } catch (error: any) {
                const statusCode = error?.name === 'UnauthorizedRequestError' ? 401 : 500;
                return reply.code(statusCode).send({ message: error?.message || 'Failed to send test notification' });
            }
        });

        // Internal event chat. Every operation derives the user from the bearer token.
        fastify.post('/conversations', {
            schema: {
                summary: 'Open an event conversation',
                tags: ['Chat'],
                body: {
                    type: 'object',
                    required: ['eventId'],
                    properties: {
                        eventId: { type: 'string', format: 'uuid' },
                        guestId: { type: 'string', format: 'uuid' },
                    },
                },
            },
        }, (req, reply) => chatController.open(req, reply));

        fastify.get('/conversations', {
            schema: { summary: 'List my event conversations', tags: ['Chat'] },
        }, (req, reply) => chatController.list(req, reply));

        fastify.get('/conversations/:id', {
            schema: { summary: 'Get an event conversation', tags: ['Chat'] },
        }, (req, reply) => chatController.get(req, reply));

        fastify.get('/conversations/:id/messages', {
            schema: { summary: 'List conversation messages', tags: ['Chat'] },
        }, (req, reply) => chatController.messages(req, reply));

        fastify.post('/conversations/:id/messages', {
            schema: { summary: 'Send a conversation message', tags: ['Chat'] },
        }, (req, reply) => chatController.send(req, reply));

        fastify.put('/conversations/:id/read', {
            schema: { summary: 'Mark a conversation as read', tags: ['Chat'] },
        }, (req, reply) => chatController.markRead(req, reply));

        // Notification endpoints
        fastify.get('/notifications', {
            schema: {
                summary: 'List notifications',
                description: 'Get user notifications',
                tags: ['Notifications'],
                response: {
                    200: {
                        description: 'List of notifications',
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                id: { type: 'string' },
                                title: { type: 'string' },
                                body: { type: 'string' },
                                type: { type: 'string' },
                                read: { type: 'boolean' },
                                createdAt: { type: 'string' },
                                data: { type: 'object', additionalProperties: true }
                            }
                        }
                    }
                }
            }
        }, (req, reply) => notificationController.list(req as any, reply));

        fastify.put<{ Params: { id: string } }>('/notifications/:id/read', {
            schema: {
                summary: 'Mark notification as read',
                description: 'Mark notification as read',
                tags: ['Notifications'],
                params: {
                    type: 'object',
                    properties: {
                        id: { type: 'string' }
                    }
                },
                response: {
                    200: {
                        description: 'Notification marked as read',
                        type: 'object',
                        properties: { success: { type: 'boolean' } }
                    }
                }
            }
        }, (req, reply) => notificationController.markAsRead(req, reply));

        fastify.get('/users/:id', {
            schema: {
                summary: 'Get user profile',
                description: 'Get user profile',
                tags: ['Users'],
                params: {
                    type: 'object',
                    properties: {
                        id: { type: 'string' }
                    }
                },
                response: {
                    200: {
                        description: 'User profile found',
                        type: 'object',
                        properties: {
                            id: { type: 'string' },
                            email: { type: 'string' },
                            name: { type: 'string' },
                            fullName: { type: 'string', nullable: true },
                            username: { type: 'string', nullable: true },
                            bio: { type: 'string', nullable: true },
                            website: { type: 'string', nullable: true },
                            occupation: { type: 'string', nullable: true },
                            lookingFor: { type: 'string', nullable: true },
                            city: { type: 'string', nullable: true },
                            neighborhood: { type: 'string', nullable: true },
                            languages: { type: 'array', items: { type: 'string' } },
                            dietaryRestrictions: { type: 'array', items: { type: 'string' } },
                            avatarUrl: { type: 'string', nullable: true },
                            phoneNumber: { type: 'string', nullable: true },
                            expoPushToken: { type: 'string', nullable: true },
                            birthDecade: { type: 'string', nullable: true },
                            pets: { type: 'string', nullable: true },
                            kycStatus: { type: 'string', nullable: true },
                            walletBalance: { type: 'number' },
                            pendingWalletBalance: { type: 'number' },
                            pixKey: { type: 'string', nullable: true },
                            pixKeyType: { type: 'string', nullable: true },
                            events: { type: 'array', items: { type: 'object', additionalProperties: true } },
                            bookings: { type: 'array', items: { type: 'object', additionalProperties: true } }
                        }
                    },
                    404: {
                        description: 'User not found',
                        type: 'object',
                        properties: {
                            message: { type: 'string' }
                        }
                    }
                }
            }
        }, (req, reply) => userController.getProfile(req, reply));

        fastify.put('/users/:id', {
            schema: {
                summary: 'Update user profile',
                description: 'Update user profile',
                tags: ['Users'],
                params: {
                    type: 'object',
                    required: ['id'],
                    properties: { id: { type: 'string', format: 'uuid' } }
                },
                body: {
                    type: 'object',
                    properties: {
                        full_name: { type: 'string' },
                        occupation: { type: 'string' },
                        bio: { type: 'string', nullable: true },
                        looking_for: { type: 'string', nullable: true },
                        city: { type: 'string' },
                        neighborhood: { type: 'string' },
                        languages: { type: 'array', items: { type: 'string' } },
                        dietary_restrictions: { type: 'array', items: { type: 'string' } },
                        avatar_url: { type: 'string', nullable: true },
                        username: { type: 'string' },
                        website: { type: 'string', nullable: true },
                        phone_number: { type: 'string', nullable: true },
                        expo_push_token: { type: 'string', nullable: true },
                        birth_decade: { type: 'string', nullable: true },
                        pets: { type: 'string', nullable: true },
                        pix_key: { type: 'string', nullable: true },
                        pix_key_type: { type: 'string', nullable: true },
                        confirm_adult_and_terms: { type: 'boolean' }
                    }
                },
                response: {
                    200: {
                        description: 'User updated',
                        type: 'object',
                        properties: {
                            id: { type: 'string' },
                            fullName: { type: 'string', nullable: true },
                            username: { type: 'string', nullable: true },
                            avatarUrl: { type: 'string', nullable: true },
                            occupation: { type: 'string', nullable: true },
                            bio: { type: 'string', nullable: true },
                            lookingFor: { type: 'string', nullable: true },
                            city: { type: 'string', nullable: true },
                            neighborhood: { type: 'string', nullable: true },
                            languages: { type: 'array', items: { type: 'string' } },
                            dietaryRestrictions: { type: 'array', items: { type: 'string' } },
                            phoneNumber: { type: 'string', nullable: true },
                            expoPushToken: { type: 'string', nullable: true },
                            birthDecade: { type: 'string', nullable: true },
                            pets: { type: 'string', nullable: true },
                            pixKey: { type: 'string', nullable: true },
                            pixKeyType: { type: 'string', nullable: true }
                        }
                    }
                }
            }
        }, (req, reply) => userController.updateProfile(req, reply));

        fastify.delete('/users/me/account', {
            schema: {
                summary: 'Delete current user account',
                description: 'Deletes the authenticated account and anonymizes the public profile',
                tags: ['Users'],
                body: {
                    type: 'object',
                    nullable: true,
                    properties: { appleAuthorizationCode: { type: 'string', maxLength: 2000 } }
                },
                response: {
                    204: {
                        description: 'Account deleted successfully'
                    },
                    401: {
                        description: 'Missing or invalid session',
                        type: 'object',
                        properties: {
                            message: { type: 'string' }
                        }
                    },
                    409: {
                        description: 'Account cannot be deleted yet',
                        type: 'object',
                        properties: {
                            message: { type: 'string' },
                            blockers: {
                                type: 'array',
                                items: { type: 'string' }
                            }
                        }
                    }
                }
            }
        }, (req, reply) => userController.deleteAccount(req, reply));

        // Withdrawals
        fastify.post('/withdrawals', {
            config: {
                audit: {
                    action: 'withdrawal.request',
                    targetType: 'withdrawal',
                    metadata: (req) => {
                        const amount = (req.body as { amount?: unknown } | undefined)?.amount;
                        return typeof amount === 'number' ? { amount } : undefined;
                    },
                },
            },
            schema: {
                summary: 'Request withdrawal',
                description: 'Host request withdrawal of their available balance',
                tags: ['Withdrawals'],
                body: {
                    type: 'object',
                    required: ['amount'],
                    properties: {
                        amount: { type: 'number' }
                    }
                },
                response: {
                    201: {
                        description: 'Withdrawal requested',
                        type: 'object',
                        properties: {
                            id: { type: 'string' },
                            userId: { type: 'string' },
                            amount: { type: 'number' },
                            status: { type: 'string' }
                        }
                    }
                }
            }
        }, (req, reply) => withdrawalController.requestWithdrawal(req, reply));

        fastify.post('/admin/withdrawals/:id/approve', {
            config: {
                audit: { action: 'withdrawal.approve', targetType: 'withdrawal', target: (req) => (req.params as { id?: string }).id },
            },
            schema: {
                summary: 'Approve withdrawal (Admin)',
                description: 'Admin approves a pending withdrawal and sends the PIX',
                tags: ['Withdrawals'],
                params: {
                    type: 'object',
                    properties: { id: { type: 'string' } }
                },
                response: {
                    200: {
                        description: 'Withdrawal approved',
                        type: 'object',
                        properties: {
                            id: { type: 'string' },
                            status: { type: 'string' },
                            providerTransferId: { type: 'string', nullable: true },
                            providerEndToEndId: { type: 'string', nullable: true },
                            providerStatus: { type: 'string', nullable: true }
                        }
                    }
                }
            }
        }, (req, reply) => withdrawalController.approveWithdrawal(req, reply));

        fastify.post('/admin/withdrawals/:id/reconcile', {
            config: {
                audit: { action: 'withdrawal.reconcile', targetType: 'withdrawal', target: (req) => (req.params as { id?: string }).id },
            },
            schema: {
                summary: 'Reconcile withdrawal with Asaas (Admin)',
                description: 'Checks an uncertain or processing transfer without creating another Pix',
                tags: ['Withdrawals'],
                params: {
                    type: 'object',
                    required: ['id'],
                    properties: { id: { type: 'string', format: 'uuid' } }
                }
            }
        }, (req, reply) => withdrawalController.reconcileWithdrawal(req, reply));

        // Get all withdrawals for Admin UI
        fastify.get('/admin/withdrawals', {
            schema: {
                summary: 'List all withdrawals (Admin)',
                description: 'List all withdrawals requests',
                tags: ['Withdrawals'],
                response: {
                    200: {
                        description: 'List of withdrawals',
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                id: { type: 'string' },
                                userId: { type: 'string' },
                                userName: { type: 'string', nullable: true },
                                userAvatarUrl: { type: 'string', nullable: true },
                                amount: { type: 'number' },
                                status: { type: 'string' },
                                pixKey: { type: 'string' },
                                pixKeyType: { type: 'string', nullable: true },
                                providerTransferId: { type: 'string', nullable: true },
                                providerEndToEndId: { type: 'string', nullable: true },
                                providerStatus: { type: 'string', nullable: true },
                                failureReason: { type: 'string', nullable: true },
                                approvedByAdminId: { type: 'string', nullable: true },
                                createdAt: { type: 'string' }
                            }
                        }
                    }
                }
            }
        }, (req, reply) => withdrawalController.listAll(req, reply));

        fastify.get('/admin/overview', {
            schema: {
                summary: 'Get administrative operational summary',
                description: 'Returns queue counters for the administrative dashboard',
                tags: ['Users'],
            }
        }, (req, reply) => adminController.overview(req, reply));

        fastify.get('/admin/finance/payments', {
            schema: {
                summary: 'Get realized platform margin by payment (admin)',
                tags: ['Payments', 'Admin'],
                querystring: {
                    type: 'object',
                    properties: { limit: { type: 'integer', minimum: 1, maximum: 500 } },
                },
            },
        }, (req, reply) => adminController.paymentEconomics(req, reply));

        fastify.get('/admin/finance/reconciliation', {
            schema: {
                summary: 'Get the latest host funds settlement report (admin)',
                tags: ['Payments', 'Admin'],
            },
        }, (req, reply) => adminController.settlementReport(req, reply));

        fastify.post('/admin/finance/reconciliation/run', {
            config: {
                audit: { action: 'finance.reconciliation.run' },
            },
            schema: {
                summary: 'Release matured host funds and check balance invariants now (admin)',
                tags: ['Payments', 'Admin'],
            },
        }, (req, reply) => adminController.runSettlement(req, reply));

        fastify.get('/admin/me', {
            schema: {
                summary: 'Get authenticated admin context',
                description: 'Returns the authenticated admin user',
                tags: ['Users'],
            }
        }, (req, reply) => adminController.me(req, reply));

        fastify.get('/admin/kyc', {
            config: {
                audit: { action: 'kyc.list' },
            },
            schema: {
                summary: 'List KYC requests',
                description: 'List KYC requests for admin moderation',
                tags: ['Users'],
                querystring: {
                    type: 'object',
                    properties: {
                        status: { type: 'string', enum: ['ALL', 'PENDING', 'APPROVED', 'REJECTED'] }
                    }
                }
            }
        }, (req, reply) => adminController.listKycRequests(req, reply));

        fastify.post('/admin/kyc/:id/approve', {
            config: {
                audit: { action: 'kyc.approve', targetType: 'user', target: (req) => (req.params as { id?: string }).id },
            },
            schema: {
                summary: 'Approve KYC request',
                description: 'Approve a pending KYC request',
                tags: ['Users'],
                params: {
                    type: 'object',
                    properties: { id: { type: 'string' } }
                }
            }
        }, (req, reply) => adminController.approveKyc(req as any, reply));

        fastify.post('/admin/kyc/:id/reject', {
            config: {
                audit: {
                    action: 'kyc.reject',
                    targetType: 'user',
                    target: (req) => (req.params as { id?: string }).id,
                    metadata: (req) => {
                        const reason = (req.body as { reason?: unknown } | undefined)?.reason;
                        return typeof reason === 'string' ? { reason: reason.slice(0, 500) } : undefined;
                    },
                },
            },
            schema: {
                summary: 'Reject KYC request',
                description: 'Reject a pending KYC request',
                tags: ['Users'],
                params: {
                    type: 'object',
                    properties: { id: { type: 'string' } }
                },
                body: {
                    type: 'object',
                    required: ['reason'],
                    properties: {
                        reason: { type: 'string' }
                    }
                }
            }
        }, (req, reply) => adminController.rejectKyc(req as any, reply));

        fastify.delete('/bookings', {
            schema: {
                summary: 'Cancel booking',
                description: 'Cancel booking',
                tags: ['Bookings'],
                body: {
                    type: 'object',
                    required: ['eventId'],
                    properties: {
                        eventId: { type: 'string' },
                        userId: { type: 'string' }
                    }
                },
                response: {
                    204: { description: 'Booking cancelled' }
                }
            }
        }, (req, reply) => eventRegistrationController.delete(req, reply));

        fastify.get('/events/:id', {
            schema: {
                summary: 'Get event by id',
                description: 'Get event details',
                tags: ['Events'],
                params: {
                    type: 'object',
                    properties: { id: { type: 'string' } }
                },
                response: {
                    200: {
                        description: 'Event details',
                        type: 'object',
                        properties: {
                            id: { type: 'string' },
                            title: { type: 'string' },
                            description: { type: 'string', nullable: true },
                            price: { type: 'number' },
                            maxGuests: { type: 'integer' },
                            eventDate: { type: 'string' },
                            endTime: { type: 'string', nullable: true },
                            reservationDeadline: { type: 'string', nullable: true },
                            location: { type: 'string' },
                            latitude: { type: 'number', nullable: true },
                            longitude: { type: 'number', nullable: true },
                            city: { type: 'string', nullable: true },
                            state: { type: 'string', nullable: true },
                            locationNeedsReview: { type: 'boolean' },
                            venueType: { type: 'string', nullable: true },
                            venuePermissionConfirmed: { type: 'boolean' },
                            isServedInSequence: { type: 'boolean' },
                            participantCount: { type: 'integer' },
                            pendingRegistrationCount: { type: 'integer' },
                            confirmedRegistrationCount: { type: 'integer' },
                            coverImageUrl: { type: 'string', nullable: true },
                            imageGallery: { type: 'array', items: { type: 'string' } },
                            hostId: { type: 'string' },
                            eventType: { type: 'string', nullable: true },
                            cuisineTypes: { type: 'array', items: { type: 'string' } },
                            vibe: { type: 'array', items: { type: 'string' } },
                            facilities: { type: 'array', items: { type: 'string' } },
                            rules: { type: 'array', items: { type: 'string' } },
                            dietaryOptions: { type: 'array', items: { type: 'string' } },
                            accessType: { type: 'string' },
                            requiresApproval: { type: 'boolean' },
                            allowWaitlist: { type: 'boolean' },
                            autoApproveIfAttended: { type: 'boolean' },
                            autoApproveMinRating: { type: 'number', nullable: true },
                            host: {
                                type: 'object',
                                properties: {
                                    id: { type: 'string' },
                                    fullName: { type: 'string', nullable: true },
                                    username: { type: 'string', nullable: true },
                                    avatarUrl: { type: 'string', nullable: true },
                                    bio: { type: 'string', nullable: true },
                                    isSuperhost: { type: 'boolean' },
                                    occupation: { type: 'string', nullable: true },
                                    email: { type: 'string', nullable: true },
                                    city: { type: 'string', nullable: true },
                                    neighborhood: { type: 'string', nullable: true },
                                    languages: { type: 'array', items: { type: 'string' } },
                                    birthDecade: { type: 'string', nullable: true },
                                    pets: { type: 'string', nullable: true },
                                    phoneNumber: { type: 'string', nullable: true },
                                    expoPushToken: { type: 'string', nullable: true },
                                    updatedAt: { type: 'string', nullable: true }
                                }
                            },
                            dishes: {
                                type: 'array',
                                items: {
                                    type: 'object',
                                    properties: {
                                        id: { type: 'string' },
                                        name: { type: 'string' },
                                        description: { type: 'string', nullable: true },
                                        category: { type: 'string' },
                                        order: { type: 'integer' }
                                    }
                                }
                            },
                            bookings: { type: 'array', items: { type: 'object', additionalProperties: true } },
                            reviews: { type: 'array', items: { type: 'object', additionalProperties: true } },
                            questions: { type: 'array', items: { type: 'object', additionalProperties: true } }
                        }
                    }
                }
            }
        }, (req, reply) => eventController.getById(req, reply));

        // Update Event
        fastify.put('/events/:id', {
            schema: {
                summary: 'Update event',
                description: 'Update an event',
                tags: ['Events'],
                params: {
                    type: 'object',
                    properties: { id: { type: 'string' } }
                },
                body: {
                    type: 'object',
                    required: [],
                    properties: {
                        title: { type: 'string' },
                        description: { type: 'string', nullable: true },
                        price: { type: 'number' },
                        maxGuests: { type: 'integer' },
                        eventDate: { type: 'string', format: 'date-time' },
                        endTime: { type: 'string', format: 'date-time', nullable: true },
                        reservationDeadline: { type: 'string', format: 'date-time', nullable: true },
                        location: { type: 'string' },
                        city: { type: 'string', nullable: true },
                        state: { type: 'string', nullable: true },
                        latitude: { type: 'number', nullable: true },
                        longitude: { type: 'number', nullable: true },
                        venueType: { type: 'string', enum: ['CONDO', 'RENTED', 'OUTDOOR', 'HOME'] },
                        venuePermissionConfirmed: { type: 'boolean' },
                        coverImageUrl: { type: 'string', nullable: true },
                        eventType: { type: 'string', nullable: true },
                        cuisineTypes: { type: 'array', items: { type: 'string' } },
                        vibe: { type: 'array', items: { type: 'string' } },
                        facilities: { type: 'array', items: { type: 'string' } },
                        rules: { type: 'array', items: { type: 'string' } },
                        isServedInSequence: { type: 'boolean' },
                        accessType: { type: 'string' },
                        allowWaitlist: { type: 'boolean' },
                        autoApproveIfAttended: { type: 'boolean' },
                        autoApproveMinRating: { type: 'number', nullable: true },
                        questions: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    question: { type: 'string' },
                                    questionType: { type: 'string' },
                                    required: { type: 'boolean' },
                                    options: { type: 'array', items: { type: 'string' } }
                                }
                            }
                        }
                    }
                },
                response: {
                    200: {
                        description: 'Event updated successfully',
                        type: 'object',
                        properties: {
                            id: { type: 'string' },
                            title: { type: 'string' },
                            description: { type: 'string', nullable: true },
                            price: { type: 'number' },
                            maxGuests: { type: 'integer' },
                            eventDate: { type: 'string' },
                            location: { type: 'string' },
                            hostId: { type: 'string' }
                        }
                    },
                    403: {
                        description: 'Not authorized',
                        type: 'object',
                        properties: { message: { type: 'string' } }
                    },
                    404: {
                        description: 'Event not found',
                        type: 'object',
                        properties: { message: { type: 'string' } }
                    }
                }
            }
        }, (req, reply) => eventController.update(req, reply));

        // Delete Event
        fastify.delete('/events/:id', {
            schema: {
                summary: 'Delete event',
                description: 'Delete an event',
                tags: ['Events'],
                params: {
                    type: 'object',
                    properties: { id: { type: 'string' } }
                },
                response: {
                    204: { description: 'Event deleted successfully' },
                    403: {
                        description: 'Not authorized',
                        type: 'object',
                        properties: { message: { type: 'string' } }
                    },
                    404: {
                        description: 'Event not found',
                        type: 'object',
                        properties: { message: { type: 'string' } }
                    }
                }
            }
        }, (req, reply) => eventController.delete(req, reply));

        fastify.delete('/reviews/:id', {
            schema: {
                summary: 'Delete review',
                description: 'Delete a review authored by the requesting user',
                tags: ['Reviews'],
                params: {
                    type: 'object',
                    required: ['id'],
                    properties: {
                        id: { type: 'string' }
                    }
                },
                body: {
                    type: 'object',
                    required: [],
                    properties: {
                        userId: { type: 'string' }
                    }
                },
                response: {
                    204: { description: 'Review deleted successfully' },
                    403: {
                        description: 'Only review author can delete',
                        type: 'object',
                        properties: {
                            message: { type: 'string' }
                        }
                    },
                    404: {
                        description: 'Review not found',
                        type: 'object',
                        properties: {
                            message: { type: 'string' }
                        }
                    }
                }
            }
        }, (req, reply) => reviewController.delete(req, reply));

        fastify.get('/payments/config', {
            schema: {
                summary: 'Get public payment configuration',
                tags: ['Payments'],
                response: {
                    200: {
                        type: 'object',
                        required: ['platformFeePercentage', 'minimumWithdrawalAmount', 'processorFeePayer'],
                        properties: {
                            platformFeePercentage: { type: 'number' },
                            minimumWithdrawalAmount: { type: 'number' },
                            processorFeePayer: { type: 'string', enum: ['PLATFORM', 'HOST'] },
                        },
                    },
                },
            },
        }, async () => {
            const configuredFee = Number(process.env.APP_FEE_PERCENTAGE || '10');
            return {
                platformFeePercentage: Number.isFinite(configuredFee)
                    ? Math.min(100, Math.max(0, configuredFee))
                    : 10,
                minimumWithdrawalAmount: getMinimumWithdrawalAmount(),
                processorFeePayer: getProcessingFeePayer(),
            };
        });

        fastify.post('/payments/checkout', {
            schema: {
                summary: 'Create payment checkout',
                description: 'Create an Asaas checkout for Pix or credit card',
                tags: ['Payments'],
                body: {
                    type: 'object',
                    required: ['bookingId', 'eventId'],
                    properties: {
                        bookingId: { type: 'string' },
                        eventId: { type: 'string' },
                        userId: { type: 'string' }
                    }
                },
                response: {
                    201: {
                        description: 'Checkout created',
                        type: 'object',
                        properties: {
                            paymentId: { type: 'string' },
                            checkoutId: { type: 'string' },
                            checkoutUrl: { type: 'string' },
                            value: { type: 'string' },
                            status: { type: 'string' },
                            expiresInMinutes: { type: 'number' }
                        }
                    }
                }
            }
        }, (req, reply) => paymentController.createCheckout(req, reply));

        fastify.post('/payments/pix', {
            schema: {
                summary: 'Create an in-app Pix payment',
                tags: ['Payments'],
                body: {
                    type: 'object',
                    required: ['bookingId', 'eventId'],
                    properties: {
                        bookingId: { type: 'string' },
                        eventId: { type: 'string' },
                    },
                },
            },
        }, (req, reply) => paymentController.createPixPayment(req, reply));

        fastify.post('/payments/card', {
            schema: {
                summary: 'Pay in-app with a saved card',
                tags: ['Payments'],
                body: {
                    type: 'object',
                    required: ['bookingId', 'eventId', 'cardId'],
                    properties: {
                        bookingId: { type: 'string' },
                        eventId: { type: 'string' },
                        cardId: { type: 'string' },
                    },
                },
            },
        }, (req, reply) => paymentController.payWithCard(req, reply));

        fastify.get('/billing', {
            schema: { summary: 'Get private billing wallet', tags: ['Payments'] },
        }, (req, reply) => billingController.getWallet(req, reply));

        fastify.put('/billing/profile', {
            schema: {
                summary: 'Save private billing profile',
                tags: ['Payments'],
                body: {
                    type: 'object',
                    required: ['fullName', 'cpfCnpj', 'email', 'mobilePhone'],
                    properties: {
                        fullName: { type: 'string' },
                        cpfCnpj: { type: 'string' },
                        email: { type: 'string' },
                        mobilePhone: { type: 'string' },
                        postalCode: { type: 'string' },
                        addressNumber: { type: 'string' },
                        addressComplement: { type: 'string' },
                    },
                },
            },
        }, (req, reply) => billingController.saveProfile(req, reply));

        fastify.post('/billing/cards', {
            schema: {
                summary: 'Tokenize and save a card',
                tags: ['Payments'],
                body: {
                    type: 'object',
                    required: ['holderName', 'number', 'expiryMonth', 'expiryYear', 'ccv'],
                    properties: {
                        holderName: { type: 'string' },
                        number: { type: 'string' },
                        expiryMonth: { type: 'number' },
                        expiryYear: { type: 'number' },
                        ccv: { type: 'string' },
                        isDefault: { type: 'boolean' },
                    },
                },
            },
        }, (req, reply) => billingController.addCard(req, reply));

        fastify.delete('/billing/cards/:cardId', {
            schema: { summary: 'Remove a saved card', tags: ['Payments'] },
        }, (req, reply) => billingController.deleteCard(req, reply));

        fastify.put('/billing/cards/:cardId/default', {
            schema: { summary: 'Set the default card', tags: ['Payments'] },
        }, (req, reply) => billingController.setDefaultCard(req, reply));

        fastify.get('/payments/:bookingId', {
            schema: {
                summary: 'Check payment status',
                description: 'Check if an event payment has been confirmed',
                tags: ['Payments'],
                params: {
                    type: 'object',
                    properties: {
                        bookingId: { type: 'string' }
                    }
                },
                response: {
                    200: {
                        description: 'Payment status',
                        type: 'object',
                        properties: {
                            paymentId: { type: 'string' },
                            checkoutId: { type: 'string' },
                            checkoutUrl: { type: 'string', nullable: true },
                            status: { type: 'string' },
                            providerStatus: { type: 'string', nullable: true },
                            paymentMethod: { type: 'string', nullable: true },
                            pixExpirationDate: { type: 'string', nullable: true },
                            paid: { type: 'boolean' }
                        }
                    }
                }
            }
        }, (req, reply) => paymentController.checkPayment(req, reply));

        fastify.post('/webhooks/asaas', {
            schema: {
                summary: 'Receive Asaas events',
                description: 'Processes checkout, payment and transfer events from Asaas',
                tags: ['Payments'],
                hide: true,
            }
        }, (req, reply) => paymentController.handleWebhook(req, reply));

        fastify.get('/payments/checkout/return/:state', {
            schema: {
                summary: 'Return from hosted checkout',
                tags: ['Payments'],
                hide: true,
                params: {
                    type: 'object',
                    required: ['state'],
                    properties: {
                        state: { type: 'string', enum: ['success', 'cancel', 'expired'] }
                    }
                },
                querystring: {
                    type: 'object',
                    required: ['bookingId', 'eventId'],
                    properties: {
                        bookingId: { type: 'string' },
                        eventId: { type: 'string' }
                    }
                }
            }
        }, (req, reply) => paymentController.checkoutReturn(req, reply));

        const port = Number(process.env.PORT) || 3000;
        const address = await fastify.listen({ port, host: '0.0.0.0' });

        fastify.log.info(`Backend running at: ${address}`);

    } catch (err) {
        fastify.log.error(err);
        process.exit(1);
    }
};

start();
