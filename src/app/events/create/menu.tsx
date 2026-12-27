import { Checkbox } from '@/components/ui/Checkbox';
import { DishInputCard } from '@/components/ui/DishInputCard';
import { AppIcon } from '@/components/ui/icon';
import { useWizardStep } from '@/features/create-event/model/useWizardStep';
import { StepSection } from '@/features/create-event/ui/StepSection';
import { WizardStep } from '@/features/create-event/ui/WizardStep';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import * as Crypto from 'expo-crypto';
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const MAX_DISHES = 20;

export default function EventCreateMenu() {
    const wizard = useWizardStep(1);
    const { creation, errors, track } = wizard;
    const { dishes } = creation.data;
    // Until the host touches the list, a single dish starts open and a longer menu starts closed.
    const [openDish, setOpenDish] = useState<string | null | undefined>(undefined);
    const opened = openDish === undefined ? (dishes.length === 1 ? dishes[0].id : null) : openDish;

    const addDish = () => {
        const id = Crypto.randomUUID();
        creation.addDish({ id, name: '', description: '', category: '' });
        setOpenDish(id);
    };

    return (
        <WizardStep wizard={wizard} title="Cardápio" subtitle="Coloque os pratos na ordem em que vão à mesa.">
            {dishes.map((dish, index) => {
                const dishErrors = { name: errors[`dishes.${index}.name`], category: errors[`dishes.${index}.category`] };
                return (
                    <View key={dish.id} onLayout={track(`dishes.${index}`)}>
                        <DishInputCard
                            index={index}
                            total={dishes.length}
                            dish={dish}
                            expanded={opened === dish.id || !!dishErrors.name || !!dishErrors.category}
                            errors={dishErrors}
                            onToggle={() => setOpenDish(opened === dish.id ? null : dish.id)}
                            onUpdate={(updates) => creation.updateDish(dish.id, { ...dish, ...updates })}
                            onRemove={() => creation.removeDish(dish.id)}
                            onDuplicate={() => creation.duplicateDish(dish.id)}
                            onMove={(direction) => creation.moveDish(dish.id, direction)}
                        />
                    </View>
                );
            })}

            {dishes.length < MAX_DISHES ? (
                <TouchableOpacity style={styles.addButton} onPress={addDish} accessibilityRole="button">
                    <AppIcon name="add" size={20} color={Palette.orangeDeep} />
                    <Text style={styles.addButtonText}>{dishes.length > 0 ? 'Adicionar outro prato' : 'Adicionar prato'}</Text>
                </TouchableOpacity>
            ) : (
                <Text style={styles.limit}>Você chegou ao limite de {MAX_DISHES} pratos.</Text>
            )}
            {errors.dishes ? <Text style={styles.error} accessibilityRole="alert" onLayout={track('dishes')}>{errors.dishes}</Text> : null}

            <StepSection title="Detalhes do serviço" optional>
                <View style={styles.options}>
                    <Checkbox label="Servir em etapas: entrada, prato principal e sobremesa" checked={creation.data.isServedInSequence} onChange={creation.setServedInSequence} />
                    <Checkbox label="Tem opção vegana ou vegetariana" checked={creation.data.veganOptions} onChange={creation.setVeganOptions} />
                    <Checkbox label="Posso adaptar para restrições alimentares" checked={creation.data.substitutions} onChange={creation.setSubstitutions} />
                    <Checkbox label="Algum ingrediente pode mudar até o dia" checked={creation.data.menuAlterations} onChange={creation.setMenuAlterations} />
                </View>
            </StepSection>
        </WizardStep>
    );
}

const styles = StyleSheet.create({
    addButton: {
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: Spacing.sm,
        marginBottom: Spacing.xxl,
        borderRadius: BorderRadius.full,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: Palette.orangeDeep,
        backgroundColor: Palette.orangeSoft,
    },
    addButtonText: { fontSize: 15, fontWeight: '800', color: Palette.orangeDeep },
    limit: { marginBottom: Spacing.xxl, fontSize: 14, color: Palette.inkSoft },
    error: { marginTop: -Spacing.lg, marginBottom: Spacing.xl, fontSize: 13, color: Palette.danger },
    options: {
        gap: Spacing.sm,
        paddingHorizontal: 14,
        paddingVertical: Spacing.md,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: Palette.lineSoft,
        backgroundColor: Palette.surface,
    },
});
