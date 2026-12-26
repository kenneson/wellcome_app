import { signInWithApple } from '@/features/auth/signInWithApple';
import { BorderRadius, Spacing } from '@/shared/constants/theme';
import { friendlyErrorMessage } from '@/shared/lib/errorMessages';
import * as AppleAuthentication from 'expo-apple-authentication';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { notify } from '@/shared/lib/notify';

type AppleSignInButtonProps = {
    disabled?: boolean;
};

/** Apple's own button, as its rules ask, with the same size as the other sign-in options. */
export function AppleSignInButton({ disabled = false }: AppleSignInButtonProps) {
    const handlePress = async () => {
        if (disabled) return;
        try {
            await signInWithApple();
            // Navigation is handled by the auth listener in _layout
        } catch (error) {
            notify.error('Não foi possível entrar com a Apple', friendlyErrorMessage(error));
        }
    };

    return (
        <View style={disabled && styles.disabled} pointerEvents={disabled ? 'none' : 'auto'}>
            <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={BorderRadius.full}
                style={styles.button}
                onPress={() => void handlePress()}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    button: {
        height: 48,
        marginBottom: Spacing.md,
    },
    disabled: {
        opacity: 0.6,
    },
});
