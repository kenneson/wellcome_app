import { withSignIn } from '@/features/auth/SignInPrompt';
import Screen from '@/features/host-events/HostEventsScreen';

export default withSignIn(Screen, {
    icon: 'calendar',
    title: 'Seja anfitrião',
    body: 'Entre na sua conta para criar encontros, receber inscrições e acompanhar cada evento.',
    returnTo: '/(tabs)/host-events',
});
