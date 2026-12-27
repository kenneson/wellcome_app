import { AppIcon } from '@/components/ui/icon';
import { CuisinePicker } from '@/components/ui/CuisinePicker';
import { SelectionSection } from '@/components/ui/SelectionSection';
import { SelectionPill } from '@/components/ui/SelectionPill';
import { WellcomeField } from '@/components/ui/wellcome';
import { EVENT_TYPES, VIBES } from '@/entities/event/model/options';
import { MIN_DESCRIPTION } from '@/features/create-event/model/eventCreationValidation';
import { useWizardStep } from '@/features/create-event/model/useWizardStep';
import { StepSection } from '@/features/create-event/ui/StepSection';
import { WizardStep } from '@/features/create-event/ui/WizardStep';
import { useEventDetailsViewModel } from '@/features/events/create/useEventDetailsViewModel';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function EventCreateEssentials() {
    const wizard = useWizardStep(0);
    const { creation, errors, track } = wizard;
    const { pickImage } = useEventDetailsViewModel();
    const { title, description, coverImage } = creation.data.details;
    const typed = description.trim().length;

    return (
        <WizardStep wizard={wizard} title="Sobre o evento" subtitle="É a primeira coisa que os convidados veem. Você pode mudar tudo depois.">
            <StepSection error={errors.coverImageUrl} onLayout={track('coverImageUrl')}>
                <TouchableOpacity
                    onPress={pickImage}
                    style={[styles.cover, !coverImage && styles.coverPending, errors.coverImageUrl ? styles.coverError : null]}
                    accessibilityRole="button"
                    accessibilityLabel={coverImage ? 'Trocar foto de capa' : 'Adicionar foto de capa'}
                >
                    {coverImage ? (
                        <>
                            <Image source={{ uri: coverImage }} style={styles.coverImage} contentFit="cover" />
                            <View style={styles.coverBadge}>
                                <AppIcon name="camera" size={16} color="#FFFFFF" />
                                <Text style={styles.coverBadgeText}>Trocar foto</Text>
                            </View>
                        </>
                    ) : (
                        <>
                            <View style={styles.coverIcon}>
                                <AppIcon name="camera-outline" size={26} color={Palette.orangeDeep} />
                            </View>
                            <Text style={styles.coverTitle}>Adicionar foto de capa</Text>
                            <Text style={styles.coverHint}>Uma foto deitada da comida ou da mesa funciona bem.</Text>
                        </>
                    )}
                </TouchableOpacity>
            </StepSection>

            <View onLayout={track('title')}>
                <WellcomeField label="Título do evento" error={errors.title} hint={title.length > 60 ? `${title.length}/80` : undefined}>
                    <TextInput
                        style={styles.input}
                        placeholder="Ex.: Jantar árabe no salão do prédio"
                        placeholderTextColor={Palette.placeholder}
                        accessibilityLabel="Título do evento"
                        value={title}
                        maxLength={80}
                        returnKeyType="done"
                        onChangeText={(value) => creation.updateDetails({ title: value })}
                    />
                </WellcomeField>
            </View>

            <View style={styles.description} onLayout={track('description')}>
                <WellcomeField
                    label="Descrição"
                    error={errors.description}
                    hint={typed < MIN_DESCRIPTION ? `mínimo de ${MIN_DESCRIPTION} caracteres` : `${description.length}/1500`}
                >
                    <TextInput
                        style={[styles.input, styles.textArea]}
                        placeholder="Conte o que vai ser servido, como será o encontro e o que está incluído."
                        placeholderTextColor={Palette.placeholder}
                        accessibilityLabel="Descrição"
                        value={description}
                        maxLength={1500}
                        onChangeText={(value) => creation.updateDetails({ description: value })}
                        multiline
                        textAlignVertical="top"
                    />
                </WellcomeField>
            </View>

            <StepSection error={errors.eventType} onLayout={track('eventType')}>
                <SelectionSection title="Tipo de evento" items={EVENT_TYPES} selectedItems={creation.data.eventType} onSelect={creation.setEventType} variant="grid" />
            </StepSection>

            <StepSection title="Culinária" error={errors.cuisineTypes} onLayout={track('cuisineTypes')}>
                <CuisinePicker selected={creation.data.cuisineTypes} onToggle={creation.toggleCuisineType} />
            </StepSection>

            <StepSection title="Clima do evento" hint="Ajuda as pessoas a encontrarem seu evento nos filtros." optional>
                <View style={styles.pills}>
                    {VIBES.map((item) => (
                        <SelectionPill
                            key={item}
                            label={item}
                            selected={creation.data.vibe.includes(item)}
                            disabled={creation.data.vibe.length >= 5 && !creation.data.vibe.includes(item)}
                            onPress={() => creation.toggleVibe(item)}
                        />
                    ))}
                </View>
            </StepSection>
        </WizardStep>
    );
}

const styles = StyleSheet.create({
    cover: {
        width: '100%',
        aspectRatio: 16 / 9,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: Palette.lineSoft,
        backgroundColor: Palette.surface,
    },
    coverPending: { borderStyle: 'dashed', borderColor: Palette.orangeDeep },
    coverError: { borderColor: Palette.danger },
    coverImage: { width: '100%', height: '100%' },
    coverBadge: {
        position: 'absolute',
        right: Spacing.md,
        bottom: Spacing.md,
        minHeight: 36,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: Spacing.md,
        borderRadius: BorderRadius.full,
        backgroundColor: Palette.scrim,
    },
    coverBadgeText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
    coverIcon: {
        width: 56,
        height: 56,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: Spacing.xs,
        borderRadius: 28,
        backgroundColor: Palette.orangeSoft,
    },
    coverTitle: { fontSize: 16, fontWeight: '800', color: Palette.ink },
    coverHint: { paddingHorizontal: Spacing.xxl, fontSize: 13, lineHeight: 18, textAlign: 'center', color: Palette.muted },
    input: { minHeight: 48, paddingHorizontal: Spacing.lg, paddingVertical: 14, fontSize: 16, color: Palette.ink },
    textArea: { minHeight: 125 },
    description: { marginBottom: Spacing.sm },
    pills: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
