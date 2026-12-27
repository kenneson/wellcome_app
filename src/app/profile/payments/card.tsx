import { paymentService } from '@/services/api/PaymentService';
import { detectCardBrand, formatCardNumber, onlyDigits } from '@/shared/lib/paymentValidation';
import { AppIcon as Ionicons } from '@/components/ui/icon';
import { BrandSheet, BrandStackHeader } from '@/components/ui/wellcome';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { KeyboardAwareScrollView } from '@/components/ui/KeyboardAwareScrollView';
import { friendlyErrorMessage } from '@/shared/lib/errorMessages';
import { cardSchema, validateForm, type FieldErrors } from '@/shared/lib/validation';
import { InlineNotice } from '@/components/ui/InlineNotice';
import { notify } from '@/shared/lib/notify';

type CardField = 'holderName' | 'number' | 'expiryMonth' | 'expiryYear' | 'ccv';

export default function AddPaymentCardScreen() {
    const router = useRouter();
    const { eventId, bookingId } = useLocalSearchParams<{ eventId?: string; bookingId?: string }>();
    const [checkingProfile, setCheckingProfile] = useState(true);
    const [saving, setSaving] = useState(false);
    const [holderName, setHolderName] = useState('');
    const [number, setNumber] = useState('');
    const [expiryMonth, setExpiryMonth] = useState('');
    const [expiryYear, setExpiryYear] = useState('');
    const [ccv, setCcv] = useState('');
    const [isDefault, setIsDefault] = useState(true);
    const [formError, setFormError] = useState<string | null>(null);
    const [errors, setErrors] = useState<FieldErrors<Record<CardField, unknown>>>({});

    const clearError = (field: CardField) => setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));

    useEffect(() => {
        paymentService.getWallet()
            .then((wallet) => {
                if (!wallet.cardReady) {
                    router.dismissTo('/profile/payments' as any);
                    notify.info('Falta o endereço', 'Preencha CEP e número e salve os dados antes de adicionar um cartão.');
                }
            })
            .catch((error) => notify.error(friendlyErrorMessage(error)))
            .finally(() => setCheckingProfile(false));
    }, [router]);

    const saveCard = async () => {
        const validation = validateForm(cardSchema(), { holderName, number, expiryMonth, expiryYear, ccv });
        if (!validation.success) {
            setErrors(validation.errors);
            return;
        }
        const month = Number(expiryMonth);
        let year = Number(expiryYear);
        if (expiryYear.length === 2) year += 2000;

        setErrors({});
        setFormError(null);
        setSaving(true);
        try {
            await paymentService.addCard({
                holderName: validation.data.holderName,
                number: onlyDigits(number),
                expiryMonth: month,
                expiryYear: year,
                ccv: onlyDigits(ccv),
                isDefault,
            });

            setNumber('');
            setCcv('');
            setExpiryMonth('');
            setExpiryYear('');

            if (eventId && bookingId) {
                router.dismissTo({
                    pathname: '/events/[id]/payment',
                    params: { id: String(eventId), bookingId: String(bookingId) },
                } as any);
                return;
            }
            router.dismissTo('/profile/payments' as any);
            notify.success('Cartão adicionado', 'Ele já pode ser usado nos pagamentos.');
        } catch (error: any) {
            setNumber('');
            setCcv('');
            setFormError(friendlyErrorMessage(error, 'Não foi possível cadastrar o cartão. Confira os dados e tente novamente.'));
        } finally {
            setSaving(false);
        }
    };

    if (checkingProfile) {
        return (
            <View style={styles.screen}>
                <BrandStackHeader eyebrow="PAGAMENTOS" title="Adicionar cartão" />
                <BrandSheet>
                    <View style={styles.center}><ActivityIndicator size="large" color={Palette.orange} /></View>
                </BrandSheet>
            </View>
        );
    }

    const brand = detectCardBrand(number);

    return (
        <View style={styles.screen}>
            <BrandStackHeader eyebrow="PAGAMENTOS" title="Adicionar cartão" />

            <BrandSheet>
                <KeyboardAwareScrollView
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                    enableOnAndroid
                    extraScrollHeight={36}
                >
                    <View style={styles.card}>
                        <View style={styles.brandRow}>
                            <View style={styles.cardIcon}>
                                <Ionicons name="card" size={27} color={Palette.blue} />
                            </View>
                            <View>
                                <Text style={styles.brandTitle}>{brand}</Text>
                                <Text style={styles.brandSubtitle}>Tokenização segura pelo Asaas</Text>
                            </View>
                        </View>

                        <Field label="Nome impresso no cartão" placeholder="Como aparece no cartão" value={holderName} error={errors.holderName} onChangeText={(value) => { setHolderName(value); clearError('holderName'); }} autoCapitalize="characters" />
                        <Field
                            label="Número do cartão"
                            placeholder="0000 0000 0000 0000"
                            value={number}
                            error={errors.number}
                            onChangeText={(value) => { setNumber(formatCardNumber(value)); clearError('number'); }}
                            keyboardType="number-pad"
                            textContentType="creditCardNumber"
                        />

                        <View style={styles.row}>
                            <View style={styles.smallField}>
                                <Field
                                    label="Mês"
                                    value={expiryMonth}
                                    invalid={!!errors.expiryMonth}
                                    onChangeText={(value) => { setExpiryMonth(onlyDigits(value).slice(0, 2)); clearError('expiryMonth'); }}
                                    keyboardType="number-pad"
                                    placeholder="MM"
                                />
                            </View>
                            <View style={styles.smallField}>
                                <Field
                                    label="Ano"
                                    value={expiryYear}
                                    invalid={!!errors.expiryYear}
                                    onChangeText={(value) => { setExpiryYear(onlyDigits(value).slice(0, 4)); clearError('expiryYear'); }}
                                    keyboardType="number-pad"
                                    placeholder="AAAA"
                                />
                            </View>
                            <View style={styles.smallField}>
                                <Field
                                    label="CVV"
                                    value={ccv}
                                    invalid={!!errors.ccv}
                                    onChangeText={(value) => { setCcv(onlyDigits(value).slice(0, 4)); clearError('ccv'); }}
                                    keyboardType="number-pad"
                                    secureTextEntry
                                    placeholder="***"
                                />
                            </View>
                        </View>

                        {errors.expiryMonth || errors.expiryYear || errors.ccv ? (
                            <Text style={styles.errorText} accessibilityRole="alert">
                                {[errors.expiryMonth, errors.expiryYear, errors.ccv].filter(Boolean).length === 1
                                    ? errors.expiryMonth || errors.expiryYear || errors.ccv
                                    : 'Confira a validade e o código de segurança (CVV).'}
                            </Text>
                        ) : null}

                        <View style={styles.defaultRow}>
                            <View style={styles.flexText}>
                                <Text style={styles.defaultTitle}>Usar como cartão padrão</Text>
                                <Text style={styles.defaultSubtitle}>Ele aparecerá selecionado no próximo pagamento.</Text>
                            </View>
                            <Switch
                                value={isDefault}
                                onValueChange={setIsDefault}
                                trackColor={{ false: Palette.track, true: Palette.orangeDeep }}
                                thumbColor={Palette.surface}
                                accessibilityLabel="Usar como cartão padrão"
                            />
                        </View>
                    </View>

                    <InlineNotice message={formError} />

                    <TouchableOpacity
                        style={[styles.primaryButton, saving && styles.buttonDisabled]}
                        onPress={saveCard}
                        disabled={saving}
                        accessibilityRole="button"
                        accessibilityLabel="Salvar cartão"
                        accessibilityState={{ disabled: saving, busy: saving }}
                    >
                        {saving ? <ActivityIndicator color="#FFFFFF" /> : (
                            <>
                                <Ionicons name="lock-closed" size={18} color="#FFFFFF" />
                                <Text style={styles.primaryButtonText}>Salvar cartão</Text>
                            </>
                        )}
                    </TouchableOpacity>

                    <View style={styles.securityRow}>
                        <Ionicons name="shield-checkmark-outline" size={20} color={Palette.green} />
                        <Text style={styles.securityText}>
                            Número e CVV são enviados apenas para tokenização. O Wellcome não armazena esses dados.
                        </Text>
                    </View>
                </KeyboardAwareScrollView>
            </BrandSheet>
        </View>
    );
}

function Field(props: React.ComponentProps<typeof TextInput> & { label: string; error?: string; invalid?: boolean }) {
    const { label, error, invalid, ...inputProps } = props;
    return (
        <View style={styles.fieldBlock}>
            <Text style={styles.label}>{label}</Text>
            <TextInput
                {...inputProps}
                style={[styles.input, (error || invalid) ? styles.inputError : null]}
                accessibilityLabel={label}
                placeholderTextColor={Palette.placeholder}
                selectionColor={Palette.orange}
            />
            {error ? <Text style={styles.errorText} accessibilityRole="alert">{error}</Text> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    inputError: { borderColor: Palette.danger },
    errorText: { marginTop: 6, fontSize: 13, color: Palette.danger },
    screen: { flex: 1, backgroundColor: Palette.paper },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    content: { padding: Spacing.xl, paddingBottom: 44 },
    card: {
        backgroundColor: Palette.surface,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: Palette.lineSoft,
        padding: 14,
    },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: 13, marginBottom: Spacing.xl },
    cardIcon: { width: 50, height: 42, borderRadius: BorderRadius.md, backgroundColor: Palette.blueSoft, alignItems: 'center', justifyContent: 'center' },
    brandTitle: { fontSize: 18, fontWeight: '800', color: Palette.ink },
    brandSubtitle: { fontSize: 13, color: Palette.inkSoft, marginTop: 2 },
    fieldBlock: { marginBottom: Spacing.lg },
    label: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', color: Palette.inkSoft, marginBottom: Spacing.sm },
    input: { minHeight: 48, borderWidth: 1, borderColor: Palette.line, borderRadius: BorderRadius.lg, paddingHorizontal: Spacing.lg, fontSize: 16, color: Palette.ink, backgroundColor: Palette.surface },
    row: { flexDirection: 'row', gap: 10 },
    smallField: { flex: 1 },
    defaultRow: { marginTop: Spacing.md, flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, paddingVertical: Spacing.sm },
    flexText: { flex: 1 },
    defaultTitle: { fontSize: 15, fontWeight: '800', color: Palette.ink },
    defaultSubtitle: { fontSize: 13, color: Palette.inkSoft, lineHeight: 18, marginTop: 2 },
    primaryButton: { minHeight: 52, borderRadius: BorderRadius.full, backgroundColor: Palette.orangeDeep, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: Spacing.xl },
    buttonDisabled: { opacity: 0.6 },
    primaryButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
    securityRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, backgroundColor: Palette.greenSoft, borderRadius: BorderRadius.lg, padding: 14, marginTop: Spacing.xl },
    securityText: { flex: 1, fontSize: 12, lineHeight: 17, color: Palette.green },
});
