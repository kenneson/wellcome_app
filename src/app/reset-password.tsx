import { KeyboardAwareScrollView } from '@/components/ui/KeyboardAwareScrollView';
import { BrandSheet, BrandStackHeader } from '@/components/ui/wellcome';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import { friendlyErrorMessage } from '@/shared/lib/errorMessages';
import { goHome, resetToLogin } from '@/shared/lib/navigation';
import { supabase } from '@/shared/lib/supabase';
import { MIN_PASSWORD_LENGTH } from '@/shared/lib/validation';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { notify } from '@/shared/lib/notify';

type LinkState = 'checking' | 'valid' | 'invalid';

/** Opened from the link in the recovery e-mail. */
export default function ResetPasswordScreen() {
    const { code } = useLocalSearchParams<{ code?: string }>();
    const [link, setLink] = useState<LinkState>(code ? 'checking' : 'invalid');
    const [password, setPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!code) return;
        supabase.auth.exchangeCodeForSession(code)
            .then(({ error: exchangeError }) => setLink(exchangeError ? 'invalid' : 'valid'))
            .catch(() => setLink('invalid'));
    }, [code]);

    async function savePassword() {
        if (password.length < MIN_PASSWORD_LENGTH) {
            setError(`A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
            return;
        }
        if (password !== confirmation) {
            setError('As senhas não coincidem.');
            return;
        }
        setError(null);
        setSaving(true);
        try {
            const { error: updateError } = await supabase.auth.updateUser({ password });
            if (updateError) throw updateError;
            // Whoever knew the old password loses access on the other devices.
            await supabase.auth.signOut({ scope: 'others' }).catch(() => undefined);
            notify.success('Senha alterada', 'Você já pode usar a nova senha.');
            goHome();
        } catch (updateError) {
            setError(friendlyErrorMessage(updateError, 'Não foi possível salvar a senha. Tente novamente.'));
        } finally {
            setSaving(false);
        }
    }

    return (
        <View style={styles.container}>
            <BrandStackHeader eyebrow="ACESSE SUA CONTA" title="Nova senha" onBack={() => link === 'valid' ? goHome() : resetToLogin()} />
            <BrandSheet>
                <KeyboardAwareScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                    {link === 'checking' && <ActivityIndicator color={Palette.orange} accessibilityLabel="Verificando o link" />}

                    {link === 'invalid' && (
                        <>
                            <Text style={styles.body}>
                                Este link não vale mais ou foi aberto em outro celular. Peça um novo link e abra o e-mail neste aparelho.
                            </Text>
                            <TouchableOpacity style={styles.button} onPress={() => resetToLogin()} accessibilityRole="button">
                                <Text style={styles.buttonText}>Voltar para a entrada</Text>
                            </TouchableOpacity>
                        </>
                    )}

                    {link === 'valid' && (
                        <>
                            <Text style={styles.label}>Nova senha</Text>
                            <TextInput
                                style={styles.input}
                                value={password}
                                onChangeText={setPassword}
                                secureTextEntry
                                autoComplete="new-password"
                                textContentType="newPassword"
                                accessibilityLabel="Nova senha"
                            />
                            <Text style={styles.label}>Repita a nova senha</Text>
                            <TextInput
                                style={styles.input}
                                value={confirmation}
                                onChangeText={setConfirmation}
                                secureTextEntry
                                autoComplete="new-password"
                                textContentType="newPassword"
                                accessibilityLabel="Repita a nova senha"
                            />
                            {!!error && <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>}
                            <TouchableOpacity
                                style={[styles.button, saving && styles.disabled]}
                                onPress={() => void savePassword()}
                                disabled={saving}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: saving, busy: saving }}
                            >
                                <Text style={styles.buttonText}>{saving ? 'Salvando…' : 'Salvar nova senha'}</Text>
                            </TouchableOpacity>
                        </>
                    )}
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
