<template>
  <div class="min-h-screen bg-slate-950 flex items-center justify-center px-6">
    <div class="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl p-8">
      <div class="mb-8">
        <p class="text-xs uppercase tracking-[0.25em] text-emerald-400/80 mb-3">Wellcome Admin</p>
        <h1 class="text-3xl font-bold text-white">Entrar no painel</h1>
        <p class="text-slate-400 mt-2">Use sua conta autorizada para acessar saques e verificacoes KYC.</p>
      </div>

      <form v-if="step === 'code'" class="space-y-4" @submit.prevent="handleCode">
        <div v-if="enrollment" class="space-y-3 text-sm text-slate-300">
          <p>Primeiro acesso com verificação em duas etapas. Leia o código abaixo com um aplicativo autenticador, como Google Authenticator ou 1Password.</p>
          <img :src="enrollment.qrCode" alt="Código QR para o aplicativo autenticador" class="bg-white rounded-xl p-3 mx-auto w-48 h-48" />
          <p class="break-all">Se não conseguir ler, digite esta chave: <code class="text-emerald-400">{{ enrollment.secret }}</code></p>
        </div>
        <div>
          <label for="code" class="block text-sm text-slate-300 mb-2">Código de 6 dígitos</label>
          <input
            id="code"
            v-model="code"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="6"
            pattern="[0-9]{6}"
            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-white tracking-[0.4em] outline-none focus:border-emerald-500"
            required
          />
        </div>

        <p v-if="error" class="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
          {{ error }}
        </p>

        <button
          type="submit"
          :disabled="loading"
          class="w-full bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white font-medium py-3 rounded-xl transition-colors"
        >
          {{ loading ? 'Conferindo...' : 'Confirmar' }}
        </button>
      </form>

      <form v-else class="space-y-4" @submit.prevent="handleLogin">
        <div>
          <label class="block text-sm text-slate-300 mb-2">E-mail</label>
          <input
            v-model="email"
            type="email"
            autocomplete="email"
            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:border-emerald-500"
            placeholder="admin@wellcome.app"
            required
          />
        </div>

        <div>
          <label class="block text-sm text-slate-300 mb-2">Senha</label>
          <input
            v-model="password"
            type="password"
            autocomplete="current-password"
            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:border-emerald-500"
            placeholder="Sua senha"
            required
          />
        </div>

        <p v-if="error" class="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
          {{ error }}
        </p>

        <button
          type="submit"
          :disabled="loading"
          class="w-full bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white font-medium py-3 rounded-xl transition-colors"
        >
          <span v-if="loading">Entrando...</span>
          <span v-else>Entrar</span>
        </button>
      </form>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { ensureAdminSession } from '../lib/admin-api';
import { useAdminSupabase } from '../lib/supabase';

definePageMeta({
  layout: false,
});

useHead({
  title: 'Login | Wellcome Admin',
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
    error.value = err instanceof Error ? err.message : 'Nao foi possivel entrar.';
  } finally {
    loading.value = false;
  }
}
</script>
