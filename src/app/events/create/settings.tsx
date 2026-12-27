import { showDialog } from '@/shared/lib/dialog';
import { EventPublishedModal } from '@/components/ui/EventPublishedModal';
import { AppIcon } from '@/components/ui/icon';
import { SelectionCard } from '@/components/ui/SelectionCard';
import { WellcomeButton } from '@/components/ui/wellcome';
import { DISH_CATEGORIES } from '@/entities/event/model/options';
import { findVenue } from '@/entities/event/model/venue';
import { EventCreationFieldErrors, firstInvalidStep, validateCompleteEvent, validateEventStep } from '@/features/create-event/model/eventCreationValidation';
import { EVENT_CREATION_RETURN_ROUTE } from '@/features/create-event/model/payoutReturn';
import { describeDuration } from '@/features/create-event/model/schedule';
import { useWizardStep, WIZARD_ROUTES } from '@/features/create-event/model/useWizardStep';
import { GuestQuestions } from '@/features/create-event/ui/GuestQuestions';
import { PayoutSetupCard } from '@/features/create-event/ui/PayoutSetupCard';
import { StepSection } from '@/features/create-event/ui/StepSection';
import { WizardStep } from '@/features/create-event/ui/WizardStep';
import { shareEvent } from '@/features/events/shareEvent';
import { EventDraftApiError } from '@/services/api/EventDraftService';
import { parseEventPrice } from '@/shared/config/payments';
import { Palette, Spacing } from '@/shared/constants/theme';
import { friendlyErrorMessage } from '@/shared/lib/errorMessages';
import { goHome } from '@/shared/lib/navigation';
import { notify } from '@/shared/lib/notify';
import { formatPrice } from '@/utils/formatters';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

type PublishedEvent = { id: string; title: string; date: Date | null; city: string };

export default function EventCreateReview() {
    const router = useRouter();
    const wizard = useWizardStep(4);
    const { creation } = wizard;
    const { details, location, dishes, eventType, cuisineTypes, isServedInSequence } = creation.data;
    const [submitting, setSubmitting] = useState(false);
    const [question, setQuestion] = useState('');
    const [publishedEvent, setPublishedEvent] = useState<PublishedEvent | null>(null);

    const price = parseEventPrice(details.pricePerGuest);
    const isPaid = price > 0;
    const missing = [0, 1, 2, 3].map((step) => Object.keys(validateEventStep(creation.data, step)).length);

    /** Opens the step on top of the review, so saving comes straight back here. */
    const editStep = (step: number, check = missing[step] > 0) => router.push({
        pathname: WIZARD_ROUTES[step],
        params: { from: 'review', ...(check ? { check: '1' } : {}) },
    });

    const goToFirstError = (errors: EventCreationFieldErrors) => {
        const step = firstInvalidStep(errors);
        if (step < 4) editStep(step, true);
    };

    const openPayoutSetup = (path: '/profile/pix-key' | '/kyc') => {
        router.push({ pathname: path, params: { returnTo: EVENT_CREATION_RETURN_ROUTE, draftId: creation.draftId ?? '' } });
    };

    const handlePublish = async () => {
        if (submitting) return;
        if (question.trim()) {
            notify.info('Você tem uma pergunta não adicionada', 'Toque em Adicionar para incluir ou apague o texto.');
            return;
        }
        const localErrors = validateCompleteEvent(creation.data);
        if (Object.keys(localErrors).length > 0) {
            goToFirstError(localErrors);
            return;
        }

        setSubmitting(true);
        try {
            const { date } = details;
            const { city } = location;
            const event = await creation.publishDraft();
            setPublishedEvent({ id: event.id, title: event.title, date, city });
        } catch (error) {
            const apiError = error as EventDraftApiError;
            if (apiError.code === 'HOST_PAYOUT_SETUP_REQUIRED') {
                const missingPix = !!apiError.fieldErrors?.pixKey;
                showDialog('Configure o recebimento', apiError.message, [
                    { text: 'Agora não', style: 'cancel' },
                    { text: missingPix ? 'Cadastrar Pix' : 'Verificar identidade', onPress: () => openPayoutSetup(missingPix ? '/profile/pix-key' : '/kyc') },
                ], 'wallet-outline');
            } else {
                if (apiError.code === 'INVALID_EVENT') goToFirstError(apiError.fieldErrors ?? {});
                notify.error('Não foi possível publicar', friendlyErrorMessage(apiError, 'Tente novamente em instantes.'));
            }
        } finally {
            setSubmitting(false);
        }
    };

    const viewPublishedEvent = () => {
        if (!publishedEvent) return;
        setPublishedEvent(null);
        router.replace(`/events/${publishedEvent.id}`);
    };

    const venue = findVenue(location.venueType);
    const cityLine = [location.city, location.state].filter(Boolean).join(' - ');

    return (
        <WizardStep
            wizard={wizard}
            title="Revisar e publicar"
            subtitle="Confira tudo antes de publicar. Toque em uma parte para mudar."
            footer={(
                <WellcomeButton
                    label={submitting ? 'Publicando...' : 'Publicar evento'}
                    loading={submitting}
                    onPress={() => void handlePublish()}
                />
            )}
        >
            {isPaid ? <PayoutSetupCard onOpen={openPayoutSetup} /> : null}

            <ReviewCard title="Sobre o evento" missing={missing[0]} onEdit={() => editStep(0)} image={details.coverImage}>
                <Text style={styles.eventTitle}>{details.title || 'Evento sem título'}</Text>
                {details.description ? <Text style={styles.description} numberOfLines={3}>{details.description}</Text> : null}
                <Text style={styles.meta}>{[eventType, ...cuisineTypes].filter(Boolean).join(' · ')}</Text>
            </ReviewCard>

            <ReviewCard title="Cardápio" missing={missing[1]} onEdit={() => editStep(1)}>
                {dishes.filter((dish) => dish.name.trim()).map((dish) => (
                    <ReviewLine
                        key={dish.id}
                        label={dish.name}
                        value={DISH_CATEGORIES.find((item) => item.value === dish.category)?.label ?? ''}
                        strongLabel
                    />
                ))}
                {isServedInSequence ? <Text style={styles.meta}>Servido em etapas</Text> : null}
            </ReviewCard>

            <ReviewCard title="Local" missing={missing[2]} onEdit={() => editStep(2)}>
                {venue ? <Text style={styles.value}>{venue.label}</Text> : null}
                {location.address ? <Text style={styles.text}>{location.address}</Text> : null}
                {cityLine ? <Text style={styles.meta}>{cityLine}</Text> : null}
            </ReviewCard>

            <ReviewCard title="Data, vagas e valor" missing={missing[3]} onEdit={() => editStep(3)}>
                {details.date ? <ReviewLine label="Quando" value={formatDateTime(details.date)} /> : null}
                {details.endTime ? <ReviewLine label="Termina" value={`${formatTime(details.endTime)} (${describeDuration(details.date, details.endTime).replace('Dura ', '')})`} /> : null}
                {details.date ? <ReviewLine label="Inscrições" value={details.registrationDeadline ? `Até ${formatDateTime(details.registrationDeadline)}` : 'Até o início'} /> : null}
                {details.maxGuests ? <ReviewLine label="Vagas" value={details.maxGuests} /> : null}
                {Number.isFinite(price) ? <ReviewLine label="Valor por pessoa" value={formatPrice(price)} /> : null}
            </ReviewCard>

            <View style={styles.gap} />
            <StepSection title="Quem pode participar?">
                <View style={styles.options}>
                    <SelectionCard
                        label="Qualquer pessoa"
                        description={isPaid ? 'A participação é confirmada assim que o pagamento cai.' : 'A participação é confirmada na hora.'}
                        icon="flash-outline"
                        selected={details.accessType === 'OPEN'}
                        onPress={() => creation.setAccessType('OPEN')}
                    />
                    <SelectionCard
                        label="Só quem eu aprovar"
                        description={isPaid
                            ? 'A pessoa paga para reservar a vaga e você decide. Se recusar, ela recebe tudo de volta.'
                            : 'A pessoa pede para participar e você decide.'}
                        icon="shield-checkmark-outline"
                        selected={details.accessType === 'OPEN_WITH_APPROVAL'}
                        onPress={() => creation.setAccessType('OPEN_WITH_APPROVAL')}
                    />
                </View>
            </StepSection>

            <StepSection title="Perguntas aos convidados" hint="As pessoas respondem ao se inscrever." optional>
                <GuestQuestions
                    questions={details.questions}
                    onAdd={creation.addQuestion}
                    onRemove={creation.removeQuestion}
                    draft={question}
                    onChangeDraft={setQuestion}
                />
            </StepSection>

            <EventPublishedModal
                visible={publishedEvent !== null}
                eventTitle={publishedEvent?.title}
                onClose={() => {
                    setPublishedEvent(null);
                    goHome('/(tabs)/host-events');
                }}
                onViewEvent={viewPublishedEvent}
                onShare={() => { if (publishedEvent) void shareEvent(publishedEvent); }}
            />
        </WizardStep>
    );
}

interface ReviewCardProps {
    title: string;
    missing: number;
    image?: string | null;
    onEdit: () => void;
    children: React.ReactNode;
}

function ReviewCard({ title, missing, image, onEdit, children }: ReviewCardProps) {
    return (
        <TouchableOpacity
            style={[styles.card, missing > 0 && styles.cardMissing]}
            onPress={onEdit}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={missing > 0 ? `Completar ${title}` : `Editar ${title}`}
        >
            {image ? <Image source={{ uri: image }} style={styles.image} contentFit="cover" /> : null}
            <View style={styles.cardBody}>
                <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle}>{title}</Text>
                    <View style={styles.edit}>
                        <AppIcon name="pencil" size={16} color={Palette.orangeDeep} />
                        <Text style={styles.editText}>{missing > 0 ? 'Completar' : 'Editar'}</Text>
                    </View>
                </View>
                {children}
                {missing > 0 ? (
                    <View style={styles.missing}>
                        <AppIcon name="alert-circle" size={16} color={Palette.danger} />
                        <Text style={styles.missingText}>{missing === 1 ? 'Falta 1 informação' : `Faltam ${missing} informações`}</Text>
                    </View>
                ) : null}
            </View>
        </TouchableOpacity>
    );
}

function ReviewLine({ label, value, strongLabel = false }: { label: string; value: string; strongLabel?: boolean }) {
    return (
        <View style={styles.line}>
            <Text style={strongLabel ? styles.lineStrong : styles.lineLabel}>{label}</Text>
            <Text style={strongLabel ? styles.lineLabel : styles.lineValue}>{value}</Text>
        </View>
    );
}

function formatTime(date: Date) {
    return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}
function formatDateTime(date: Date) {
    const day = date.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
    return `${day}, ${formatTime(date)}`;
}

const styles = StyleSheet.create({
    card: { overflow: 'hidden', marginBottom: Spacing.md, borderRadius: 22, borderWidth: 1, borderColor: Palette.lineSoft, backgroundColor: Palette.surface },
    cardMissing: { borderColor: Palette.danger },
    image: { width: '100%', aspectRatio: 16 / 9 },
    cardBody: { gap: 6, padding: Spacing.lg },
    cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
    cardTitle: { flexShrink: 1, fontSize: 13, fontWeight: '700', color: Palette.muted },
    edit: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    editText: { fontSize: 14, fontWeight: '800', color: Palette.orangeDeep },
    eventTitle: { fontSize: 20, lineHeight: 26, fontWeight: '800', color: Palette.ink },
    description: { fontSize: 14, lineHeight: 20, color: Palette.inkSoft },
    value: { fontSize: 15, fontWeight: '800', color: Palette.ink },
    text: { fontSize: 14, lineHeight: 20, color: Palette.ink },
    meta: { fontSize: 13, lineHeight: 18, color: Palette.muted },
    line: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md },
    lineLabel: { flexShrink: 0, fontSize: 14, lineHeight: 20, color: Palette.muted },
    lineStrong: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '700', color: Palette.ink },
    lineValue: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '700', textAlign: 'right', color: Palette.ink },
    missing: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    missingText: { fontSize: 14, fontWeight: '700', color: Palette.danger },
    gap: { height: Spacing.lg },
    options: { gap: Spacing.md },
});
