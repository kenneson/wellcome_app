<template>
  <div class="flex min-h-dvh flex-col bg-orange sm:items-center sm:justify-center sm:px-6">
    <div class="flex items-center gap-3 px-6 pb-8 pt-[calc(2.5rem+env(safe-area-inset-top))]">
      <img src="/logo-mark.svg" alt="" class="h-11 w-11" />
      <span class="text-3xl font-extrabold tracking-tight text-white">Wellcome</span>
    </div>
    <div class="flex-1 rounded-t-sheet bg-paper px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-8 sm:w-full sm:max-w-md sm:flex-none sm:rounded-sheet sm:p-8">
      <div class="mb-8">
        <h1 class="text-3xl font-extrabold tracking-tight">Entrar no painel</h1>
        <p class="mt-2 text-ink-soft">Só contas de administrador têm acesso.</p>
      </div>

      <form v-if="step === 'code'" class="space-y-4" @submit.prevent="handleCode">
        <div v-if="enrollment" class="space-y-3 text-ink-soft">
          <p>Primeiro acesso com verificação em duas etapas. Leia o código abaixo com um aplicativo autenticador, como Google Authenticator ou 1Password.</p>
          <img :src="enrollment.qrCode" alt="Código QR para o aplicativo autenticador" class="rounded-2xl border border-line bg-white p-3 mx-auto w-48 h-48" />
          <p class="break-all">Se não conseguir ler, digite esta chave: <code class="font-semibold text-ink">{{ enrollment.secret }}</code></p>
        </div>
        <div>
          <label for="code" class="block mb-2 font-semibold">Código de 6 dígitos</label>
          <input
            id="code"
            v-model="code"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="6"
            pattern="[0-9]{6}"
            class="field text-xl font-semibold tracking-[0.4em]"
            required
          />
        </div>

        <p v-if="error" class="rounded-2xl border border-danger-line bg-danger-soft px-4 py-3 font-medium text-danger" role="alert">
          {{ error }}
        </p>

        <button
          type="submit"
          :disabled="loading"
          class="btn btn-primary w-full"
        >
          {{ loading ? 'Conferindo...' : 'Confirmar' }}
        </button>
      </form>

      <form v-else class="space-y-4" @submit.prevent="handleLogin">
        <button
          type="button"
          :disabled="loading"
          class="btn btn-secondary w-full"
          @click="handleGoogle"
        >
          <svg viewBox="0 0 48 48" class="w-5 h-5" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
          Entrar com Google
        </button>

        <div class="flex items-center gap-3 text-sm text-muted">
          <span class="h-px flex-1 bg-line" />
          ou com e-mail e senha
          <span class="h-px flex-1 bg-line" />
        </div>

        <div>
          <label for="email" class="block mb-2 font-semibold">E-mail</label>
          <input
            id="email"
            v-model="email"
            type="email"
            autocomplete="email"
            class="field"
            placeholder="admin@wellcome.app"
            required
          />
        </div>

        <div>
          <label for="password" class="block mb-2 font-semibold">Senha</label>
          <input
            id="password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            class="field"
            placeholder="Sua senha"
            required
          />
        </div>

        <p v-if="error" class="rounded-2xl border border-danger-line bg-danger-soft px-4 py-3 font-medium text-danger" role="alert">
          {{ error }}
        </p>

        <button
          type="submit"
          :disabled="loading"
          class="btn btn-primary w-full"
        >
          <span v-if="loading">Entrando...</span>
          <span v-else>Entrar</span>
        </button>
      </form>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { ensureAdminSession, hasSecondFactor, isAdminAccount } from '../lib/admin-api';
import { useAdminSupabase } from '../lib/supabase';

definePageMeta({
  layout: false,
});

useHead({
  title: 'Entrar | Painel Wellcome',
});

const email = ref('');
const password = ref('');
const loading = ref(false);
const step = ref('password');
const code = ref('');
const factorId = ref('');
const enrollment = ref(null);
const error = ref('');

const router = useRouter();
const supabase = useAdminSupabase();

async function startSecondFactor() {
  // Any app user can sign in with Google, so refuse them before asking to set up an authenticator.
  if (!await isAdminAccount()) {
    const { data: { session } } = await supabase.auth.getSession();
    await supabase.auth.signOut({ scope: 'local' });
    throw new Error(`A conta ${session?.user.email ?? 'usada'} não possui permissão de administrador. Entre com outra conta.`);
  }

  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  if (listError) throw listError;

  const verified = factors.totp[0];
  if (verified) {
    factorId.value = verified.id;
  } else {
    // A setup that was left halfway cannot be shown again, so start over.
    for (const factor of factors.all.filter((item) => item.status === 'unverified')) {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
    const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Painel Wellcome' });
    if (enrollError) throw enrollError;
    factorId.value = data.id;
    enrollment.value = { qrCode: data.totp.qr_code, secret: data.totp.secret };
  }
  step.value = 'code';
}

async function handleCode() {
  if (loading.value) return;

  loading.value = true;
  error.value = '';

  try {
    const { error: codeError } = await supabase.auth.mfa.challengeAndVerify({ factorId: factorId.value, code: code.value });
    if (codeError) throw new Error('Código incorreto ou vencido. Tente o próximo código do aplicativo.');

    if (!await ensureAdminSession()) {
      await supabase.auth.signOut();
      step.value = 'password';
      enrollment.value = null;
      code.value = '';
      throw new Error('Sua conta não possui permissão de administrador.');
    }

    await router.push('/');
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Não foi possível entrar.';
  } finally {
    loading.value = false;
  }
}

async function handleGoogle() {
  if (loading.value) return;

  loading.value = true;
  error.value = '';

  const { error: googleError } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/login`,
      queryParams: { prompt: 'select_account' },
    },
  });

  if (googleError) {
    error.value = 'Não foi possível abrir o Google. Tente de novo.';
    loading.value = false;
  }
}

// Coming back from Google, or reopening the panel before giving the code.
onMounted(async () => {
  const returnedError = new URLSearchParams(window.location.search).get('error_description');
  loading.value = true;

  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (session && await hasSecondFactor() && await ensureAdminSession()) {
      await router.push('/');
    } else if (session) {
      await startSecondFactor();
    } else if (returnedError) {
      error.value = 'O login com Google não foi concluído. Tente de novo.';
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Não foi possível entrar.';
  } finally {
    loading.value = false;
  }
});

async function handleLogin() {
  if (loading.value) return;

  loading.value = true;
  error.value = '';

  try {
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.value,
      password: password.value,
    });

    if (signInError) {
      throw signInError;
    }

    await startSecondFactor();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Não foi possível entrar.';
  } finally {
    loading.value = false;
  }
}
</script>
