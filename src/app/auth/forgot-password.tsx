import { KeyboardAwareScrollView } from '@/components/ui/KeyboardAwareScrollView';
import { BrandSheet, BrandStackHeader } from '@/components/ui/wellcome';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import { friendlyErrorMessage } from '@/shared/lib/errorMessages';
import { supabase } from '@/shared/lib/supabase';
import { emailField } from '@/shared/lib/validation';
import * as Linking from 'expo-linking';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function ForgotPasswordScreen() {
    const [email, setEmail] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [sending, setSending] = useState(false);
    const [sentTo, setSentTo] = useState<string | null>(null);

    async function sendLink() {
        const parsed = emailField.safeParse(email);
        if (!parsed.success) {
            setError(parsed.error.issues[0].message);
            return;
        }
        setError(null);
        setSending(true);
        try {
            const { error: requestError } = await supabase.auth.resetPasswordForEmail(parsed.data, {
                redirectTo: Linking.createURL('/reset-password'),
            });
            if (requestError) throw requestError;
            setSentTo(parsed.data);
        } catch (requestError) {
            setError(friendlyErrorMessage(requestError, 'Não foi possível enviar o e-mail. Tente novamente.'));
        } finally {
            setSending(false);
        }
    }

    return (
        <View style={styles.container}>
            <BrandStackHeader eyebrow="ACESSE SUA CONTA" title="Recuperar senha" />
            <BrandSheet>
                <KeyboardAwareScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                    {sentTo ? (
                        <Text style={styles.body} accessibilityLiveRegion="polite">
                            Se houver uma conta com {sentTo}, você receberá um link para criar outra senha. Abra o link neste mesmo celular. Se não encontrar o e-mail, confira a caixa de spam.
                        </Text>
                    ) : (
                        <Text style={styles.body}>
                            Informe o e-mail da sua conta. Vamos enviar um link para você criar outra senha.
                        </Text>
                    )}
                    {!sentTo && (
                        <>
                            <Text style={styles.label}>E-mail</Text>
                            <TextInput
                                style={styles.input}
                                value={email}
                                onChangeText={setEmail}
                                autoCapitalize="none"
                                autoComplete="email"
                                keyboardType="email-address"
                                placeholder="email@email.com"
                                placeholderTextColor={Palette.placeholder}
                                accessibilityLabel="E-mail"
                                onSubmitEditing={() => void sendLink()}
                            />
                        </>
                    )}
                    {!!error && <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>}
                    <TouchableOpacity
                        style={[styles.button, sending && styles.disabled]}
                        onPress={() => sentTo ? setSentTo(null) : void sendLink()}
                        disabled={sending}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: sending, busy: sending }}
                    >
                        <Text style={styles.buttonText}>
                            {sending ? 'Enviando…' : sentTo ? 'Enviar de novo' : 'Enviar link'}
                        </Text>
                    </TouchableOpacity>
                </KeyboardAwareScrollView>
            </BrandSheet>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Palette.paper,
    },
    content: {
        padding: Spacing.xl,
        gap: Spacing.lg,
    },
    body: {
        fontSize: 16,
        lineHeight: 24,
        color: Palette.inkSoft,
    },
    label: {
        fontSize: 14,
        fontWeight: '700',
        color: Palette.inkSoft,
    },
    input: {
        minHeight: 48,
        borderWidth: 1,
        borderColor: Palette.line,
        borderRadius: BorderRadius.lg,
        backgroundColor: Palette.surface,
        paddingHorizontal: Spacing.lg,
        fontSize: 16,
        color: Palette.ink,
    },
    error: {
        fontSize: 14,
        fontWeight: '600',
        color: Palette.danger,
    },
    button: {
        minHeight: 52,
        borderRadius: BorderRadius.full,
        backgroundColor: Palette.orangeDeep,
        alignItems: 'center',
        justifyContent: 'center',
    },
    disabled: {
        opacity: 0.6,
    },
    buttonText: {
        fontSize: 16,
        fontWeight: '800',
        color: '#FFFFFF',
    },
});
