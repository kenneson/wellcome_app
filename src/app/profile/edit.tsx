import { showDialog } from '@/shared/lib/dialog';
import { KeyboardAwareScrollView } from '@/components/ui/KeyboardAwareScrollView';
import { AppIcon } from '@/components/ui/icon';
import { BrandHeader, BrandSheet, BrandStackHeader, WellcomeButton, WellcomeField } from '@/components/ui/wellcome';
import { CityPicker } from '@/components/ui/CityPicker';
import { ChipListField } from '@/features/profile/ChipListField';
import { DIETARY_OPTIONS, LANGUAGE_OPTIONS, LOOKING_FOR_OPTIONS, formatProfilePhone, normalizeList } from '@/features/profile/profileOptions';
import { useUserProfile } from '@/context/UserProfileContext';
import { userService } from '@/services/api/UserService';
import { supabase } from '@/shared/lib/supabase';
import { BorderRadius, Palette, Spacing } from '@/shared/constants/theme';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    BackHandler,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { friendlyErrorMessage } from '@/shared/lib/errorMessages';
import { firstError, profileSchema, validateForm, type FieldErrors } from '@/shared/lib/validation';
import { goHome, resetToLogin } from '@/shared/lib/navigation';
import { LoadErrorState } from '@/components/ui/LoadErrorState';
import { notify } from '@/shared/lib/notify';
import { onlyDigits } from '@/shared/lib/paymentValidation';
import { rememberFeedCity } from '@/shared/lib/feedCity';

type ProfileForm = {
    fullName: string;
    occupation: string;
    lookingFor: string;
    bio: string;
    city: string;
    neighborhood: string;
    phoneNumber: string;
    languages: string[];
    dietaryRestrictions: string[];
    avatarUrl: string | null;
};
type ProfileField = 'fullName' | 'occupation' | 'lookingFor' | 'city' | 'neighborhood' | 'phoneNumber';
type Section = 'about' | 'location' | 'lookingFor' | 'details';

const EMPTY_FORM: ProfileForm = {
    fullName: '', occupation: '', lookingFor: '', bio: '', city: '', neighborhood: '', phoneNumber: '',
    languages: [], dietaryRestrictions: [], avatarUrl: null,
};

/** In screen order, so the scroll goes to the first problem. */
const FIELD_SECTIONS: [ProfileField, Section][] = [
    ['fullName', 'about'],
    ['occupation', 'about'],
    ['lookingFor', 'lookingFor'],
    ['city', 'location'],
    ['neighborhood', 'location'],
    ['phoneNumber', 'details'],
];

export default function EditProfileScreen() {
    const router = useRouter();
    const { mandatory } = useLocalSearchParams<{ mandatory?: string }>();
    const { refetchProfile } = useUserProfile();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [userId, setUserId] = useState<string | null>(null);
    const [form, setForm] = useState<ProfileForm>(EMPTY_FORM);
    const [saved, setSaved] = useState<ProfileForm>(EMPTY_FORM);
    const [errors, setErrors] = useState<FieldErrors<Record<ProfileField, unknown>>>({});
    const [loadFailed, setLoadFailed] = useState(false);
    const [choosingCity, setChoosingCity] = useState(false);
    const scrollRef = useRef<React.ElementRef<typeof KeyboardAwareScrollView>>(null);
    const sectionTops = useRef<Partial<Record<Section, number>>>({});
    const dirty = JSON.stringify(form) !== JSON.stringify(saved);

    const change = <K extends keyof ProfileForm>(field: K) => (value: ProfileForm[K]) => {
        setForm((current) => ({ ...current, [field]: value }));
        setErrors((current) => (field in current ? { ...current, [field]: undefined } : current));
    };

    const close = () => (router.canGoBack() ? router.back() : goHome('/(tabs)/profile'));

    /** Returns true when it asked first, which also tells Android not to go back yet. */
    const confirmDiscard = () => {
        if (!dirty) return false;
        showDialog('Sair sem salvar?', 'As mudanças no seu perfil serão perdidas.', [
            { text: 'Continuar editando', style: 'cancel' },
            { text: 'Sair sem salvar', style: 'destructive', onPress: close },
        ], 'pencil-outline');
        return true;
    };

    useEffect(() => {
        const subscription = BackHandler.addEventListener('hardwareBackPress', confirmDiscard);
        return () => subscription.remove();
    });

    async function getProfile() {
        setLoading(true);
        setLoadFailed(false);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                resetToLogin();
                return;
            }

            setUserId(session.user.id);
            const profile = await userService.getProfile(session.user.id);
            const loaded: ProfileForm = {
                fullName: profile.fullName || session.user.user_metadata.full_name || '',
                occupation: profile.occupation || '',
                lookingFor: profile.lookingFor || '',
                bio: profile.bio || '',
                city: profile.city || '',
                neighborhood: profile.neighborhood || '',
                phoneNumber: formatProfilePhone(profile.phoneNumber || ''),
                languages: normalizeList(profile.languages, LANGUAGE_OPTIONS),
                dietaryRestrictions: normalizeList(profile.dietaryRestrictions, DIETARY_OPTIONS),
                avatarUrl: profile.avatarUrl || null,
            };
            setForm(loaded);
            setSaved(loaded);
        } catch (error: any) {
            console.error('[EditProfile] Falha ao carregar perfil', error?.code || error?.message);
            setLoadFailed(true);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load on mount
        void getProfile();
    }, []);

    const pickImage = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.5,
        });
        if (!result.canceled && result.assets.length > 0) await uploadAvatar(result.assets[0]);
    };

    const uploadAvatar = async (asset: ImagePicker.ImagePickerAsset) => {
        if (!userId) return;
        try {
            setUploading(true);
            const arrayBuffer = await fetch(asset.uri).then((response) => response.arrayBuffer());
            const fileExt = asset.uri.split('.').pop() || 'jpg';
            const filePath = `${userId}/avatar-${Date.now()}.${fileExt}`;
            const { error: uploadError } = await supabase.storage.from('avatars').upload(filePath, arrayBuffer, {
                contentType: asset.mimeType || 'image/jpeg',
                upsert: true,
            });
            if (uploadError) throw uploadError;
            const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(filePath);
            change('avatarUrl')(publicUrl);
        } catch (error: any) {
            notify.error('Não foi possível enviar a foto', friendlyErrorMessage(error, 'Tente novamente.'));
        } finally {
            setUploading(false);
        }
    };

    const saveProfile = async () => {
        if (!userId || saving || uploading) return;
        const validation = validateForm(profileSchema, form);
        if (!validation.success) {
            setErrors(validation.errors);
            const section = FIELD_SECTIONS.find(([field]) => validation.errors[field])?.[1];
            if (section) scrollRef.current?.scrollToPosition(0, sectionTops.current[section] ?? 0, true);
            notify.error('Revise os campos destacados', firstError(validation.errors));
            return;
        }

        try {
            setErrors({});
            setSaving(true);
            await userService.updateProfile(userId, {
                full_name: form.fullName.trim(),
                occupation: form.occupation.trim(),
                looking_for: form.lookingFor,
                bio: form.bio.trim(),
                city: form.city.trim(),
                neighborhood: form.neighborhood.trim(),
                languages: form.languages,
                phone_number: onlyDigits(form.phoneNumber),
                dietary_restrictions: form.dietaryRestrictions,
                avatar_url: form.avatarUrl,
            });

            await refetchProfile();
            goHome('/(tabs)/profile');
            notify.success('Perfil atualizado');
        } catch (error: any) {
            console.error('[EditProfile] Falha ao atualizar perfil', error?.code || error?.message);
            notify.error('Não foi possível salvar', 'Verifique sua internet e tente novamente.');
        } finally {
            setSaving(false);
        }
    };

    const header = mandatory === 'true' ? (
        <BrandHeader eyebrow="CONTA" title="Editar perfil" />
    ) : (
        <BrandStackHeader eyebrow="CONTA" title="Editar perfil" backIcon="close" onBack={() => { if (!confirmDiscard()) close(); }} />
    );

    if (loading) {
        return (
            <View style={styles.screen}>
                {header}
                <BrandSheet>
                    <View style={styles.loading}>
                        <ActivityIndicator size="large" color={Palette.orange} />
                        <Text style={styles.loadingText}>Carregando seu perfil...</Text>
                    </View>
                </BrandSheet>
            </View>
        );
    }

    if (loadFailed) {
        return (
            <View style={styles.screen}>
                {header}
                <BrandSheet>
                    <LoadErrorState title="Não foi possível carregar seu perfil" onRetry={() => void getProfile()} />
                </BrandSheet>
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            {header}
            <BrandSheet>
                <SafeAreaView style={styles.flex} edges={['bottom']}>
                    <KeyboardAwareScrollView ref={scrollRef} style={styles.flex} contentContainerStyle={styles.content}>
                        <TouchableOpacity
                            onPress={() => void pickImage()}
                            disabled={uploading}
                            activeOpacity={0.8}
                            accessibilityRole="button"
                            accessibilityLabel="Alterar foto de perfil"
                            accessibilityState={{ busy: uploading }}
                            style={styles.photoButton}
                        >
                            {form.avatarUrl ? (
                                <Image source={{ uri: form.avatarUrl }} style={styles.avatar} contentFit="cover" />
                            ) : (
                                <View style={[styles.avatar, styles.avatarPlaceholder]}>
                                    <AppIcon name="person-outline" size={36} color={Palette.orangeDeep} />
                                </View>
                            )}
                            <View style={styles.flex}>
                                <Text style={styles.photoTitle}>{form.avatarUrl ? 'Trocar foto' : 'Adicionar foto'}</Text>
                                <Text style={styles.photoHint}>Ver seu rosto ajuda as pessoas a confiar em você.</Text>
                            </View>
                            {uploading
                                ? <ActivityIndicator size="small" color={Palette.orangeDeep} />
                                : <AppIcon name="camera-outline" size={24} color={Palette.orangeDeep} />}
                        </TouchableOpacity>

                        <ProfileSection title="Sobre você" onTop={(y) => { sectionTops.current.about = y; }}>
                            <ProfileInput label="Nome completo" placeholder="Como você quer ser chamado" value={form.fullName} error={errors.fullName} onChangeText={change('fullName')} autoCapitalize="words" autoComplete="name" textContentType="name" />
                            <ProfileInput label="Ocupação" placeholder="Ex.: contador, professora" value={form.occupation} error={errors.occupation} onChangeText={change('occupation')} autoCapitalize="sentences" />
                            <ProfileInput label="Biografia" hint={form.bio ? `${form.bio.length}/500` : 'Opcional'} placeholder="Conte do que você gosta e o que faz um encontro ser especial." value={form.bio} onChangeText={change('bio')} multiline maxLength={500} />
                        </ProfileSection>

                        <ProfileSection title="O que você procura" onTop={(y) => { sectionTops.current.lookingFor = y; }}>
                            <View style={styles.options} accessibilityRole="radiogroup">
                                {LOOKING_FOR_OPTIONS.map((option) => {
                                    const selected = form.lookingFor === option.value;
                                    return (
                                        <TouchableOpacity
                                            key={option.value}
                                            onPress={() => change('lookingFor')(option.value)}
                                            accessibilityRole="radio"
                                            accessibilityState={{ checked: selected }}
                                            style={[styles.option, selected && styles.optionSelected, !!errors.lookingFor && styles.optionError]}
                                        >
                                            <AppIcon name={option.icon} size={22} color={selected ? Palette.orangeDeep : Palette.inkSoft} />
                                            <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{option.label}</Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                            {errors.lookingFor ? <Text style={styles.errorText} accessibilityRole="alert">{errors.lookingFor}</Text> : null}
                        </ProfileSection>

                        <ProfileSection title="Onde você mora" onTop={(y) => { sectionTops.current.location = y; }}>
                            <WellcomeField label="Cidade" error={errors.city}>
                                <TouchableOpacity
                                    style={styles.cityButton}
                                    onPress={() => setChoosingCity(true)}
                                    accessibilityRole="button"
                                    accessibilityLabel={form.city ? `Cidade: ${form.city}. Toque para alterar` : 'Escolher cidade'}
                                >
                                    <Text style={[styles.cityText, !form.city && styles.cityPlaceholder]} numberOfLines={1}>{form.city || 'Escolha sua cidade'}</Text>
                                    <AppIcon name="chevron-forward" size={18} color={Palette.muted} />
                                </TouchableOpacity>
                            </WellcomeField>
                            <ProfileInput label="Bairro" placeholder="Ex.: Pinheiros" value={form.neighborhood} error={errors.neighborhood} onChangeText={change('neighborhood')} autoCapitalize="words" />
                        </ProfileSection>

                        <ProfileSection title="Mais detalhes" onTop={(y) => { sectionTops.current.details = y; }}>
                            <ProfileInput label="WhatsApp ou telefone" hint="Opcional" placeholder="(11) 99999-9999" value={form.phoneNumber} error={errors.phoneNumber} onChangeText={(value) => change('phoneNumber')(formatProfilePhone(value))} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" />
                            <ChipListField label="Idiomas" options={LANGUAGE_OPTIONS} values={form.languages} onChange={change('languages')} placeholder="Ex.: japonês" />
                            <ChipListField label="Restrições alimentares" options={DIETARY_OPTIONS} values={form.dietaryRestrictions} onChange={change('dietaryRestrictions')} placeholder="Ex.: camarão" />
                        </ProfileSection>

                        <WellcomeButton label={saving ? 'Salvando...' : 'Salvar alterações'} loading={saving} disabled={saving || uploading} onPress={() => void saveProfile()} />
                    </KeyboardAwareScrollView>
                </SafeAreaView>
            </BrandSheet>
            <CityPicker
                visible={choosingCity}
                onClose={() => setChoosingCity(false)}
                onSelect={(city) => {
                    change('city')(city.name);
                    void rememberFeedCity(city.id);
                }}
                selectedName={form.city}
            />
        </View>
    );
}

function ProfileSection({ title, onTop, children }: { title: string; onTop: (y: number) => void; children: React.ReactNode }) {
    return (
        <View style={styles.card} onLayout={(event) => onTop(event.nativeEvent.layout.y)}>
            <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
            {children}
        </View>
    );
}

type ProfileInputProps = React.ComponentProps<typeof TextInput> & { label: string; hint?: string; error?: string };

function ProfileInput({ label, hint, error, multiline, style, ...props }: ProfileInputProps) {
    return (
        <WellcomeField label={label} hint={hint} error={error}>
            <TextInput
                accessibilityLabel={label}
                {...props}
                multiline={multiline}
                placeholderTextColor={Palette.placeholder}
                textAlignVertical={multiline ? 'top' : 'center'}
                style={[styles.input, multiline && styles.inputMultiline, style]}
            />
        </WellcomeField>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: Palette.paper },
    flex: { flex: 1 },
    loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
    loadingText: { fontSize: 14, color: Palette.inkSoft },
    content: { padding: Spacing.xl, paddingBottom: Spacing.xxxl, gap: Spacing.lg },
    photoButton: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
    avatar: { width: 84, height: 84, borderRadius: 42 },
    avatarPlaceholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: Palette.orangeSoft },
    photoTitle: { fontSize: 16, fontWeight: '800', color: Palette.orangeDeep },
    photoHint: { marginTop: 2, fontSize: 13, lineHeight: 18, color: Palette.inkSoft },
    card: {
        padding: Spacing.lg,
        paddingBottom: 0,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: Palette.lineSoft,
        backgroundColor: Palette.surface,
    },
    sectionTitle: { marginBottom: Spacing.lg, fontSize: 18, fontWeight: '800', color: Palette.ink },
    options: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.lg },
    option: {
        flex: 1,
        minHeight: 76,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        borderColor: Palette.line,
        backgroundColor: Palette.surface,
    },
    optionSelected: { borderColor: Palette.orangeDeep, backgroundColor: Palette.orangeSoft },
    optionError: { borderColor: Palette.danger },
    optionText: { fontSize: 13, fontWeight: '700', color: Palette.inkSoft },
    optionTextSelected: { fontWeight: '800', color: Palette.orangeDeep },
    errorText: { marginTop: -Spacing.sm, marginBottom: Spacing.lg, fontSize: 12, color: Palette.danger },
    cityButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.lg },
    cityText: { flex: 1, fontSize: 16, color: Palette.ink },
    cityPlaceholder: { color: Palette.placeholder },
    input: { minHeight: 48, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, fontSize: 16, color: Palette.ink },
    inputMultiline: { minHeight: 96 },
});
