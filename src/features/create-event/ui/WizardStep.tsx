import { AppIcon } from '@/components/ui/icon';
import { KeyboardAwareScrollView } from '@/components/ui/KeyboardAwareScrollView';
import { WizardProgress } from '@/components/ui/WizardProgress';
import { BrandSheet, BrandStackHeader, HeaderIconButton, WellcomeButton } from '@/components/ui/wellcome';
import { EventCreationSaveStatus } from '@/entities/event/model/types';
import { describePending } from '@/features/create-event/model/eventCreationValidation';
import { WizardStepController } from '@/features/create-event/model/useWizardStep';
import { Palette, Spacing } from '@/shared/constants/theme';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface WizardStepProps {
    wizard: WizardStepController;
    title: string;
    subtitle?: string;
    children: React.ReactNode;
    /** Replaces the "Continuar" button. */
    footer?: React.ReactNode;
}

/** Frame shared by the steps of the event creation: header, progress, content and main button. */
export function WizardStep({ wizard, title, subtitle, children, footer }: WizardStepProps) {
    const { width } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const paddingHorizontal = width < 375 ? 16 : width >= 414 ? 24 : 20;
    const { creation, step, errors, editingFromReview, scrollRef } = wizard;
    const pending = describePending(errors);

    return (
        <View style={styles.screen}>
            <BrandStackHeader
                eyebrow={editingFromReview ? 'AJUSTAR EVENTO' : 'NOVO EVENTO'}
                title={title}
                backIcon={step === 0 && !editingFromReview ? 'close' : 'chevron-back'}
                onBack={wizard.goBack}
                actions={step > 0 && !editingFromReview ? (
                    <HeaderIconButton icon="close" onPress={wizard.leave} accessibilityLabel="Sair da criação" />
                ) : undefined}
            />
            <BrandSheet>
                <KeyboardAwareScrollView
                    ref={scrollRef as React.Ref<any>}
                    contentContainerStyle={{ ...styles.content, paddingHorizontal, paddingBottom: insets.bottom + Spacing.xxxl }}
                    style={styles.flex}
                >
                    <WizardProgress
                        currentStep={step}
                        status={<SaveStatus status={creation.saveStatus} onRetry={() => void creation.flushDraft()} />}
                    />
                    {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
                    {children}
                    {/* Last item of the content, so scrolling to the end always reaches it, even with the keyboard open. */}
                    <View style={styles.footer}>
                        {pending ? (
                            <View style={styles.pending} accessible accessibilityRole="alert" accessibilityLiveRegion="polite">
                                <AppIcon name="alert-circle" size={16} color={Palette.danger} />
                                <Text style={styles.pendingText}>{pending}</Text>
                            </View>
                        ) : null}
                        {footer ?? (
                            <WellcomeButton
                                label={editingFromReview ? 'Salvar e voltar à revisão' : 'Continuar'}
                                onPress={wizard.goNext}
                            />
                        )}
                    </View>
                </KeyboardAwareScrollView>
            </BrandSheet>
        </View>
    );
}

function SaveStatus({ status, onRetry }: { status: EventCreationSaveStatus; onRetry: () => void }) {
    if (status === 'idle') return null;

    if (status === 'offline' || status === 'error') {
        return (
            <TouchableOpacity
                style={styles.status}
                onPress={onRetry}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Rascunho salvo só neste aparelho. Tentar de novo"
            >
                <AppIcon name="cloud-offline-outline" size={15} color={Palette.danger} />
                <Text style={[styles.statusText, styles.statusError]}>Tentar salvar de novo</Text>
            </TouchableOpacity>
        );
    }

    const saving = status === 'saving';
    return (
        <View style={styles.status} accessible accessibilityLabel={saving ? 'Salvando rascunho' : 'Rascunho salvo'}>
            <AppIcon name={saving ? 'time-outline' : 'checkmark-circle-outline'} size={15} color={saving ? Palette.muted : Palette.green} />
            <Text style={[styles.statusText, !saving && styles.statusSaved]}>{saving ? 'Salvando...' : 'Rascunho salvo'}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: Palette.paper },
    flex: { flex: 1 },
    content: { paddingTop: Spacing.xl },
    footer: { marginTop: Spacing.sm },
    subtitle: { marginTop: Spacing.lg, marginBottom: Spacing.xl, fontSize: 15, lineHeight: 22, color: Palette.inkSoft },
    pending: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.sm },
    pendingText: { flex: 1, fontSize: 13, lineHeight: 18, fontWeight: '700', color: Palette.danger },
    status: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    statusText: { fontSize: 12, fontWeight: '700', color: Palette.muted },
    statusSaved: { color: Palette.green },
    statusError: { color: Palette.danger },
});
