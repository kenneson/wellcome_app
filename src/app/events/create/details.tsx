import { AppIcon } from '@/components/ui/icon';
import { GuestStepper } from '@/components/ui/GuestStepper';
import { SelectionPill } from '@/components/ui/SelectionPill';
import { WellcomeDatePickerSheet, WellcomeField } from '@/components/ui/wellcome';
import { DEFAULT_DURATION, deadlineDays, deadlineDaysBefore, describeDuration, endAt, moveStart, usualStart } from '@/features/create-event/model/schedule';
import { useWizardStep } from '@/features/create-event/model/useWizardStep';
import { StepSection } from '@/features/create-event/ui/StepSection';
import { WizardStep } from '@/features/create-event/ui/WizardStep';
import { eventService } from '@/services/api/EventService';
import { formatEventPriceInput, parseEventPrice } from '@/shared/config/payments';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { formatCurrency } from '@/utils/formatters';
import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

type PickerKind = 'date' | 'start' | 'end' | 'deadlineDate' | 'deadlineTime';

const PICKER_TITLES: Record<PickerKind, string> = {
    date: 'Data do evento',
    start: 'Horário de início',
    end: 'Horário de término',
    deadlineDate: 'Último dia para se inscrever',
    deadlineTime: 'Horário limite',
};
const DEADLINE_OPTIONS = [1, 2, 3, 7];

export default function EventCreateDateAndPrice() {
    const wizard = useWizardStep(3);
    const { creation, errors, track } = wizard;
    const reducedMotion = useReducedMotion();
    const [activePicker, setActivePicker] = useState<PickerKind | null>(null);
    const [pickerValue, setPickerValue] = useState(new Date());
    const [platformFeePercentage, setPlatformFeePercentage] = useState(10);
    const [openedAt] = useState(() => Date.now());

    useEffect(() => {
        eventService.getPaymentConfig()
            .then((config) => setPlatformFeePercentage(config.platformFeePercentage))
            .catch(() => undefined);
    }, []);

    const { details, eventType } = creation.data;
    const { date, endTime, registrationDeadline } = details;
    const price = parseEventPrice(details.pricePerGuest);
    const isFree = price === 0;
    const guests = Number(details.maxGuests) || 0;
    const fee = price * (platformFeePercentage / 100);
    const net = Math.max(0, price - fee);
    const presetDays = deadlineDays(date, registrationDeadline);
    const isPreset = presetDays !== null && DEADLINE_OPTIONS.includes(presetDays);
    const presets = date ? DEADLINE_OPTIONS.filter((days) => deadlineDaysBefore(date, days).getTime() > openedAt) : [];

    const openPicker = (requested: PickerKind) => {
        // Times only make sense once there is a day.
        const kind = !date && requested !== 'date' ? 'date' : requested;
        const suggested = new Date();
        suggested.setDate(suggested.getDate() + 7);
        suggested.setHours(...usualStart(eventType), 0, 0);
        const values: Record<PickerKind, Date | null> = {
            date,
            start: date,
            end: endTime ?? (date ? new Date(date.getTime() + DEFAULT_DURATION) : null),
            deadlineDate: registrationDeadline ?? (date ? deadlineDaysBefore(date, 1) : null),
            deadlineTime: registrationDeadline,
        };
        setPickerValue(values[kind] ?? suggested);
        setActivePicker(kind);
    };

    const applyPicker = (kind: PickerKind, selected: Date) => {
        const hours = selected.getHours();
        const minutes = selected.getMinutes();
        if (kind === 'date' || kind === 'start') {
            const start = new Date(kind === 'date' ? selected : date ?? selected);
            if (kind === 'start') start.setHours(hours, minutes, 0, 0);
            else if (date) start.setHours(date.getHours(), date.getMinutes(), 0, 0);
            else start.setHours(...usualStart(eventType), 0, 0);
            creation.updateDetails(moveStart(details, start));
        } else if (kind === 'end' && date) {
            creation.updateDetails({ endTime: endAt(date, hours, minutes) });
        } else if (kind === 'deadlineDate') {
            const deadline = new Date(selected);
            const time = registrationDeadline ?? date;
            deadline.setHours(time?.getHours() ?? 18, time?.getMinutes() ?? 0, 0, 0);
            creation.updateDetails({ registrationDeadline: deadline });
        } else if (kind === 'deadlineTime' && registrationDeadline) {
            const deadline = new Date(registrationDeadline);
            deadline.setHours(hours, minutes, 0, 0);
            creation.updateDetails({ registrationDeadline: deadline });
        }
        setActivePicker(null);
    };

    const pickerMode = activePicker === 'date' || activePicker === 'deadlineDate' ? 'date' : 'time';
    const minimumDate = pickerMode === 'date' ? new Date() : undefined;
    const maximumDate = activePicker === 'deadlineDate' && date ? date : undefined;

    return (
        <WizardStep wizard={wizard} title="Data, vagas e valor">
            <View style={styles.first} />
            <StepSection title="Quando vai ser?" error={errors.eventDate ?? errors.endTime} onLayout={track('eventDate', 'endTime')}>
                <PickerButton
                    icon="calendar-outline"
                    label={date ? formatLongDate(date) : 'Escolher o dia'}
                    active={!!date}
                    invalid={!!errors.eventDate}
                    accessibilityLabel={`Data do evento: ${date ? formatLongDate(date) : 'não escolhida'}`}
                    onPress={() => openPicker('date')}
                />
                {date ? (
                    <>
                        <View style={styles.row}>
                            <PickerButton caption="Começa" label={formatTime(date)} active accessibilityLabel={`Horário de início: ${formatTime(date)}`} onPress={() => openPicker('start')} />
                            <PickerButton caption="Termina" label={endTime ? formatTime(endTime) : 'Escolher'} active={!!endTime} invalid={!!errors.endTime} accessibilityLabel={`Horário de término: ${endTime ? formatTime(endTime) : 'não escolhido'}`} onPress={() => openPicker('end')} />
                        </View>
                        <Text style={styles.help}>{describeDuration(date, endTime)}</Text>
                    </>
                ) : (
                    <Text style={styles.help}>Os horários aparecem depois que você escolher o dia.</Text>
                )}
            </StepSection>

            <StepSection title="Quantas pessoas você vai receber?" error={errors.maxGuests} onLayout={track('maxGuests')}>
                <GuestStepper value={details.maxGuests} onChange={(maxGuests) => creation.updateDetails({ maxGuests })} invalid={!!errors.maxGuests} />
            </StepSection>

            <StepSection title="Quanto custa participar?" error={errors.price} onLayout={track('price')}>
                <View style={styles.pills}>
                    <SelectionPill label="Evento pago" selected={!isFree} onPress={() => { if (isFree) creation.updateDetails({ pricePerGuest: '' }); }} />
                    <SelectionPill label="Evento gratuito" selected={isFree} onPress={() => creation.updateDetails({ pricePerGuest: '0,00' })} />
                </View>
                {isFree ? null : (
                    <View style={styles.price}>
                        <WellcomeField label="Valor por pessoa">
                            <View style={styles.priceRow}>
                                <Text style={styles.currency}>R$</Text>
                                <TextInput
                                    style={styles.priceInput}
                                    placeholder="0,00"
                                    placeholderTextColor={Palette.placeholder}
                                    accessibilityLabel="Valor por pessoa em reais"
                                    keyboardType="number-pad"
                                    value={details.pricePerGuest}
                                    onChangeText={(value) => creation.updateDetails({ pricePerGuest: formatEventPriceInput(value) })}
                                />
                            </View>
                        </WellcomeField>
                    </View>
                )}
                {price > 0 ? (
                    <View style={styles.estimate}>
                        <EstimateRow label="Cada pessoa paga" value={formatCurrency(price)} />
                        <EstimateRow label={`Taxa do Wellcome (${platformFeePercentage}%)`} value={`- ${formatCurrency(fee)}`} />
                        <EstimateRow label="Você recebe por pessoa" value={formatCurrency(net)} strong />
                        {guests > 1 ? <EstimateRow label={`Com as ${guests} vagas preenchidas`} value={formatCurrency(net * guests)} strong /> : null}
                        <Text style={styles.estimateNote}>Estimativa. A tarifa do meio de pagamento é descontada à parte e varia entre Pix e cartão.</Text>
                    </View>
                ) : null}
            </StepSection>

            <StepSection title="Até quando aceitar inscrições?" error={errors.reservationDeadline} onLayout={track('reservationDeadline')}>
                <View style={styles.pills}>
                    <SelectionPill label="Até o início" selected={!registrationDeadline} onPress={() => creation.updateDetails({ registrationDeadline: null })} />
                    {date ? presets.map((days) => (
                        <SelectionPill
                            key={days}
                            label={days === 7 ? '1 semana antes' : `${days} ${days === 1 ? 'dia' : 'dias'} antes`}
                            selected={presetDays === days}
                            onPress={() => creation.updateDetails({ registrationDeadline: deadlineDaysBefore(date, days) })}
                        />
                    )) : null}
                    {date ? <SelectionPill label="Outra data" selected={!!registrationDeadline && !isPreset} onPress={() => openPicker('deadlineDate')} /> : null}
                </View>
                {registrationDeadline ? (
                    <View style={[styles.row, styles.deadline]}>
                        <View style={styles.deadlineDate}>
                            <PickerButton caption="Último dia" label={formatShortDate(registrationDeadline)} active accessibilityLabel={`Último dia para se inscrever: ${formatShortDate(registrationDeadline)}`} onPress={() => openPicker('deadlineDate')} />
                        </View>
                        <PickerButton caption="Horário" label={formatTime(registrationDeadline)} active accessibilityLabel={`Horário limite: ${formatTime(registrationDeadline)}`} onPress={() => openPicker('deadlineTime')} />
                    </View>
                ) : null}
            </StepSection>

            {Platform.OS === 'ios' && activePicker ? (
                <WellcomeDatePickerSheet
                    visible
                    title={PICKER_TITLES[activePicker]}
                    value={pickerValue}
                    mode={pickerMode}
                    minimumDate={minimumDate}
                    maximumDate={maximumDate}
                    reducedMotion={reducedMotion}
                    onChange={setPickerValue}
                    onCancel={() => setActivePicker(null)}
                    onConfirm={() => applyPicker(activePicker, pickerValue)}
                />
            ) : null}
            {Platform.OS === 'android' && activePicker ? (
                <DateTimePicker
                    value={pickerValue}
                    mode={pickerMode}
                    display="default"
                    is24Hour
                    minimumDate={minimumDate}
                    maximumDate={maximumDate}
                    onChange={(event, value) => {
                        if (event.type === 'dismissed' || !value) setActivePicker(null);
                        else applyPicker(activePicker, value);
                    }}
                />
            ) : null}
        </WizardStep>
    );
}

interface PickerButtonProps {
    icon?: string;
    caption?: string;
    label: string;
    active: boolean;
    invalid?: boolean;
    accessibilityLabel: string;
    onPress: () => void;
}

function PickerButton({ icon, caption, label, active, invalid = false, accessibilityLabel, onPress }: PickerButtonProps) {
    return (
        <TouchableOpacity
            style={[styles.picker, caption ? styles.flex : null, invalid && styles.pickerInvalid]}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
        >
            {icon ? <AppIcon name={icon} size={20} color={Palette.orangeDeep} /> : null}
            <View style={styles.flex}>
                {caption ? <Text style={styles.pickerCaption}>{caption}</Text> : null}
                <Text style={[styles.pickerText, !active && styles.pickerTextEmpty]}>{label}</Text>
            </View>
            <AppIcon name="chevron-down" size={16} color={Palette.muted} />
        </TouchableOpacity>
    );
}

function EstimateRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
    return (
        <View style={styles.estimateRow}>
            <Text style={[styles.estimateLabel, strong && styles.estimateStrong]}>{label}</Text>
            <Text style={[styles.estimateValue, strong && styles.estimateStrong]}>{value}</Text>
        </View>
    );
}

function formatLongDate(date: Date) {
    const text = date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    return text.charAt(0).toUpperCase() + text.slice(1);
}
function formatShortDate(date: Date) { return date.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, ''); }
function formatTime(date: Date) { return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }

const styles = StyleSheet.create({
    first: { height: Spacing.xl },
    flex: { flex: 1 },
    row: { flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.md },
    pills: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
    help: { marginTop: Spacing.sm, fontSize: 14, lineHeight: 20, color: Palette.inkSoft },
    picker: {
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.md,
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        borderColor: Palette.line,
        backgroundColor: Palette.surface,
    },
    pickerInvalid: { borderColor: Palette.danger },
    pickerCaption: { fontSize: 12, color: Palette.muted },
    pickerText: { fontSize: 16, fontWeight: '800', color: Palette.ink },
    pickerTextEmpty: { fontWeight: '600', color: Palette.placeholder },
    deadline: { marginTop: Spacing.lg },
    deadlineDate: { flex: 1.4 },
    price: { marginTop: Spacing.lg },
    priceRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: Spacing.lg },
    currency: { fontSize: 18, fontWeight: '800', color: Palette.inkSoft },
    priceInput: { flex: 1, minHeight: 52, paddingHorizontal: Spacing.sm, fontSize: 20, fontWeight: '800', color: Palette.ink },
    estimate: { gap: 6, padding: Spacing.lg, borderRadius: 22, backgroundColor: Palette.greenSoft },
    estimateRow: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md },
    estimateLabel: { flex: 1, fontSize: 14, lineHeight: 20, color: Palette.inkSoft },
    estimateValue: { fontSize: 14, lineHeight: 20, color: Palette.inkSoft },
    estimateStrong: { fontWeight: '800', color: Palette.green },
    estimateNote: { marginTop: Spacing.xs, fontSize: 12, lineHeight: 18, color: Palette.inkSoft },
});
