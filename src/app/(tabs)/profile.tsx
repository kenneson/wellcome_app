import { withSignIn } from '@/features/auth/SignInPrompt';
import Screen from '@/features/profile/ProfileScreen';

export default withSignIn(Screen, {
    icon: 'person-outline',
    title: 'Seu perfil',
    body: 'Entre na sua conta para completar seu perfil e cuidar dos seus pagamentos.',
    returnTo: '/(tabs)/profile',
});
