import { AppIcon } from '@/components/ui/icon';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import { SUPPORT_EMAIL } from '@/shared/constants/support';
import { listTickets, type SavedTicket } from '@/shared/lib/ticketCache';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

type AppConnectionScreenProps = {
    onRetry: () => Promise<void>;
    onSignOut: () => void;
    /** Replaces the connection text when the server explained why the account can't be used. */
    suspendedMessage?: string | null;
    onDeleteAccount?: () => void;
    userId: string;
    onOpenTicket: (eventId: string) => void;
};

/** Shown when the account can't be loaded, so a bad connection never looks like a new account. */
export function AppConnectionScreen({ onRetry, onSignOut, suspendedMessage, onDeleteAccount, userId, onOpenTicket }: AppConnectionScreenProps) {
    const [retrying, setRetrying] = useState(false);

    const [tickets, setTickets] = useState<SavedTicket[]>([]);

    useEffect(() => {
        void listTickets(userId).then(setTickets);
    }, [userId]);

    const handleRetry = async () => {
        setRetrying(true);
        await onRetry();
        setRetrying(false);
    };

    return (
        <View style={styles.container}>
            <AppIcon name={suspendedMessage ? 'alert-circle-outline' : 'cloud-offline-outline'} size={44} color={Palette.orangeDeep} />
            <Text style={styles.title} accessibilityRole="header">
                {suspendedMessage ? 'Conta suspensa' : 'Não conseguimos carregar sua conta'}
            </Text>
            <Text style={styles.body}>
                {suspendedMessage ? `${suspendedMessage} ${SUPPORT_EMAIL}` : 'Verifique sua internet e tente novamente. Seus dados continuam salvos.'}
            </Text>
            <TouchableOpacity
                style={styles.button}
                onPress={() => void handleRetry()}
                disabled={retrying}
                accessibilityRole="button"
                accessibilityState={{ busy: retrying }}
            >
                {retrying ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Tentar novamente</Text>}
            </TouchableOpacity>
            {!suspendedMessage && tickets.map((ticket) => (
                <TouchableOpacity
                    key={ticket.eventId}
                    style={styles.secondary}
                    onPress={() => onOpenTicket(ticket.eventId)}
                    accessibilityRole="button"
                >
                    <Text style={styles.secondaryText}>Ver ingresso: {ticket.title}</Text>
                </TouchableOpacity>
            ))}
            {!!suspendedMessage && (
                <TouchableOpacity
                    style={styles.secondary}
                    onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() => undefined)}
                    accessibilityRole="link"
                >
                    <Text style={styles.secondaryText}>Falar com o suporte</Text>
                </TouchableOpacity>
            )}
            {!!suspendedMessage && (
                <TouchableOpacity style={styles.secondary} onPress={onDeleteAccount} accessibilityRole="button">
                    <Text style={styles.secondaryText}>Excluir minha conta</Text>
                </TouchableOpacity>
            )}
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
