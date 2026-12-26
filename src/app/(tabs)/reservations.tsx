import { withSignIn } from '@/features/auth/SignInPrompt';
import Screen from '@/features/reservations/ReservationsScreen';

export default withSignIn(Screen, {
    icon: 'ticket',
    title: 'Suas reservas',
    body: 'Entre na sua conta para acompanhar inscrições, pagamentos e ingressos.',
    returnTo: '/(tabs)/reservations',
});
