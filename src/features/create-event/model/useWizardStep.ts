import { showDialog } from '@/shared/lib/dialog';
import { useEventCreation } from '@/shared/context/EventCreationContext';
import { goHome } from '@/shared/lib/navigation';
import { notify } from '@/shared/lib/notify';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent } from 'react-native';
import { EventCreationFieldErrors, isPristineEvent, validateEventStep } from './eventCreationValidation';

export const WIZARD_ROUTES = [
    '/events/create',
    '/events/create/menu',
    '/events/create/location',
    '/events/create/details',
    '/events/create/settings',
] as const;

const REVIEW_STEP = 4;

type Scroller = { scrollToPosition: (x: number, y: number, animated?: boolean) => void };

/** Asks before leaving the wizard, unless there is nothing to lose. */
export function useLeaveWizard() {
    const { data, saveStatus, flushDraft, discardDraft } = useEventCreation();

    const discard = () => {
        discardDraft().then(
            () => goHome(),
            () => notify.error('Não foi possível excluir o rascunho', 'Verifique sua internet e tente novamente.'),
        );
    };

    return () => {
        if (isPristineEvent(data)) {
            // Leaves no empty draft behind.
            void discardDraft().catch(() => undefined);
            goHome();
            return;
        }

        const onlyLocal = saveStatus === 'offline' || saveStatus === 'error';
        showDialog(
            'Sair da criação?',
            onlyLocal
                ? 'Não conseguimos salvar na sua conta agora. O que você preencheu fica guardado neste aparelho.'
                : 'Seu rascunho fica guardado na aba Anfitrião.',
            [
                { text: 'Continuar editando', style: 'cancel' },
                {
                    text: 'Salvar e sair',
                    onPress: () => {
                        void flushDraft();
                        goHome('/(tabs)/host-events');
                    },
                },
                {
                    text: 'Excluir rascunho',
                    style: 'destructive',
                    onPress: () => showDialog('Excluir rascunho?', 'Tudo o que você preencheu será apagado.', [
                        { text: 'Voltar', style: 'cancel' },
                        { text: 'Excluir', style: 'destructive', onPress: discard },
                    ], 'trash-outline'),
                },
            ],
            'pencil-outline',
        );
    };
}

/** Navigation, validation and "scroll to what is missing" shared by the steps of the wizard. */
export function useWizardStep(step: number) {
    const router = useRouter();
    const navigation = useNavigation();
    const creation = useEventCreation();
    const { data, setCurrentStep, flushDraft } = creation;
    const params = useLocalSearchParams<{ from?: string; check?: string }>();
    const editingFromReview = params.from === 'review';
    const [showErrors, setShowErrors] = useState(params.check === '1');
    const scrollRef = useRef<Scroller | null>(null);
    const positions = useRef<Record<string, number>>({});
    const leave = useLeaveWizard();

    const errors = useMemo<EventCreationFieldErrors>(
        () => (showErrors ? validateEventStep(data, step) : {}),
        [data, showErrors, step],
    );

    useFocusEffect(useCallback(() => {
        setCurrentStep(editingFromReview ? REVIEW_STEP : step);
    }, [editingFromReview, setCurrentStep, step]));

    const scrollToFirst = useCallback((found: EventCreationFieldErrors) => {
        // Waits for the messages to be drawn, since they push the content down.
        return setTimeout(() => {
            const tops = Object.keys(found)
                .map((key) => positions.current[key] ?? positions.current[key.split('.').slice(0, 2).join('.')])
                .filter((top): top is number => top !== undefined);
            if (tops.length > 0) scrollRef.current?.scrollToPosition(0, Math.max(0, Math.min(...tops) - 16), true);
        }, 80);
    }, []);

    const cameToFix = useRef(params.check === '1');
    useEffect(() => {
        if (!cameToFix.current) return;
        cameToFix.current = false;
        const timer = scrollToFirst(errors);
        return () => clearTimeout(timer);
    }, [errors, scrollToFirst]);

    /** Marks a direct child of the scroll content as the place where these fields are. */
    const track = (...fields: string[]) => (event: LayoutChangeEvent) => {
        const { y } = event.nativeEvent.layout;
        fields.forEach((field) => { positions.current[field] = y; });
    };

    const goBack = () => {
        if (editingFromReview) router.back();
        else if (step === 0) leave();
        else if ((navigation.getState()?.index ?? 0) > 0) router.back();
        // A resumed draft opens in the middle, with no previous step in the history.
        else router.replace(WIZARD_ROUTES[step - 1]);
    };

    const goNext = () => {
        const found = validateEventStep(data, step);
        if (Object.keys(found).length > 0) {
            setShowErrors(true);
            scrollToFirst(found);
            return;
        }
        // Saving goes on in the background; the copy on the device is already up to date.
        void flushDraft();
        if (editingFromReview) router.back();
        else router.push(WIZARD_ROUTES[step + 1]);
    };

    return { creation, step, errors, editingFromReview, scrollRef, track, goBack, goNext, leave };
}

export type WizardStepController = ReturnType<typeof useWizardStep>;
