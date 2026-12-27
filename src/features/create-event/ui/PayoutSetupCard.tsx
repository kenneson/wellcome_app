import { AppIcon } from '@/components/ui/icon';
import { usePayoutSetup } from '@/features/create-event/model/usePayoutSetup';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface PayoutSetupCardProps {
    onOpen: (path: '/profile/pix-key' | '/kyc') => void;
}

/** Tells the host of a paid event what is missing to receive, before the publish button refuses. */
export function PayoutSetupCard({ onOpen }: PayoutSetupCardProps) {
    const setup = usePayoutSetup();
    if (!setup || (setup.hasPixKey && setup.kycStatus === 'APPROVED')) return null;
    const analyzing = setup.kycStatus === 'PENDING';

    return (
        <View style={styles.card}>
            <Text style={styles.title} accessibilityRole="header">Falta configurar seu recebimento</Text>
            <Text style={styles.body}>Eventos pagos só podem ser publicados depois disso. Seu rascunho continua salvo.</Text>
            <SetupRow done={setup.hasPixKey} title="Chave Pix" detail={setup.hasPixKey ? 'Cadastrada' : 'Para onde vai o seu dinheiro'} onPress={() => onOpen('/profile/pix-key')} />
            <SetupRow
                done={setup.kycStatus === 'APPROVED'}
                title="Verificação de identidade"
                detail={setup.kycStatus === 'APPROVED' ? 'Concluída' : analyzing ? 'Em análise. Avisamos quando terminar.' : setup.kycStatus === 'REJECTED' ? 'Não foi aprovada. Envie de novo.' : 'Documento com foto e uma selfie'}
                onPress={analyzing ? undefined : () => onOpen('/kyc')}
            />
        </View>
    );
}

function SetupRow({ done, title, detail, onPress }: { done: boolean; title: string; detail: string; onPress?: () => void }) {
    const open = done ? undefined : onPress;
    return (
        <TouchableOpacity style={styles.row} onPress={open} disabled={!open} accessibilityRole={open ? 'button' : 'text'} accessibilityLabel={`${title}: ${detail}`}>
            <AppIcon name={done ? 'checkmark-circle' : 'alert-circle'} size={22} color={done ? Palette.green : Palette.orangeDeep} />
            <View style={styles.texts}>
                <Text style={styles.rowTitle}>{title}</Text>
                <Text style={styles.rowDetail}>{detail}</Text>
            </View>
            {open ? <AppIcon name="chevron-forward" size={18} color={Palette.muted} /> : null}
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    card: { gap: Spacing.sm, marginBottom: Spacing.xl, padding: Spacing.lg, borderRadius: 22, borderWidth: 1, borderColor: Palette.orangeDeep, backgroundColor: Palette.orangeSoft },
    title: { fontSize: 17, fontWeight: '800', color: Palette.ink },
    body: { fontSize: 14, lineHeight: 20, color: Palette.inkSoft },
    row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: BorderRadius.lg, backgroundColor: Palette.surface },
    texts: { flex: 1 },
    rowTitle: { fontSize: 15, fontWeight: '800', color: Palette.ink },
    rowDetail: { fontSize: 13, lineHeight: 18, color: Palette.inkSoft },
});
