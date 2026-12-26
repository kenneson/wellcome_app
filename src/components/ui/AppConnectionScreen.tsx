import { AppIcon } from '@/components/ui/icon';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

type AppConnectionScreenProps = {
    onRetry: () => Promise<void>;
    onSignOut: () => void;
};

/** Shown when the account can't be loaded, so a bad connection never looks like a new account. */
export function AppConnectionScreen({ onRetry, onSignOut }: AppConnectionScreenProps) {
    const [retrying, setRetrying] = useState(false);

    const handleRetry = async () => {
        setRetrying(true);
        await onRetry();
        setRetrying(false);
    };

    return (
        <View style={styles.container}>
            <AppIcon name="cloud-offline-outline" size={44} color={Palette.orangeDeep} />
            <Text style={styles.title} accessibilityRole="header">Não conseguimos carregar sua conta</Text>
            <Text style={styles.body}>Verifique sua internet e tente novamente. Seus dados continuam salvos.</Text>
            <TouchableOpacity
                style={styles.button}
                onPress={() => void handleRetry()}
                disabled={retrying}
                accessibilityRole="button"
                accessibilityState={{ busy: retrying }}
            >
                {retrying ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Tentar novamente</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondary} onPress={onSignOut} accessibilityRole="button">
                <Text style={styles.secondaryText}>Sair da conta</Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: Spacing.xxl,
        backgroundColor: Palette.paper,
    },
    title: {
        marginTop: Spacing.lg,
        fontSize: 22,
        fontWeight: '800',
        color: Palette.ink,
        textAlign: 'center',
    },
    body: {
        marginTop: Spacing.sm,
        marginBottom: Spacing.xl,
        fontSize: 16,
        lineHeight: 24,
        color: Palette.inkSoft,
        textAlign: 'center',
    },
    button: {
        minHeight: 52,
        alignSelf: 'stretch',
        borderRadius: BorderRadius.full,
        backgroundColor: Palette.orangeDeep,
        alignItems: 'center',
        justifyContent: 'center',
    },
    buttonText: {
        fontSize: 16,
        fontWeight: '800',
        color: '#FFFFFF',
    },
    secondary: {
        minHeight: 48,
        marginTop: Spacing.sm,
        justifyContent: 'center',
    },
    secondaryText: {
        fontSize: 15,
        fontWeight: '700',
        color: Palette.orangeDeep,
    },
});
