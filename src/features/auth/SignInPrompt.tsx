import { AppIcon } from '@/components/ui/icon';
import { BrandHeader, BrandSheet } from '@/components/ui/wellcome';
import { useSessionUserId } from '@/hooks/useMyProfile';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import { openLogin } from '@/shared/lib/navigation';
import { useRouter, type Href } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

type SignInPromptProps = {
    icon: string;
    title: string;
    body: string;
    returnTo: Href;
};

/** What a tab shows to someone browsing without an account. */
export function SignInPrompt({ icon, title, body, returnTo }: SignInPromptProps) {
    const router = useRouter();

    return (
        <View style={styles.container}>
            <BrandHeader eyebrow="WELLCOME" title={title} />
            <BrandSheet>
                <View style={styles.content}>
                    <View style={styles.icon}>
                        <AppIcon name={icon} size={36} color={Palette.orangeDeep} />
                    </View>
                    <Text style={styles.body}>{body}</Text>
                    <TouchableOpacity style={styles.button} onPress={() => openLogin(returnTo)} accessibilityRole="button">
                        <Text style={styles.buttonText}>Entrar ou criar conta</Text>
                    </TouchableOpacity>
                    <View style={styles.links}>
                        <TouchableOpacity onPress={() => router.push('/legal/terms' as any)} accessibilityRole="link" hitSlop={12}>
                            <Text style={styles.link}>Termos de Uso</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => router.push('/legal/privacy' as any)} accessibilityRole="link" hitSlop={12}>
                            <Text style={styles.link}>Privacidade</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </BrandSheet>
        </View>
    );
}

/** Shows the sign-in prompt instead of the screen until there is an account. */
export function withSignIn(Screen: React.ComponentType, prompt: SignInPromptProps) {
    return function SignInGate() {
        const userId = useSessionUserId();
        return userId ? <Screen /> : <SignInPrompt {...prompt} />;
    };
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Palette.orange,
    },
    content: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: Spacing.xxl,
    },
    icon: {
        width: 80,
        height: 80,
        borderRadius: BorderRadius.full,
        backgroundColor: Palette.orangeSoft,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: Spacing.xl,
    },
    body: {
        fontSize: 16,
        lineHeight: 24,
        color: Palette.inkSoft,
        textAlign: 'center',
        marginBottom: Spacing.xl,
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
    links: {
        flexDirection: 'row',
        gap: Spacing.xl,
        marginTop: Spacing.xl,
    },
    link: {
        fontSize: 14,
        fontWeight: '700',
        color: Palette.orangeDeep,
    },
});
