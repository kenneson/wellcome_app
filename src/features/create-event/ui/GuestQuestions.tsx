import { AppIcon } from '@/components/ui/icon';
import { EventDetails } from '@/entities/event/model/types';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import React, { useState } from 'react';
import { StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';

const MAX_QUESTIONS = 5;
const MIN_LENGTH = 5;
const SUGGESTIONS = ['Você tem alguma alergia ou restrição?', 'Vem com alguém?', 'Como conheceu o Wellcome?'];

type Question = EventDetails['questions'][number];

interface GuestQuestionsProps {
    questions: Question[];
    onAdd: (question: Question) => void;
    onRemove: (index: number) => void;
    /** Text typed and not added yet, kept by the screen so it is not lost when publishing. */
    draft: string;
    onChangeDraft: (text: string) => void;
}

export function GuestQuestions({ questions, onAdd, onRemove, draft, onChangeDraft }: GuestQuestionsProps) {
    const [required, setRequired] = useState(false);
    const canAdd = draft.trim().length >= MIN_LENGTH;
    const suggestions = SUGGESTIONS.filter((item) => !questions.some((question) => question.question === item));

    const add = (question: string) => {
        onAdd({ question, questionType: 'TEXT', required, options: [] });
        setRequired(false);
    };

    return (
        <View>
            {questions.map((question, index) => (
                <View key={`${question.question}-${index}`} style={styles.question}>
                    <View style={styles.flex}>
                        <Text style={styles.questionText}>{question.question}</Text>
                        <Text style={styles.questionMeta}>{question.required ? 'Resposta obrigatória' : 'Resposta opcional'}</Text>
                    </View>
                    <TouchableOpacity style={styles.remove} onPress={() => onRemove(index)} accessibilityRole="button" accessibilityLabel={`Remover pergunta: ${question.question}`}>
                        <AppIcon name="trash-outline" size={20} color={Palette.danger} />
                    </TouchableOpacity>
                </View>
            ))}

            {questions.length >= MAX_QUESTIONS ? (
                <Text style={styles.questionMeta}>Você chegou ao limite de {MAX_QUESTIONS} perguntas.</Text>
            ) : (
                <>
                    <View style={styles.composer}>
                        <TextInput
                            style={styles.input}
                            placeholder="Escreva uma pergunta"
                            placeholderTextColor={Palette.placeholder}
                            accessibilityLabel="Nova pergunta aos convidados"
                            value={draft}
                            maxLength={180}
                            onChangeText={onChangeDraft}
                        />
                        <View style={styles.composerFooter}>
                            <View style={styles.required}>
                                <Switch
                                    value={required}
                                    onValueChange={setRequired}
                                    trackColor={{ false: Palette.track, true: Palette.orangeDeep }}
                                    accessibilityLabel="Resposta obrigatória"
                                />
                                <Text style={styles.requiredText}>Obrigatória</Text>
                            </View>
                            <TouchableOpacity
                                style={[styles.add, !canAdd && styles.addDisabled]}
                                disabled={!canAdd}
                                onPress={() => {
                                    add(draft.trim());
                                    onChangeDraft('');
                                }}
                                accessibilityRole="button"
                                accessibilityLabel="Adicionar pergunta"
                                accessibilityState={{ disabled: !canAdd }}
                            >
                                <Text style={styles.addText}>Adicionar</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                    {suggestions.length > 0 && !draft ? (
                        <View style={styles.suggestions}>
                            {suggestions.map((item) => (
                                <TouchableOpacity key={item} style={styles.suggestion} onPress={() => add(item)} accessibilityRole="button" accessibilityLabel={`Adicionar pergunta: ${item}`}>
                                    <AppIcon name="add" size={18} color={Palette.orangeDeep} />
                                    <Text style={styles.suggestionText}>{item}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    ) : null}
                </>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    question: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: Spacing.sm,
        paddingLeft: Spacing.lg,
        paddingRight: Spacing.xs,
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        borderColor: Palette.lineSoft,
        backgroundColor: Palette.surface,
    },
    questionText: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: Palette.ink },
    questionMeta: { marginTop: 2, fontSize: 13, color: Palette.muted },
    remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    composer: { padding: Spacing.sm, borderRadius: BorderRadius.lg, borderWidth: 1, borderColor: Palette.line, backgroundColor: Palette.surface },
    input: { minHeight: 48, paddingHorizontal: Spacing.sm, fontSize: 16, color: Palette.ink },
    composerFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: Spacing.sm },
    required: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
    requiredText: { fontSize: 14, color: Palette.inkSoft },
    add: { minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.lg, borderRadius: BorderRadius.full, backgroundColor: Palette.orangeSoft },
    addDisabled: { opacity: 0.45 },
    addText: { fontSize: 14, fontWeight: '800', color: Palette.orangeDeep },
    suggestions: { marginTop: Spacing.sm },
    suggestion: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
    suggestionText: { flex: 1, fontSize: 14, fontWeight: '700', color: Palette.orangeDeep },
});
