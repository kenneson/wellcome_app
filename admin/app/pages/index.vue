<template>
  <div class="space-y-8">
    <section>
      <h2 class="mb-3 text-lg font-bold">Para resolver</h2>
      <ListState :loading="!overview && !overviewError" :error="overview ? '' : overviewError" @retry="refresh">
        <div class="grid gap-3 lg:grid-cols-3">
          <NuxtLink
            v-for="queue in queues"
            :key="queue.to"
            :to="queue.to"
            class="card flex flex-wrap items-center gap-4 p-4 transition-colors hover:border-orange lg:flex-col lg:flex-nowrap lg:items-start lg:p-5"
          >
            <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full" :class="queue.count ? 'bg-orange-soft text-orange-deep' : 'bg-green-soft text-green'">
              <AppIcon :name="queue.count ? queue.icon : 'check'" class="h-6 w-6" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-lg font-bold leading-snug">{{ queue.title }}</span>
              <span class="block text-ink-soft">{{ queue.detail }}</span>
            </span>
            <span v-if="queue.count" class="btn btn-primary w-full">Resolver</span>
            <span v-else class="flex items-center gap-1 whitespace-nowrap font-bold text-orange-deep lg:min-h-12">
              Abrir
              <AppIcon name="chevron" class="h-5 w-5" />
            </span>
          </NuxtLink>
        </div>
      </ListState>
    </section>

    <section class="md:hidden">
      <h2 class="mb-3 text-lg font-bold">Consultar</h2>
      <div class="grid grid-cols-2 gap-3">
        <NuxtLink v-for="item in directories" :key="item.to" :to="item.to" class="card flex flex-col items-start gap-3 p-4">
          <span class="flex h-12 w-12 items-center justify-center rounded-full bg-orange-soft text-orange-deep">
            <AppIcon :name="item.icon" class="h-6 w-6" />
          </span>
          <span class="flex w-full items-center justify-between text-lg font-bold">
            {{ item.label }}
            <AppIcon name="chevron" class="h-5 w-5 text-orange-deep" />
          </span>
        </NuxtLink>
      </div>
    </section>

    <section>
      <h2 class="mb-3 text-lg font-bold">Números da Wellcome</h2>
      <ListState :loading="!totals && !financeError" :error="financeError" @retry="fetchFinance">
        <dl v-if="totals" class="card divide-y divide-line lg:grid lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          <div class="p-5">
            <dt class="text-ink-soft">Contas criadas</dt>
            <dd class="mt-1 text-3xl font-extrabold tracking-tight">{{ overview?.totalUsers ?? '-' }}</dd>
          </div>
          <div class="p-5">
            <dt class="text-ink-soft">Pago pelos convidados</dt>
            <dd class="mt-1 text-3xl font-extrabold tracking-tight">{{ formatMoney(totals.grossRetained) }}</dd>
            <dd class="mt-1 text-sm text-muted">Já sem os reembolsos</dd>
          </div>
          <div class="p-5">
            <dt class="text-ink-soft">Ganho da Wellcome</dt>
            <dd class="mt-1 text-3xl font-extrabold tracking-tight">{{ formatMoney(totals.realizedPlatformMargin) }}</dd>
            <dd class="mt-1 text-sm text-muted">Taxas menos reembolsos e custo do pagamento</dd>
          </div>
        </dl>
        <p v-if="paymentCount >= PAYMENT_LIMIT" class="mt-2 text-sm text-muted">Valores dos {{ PAYMENT_LIMIT }} pagamentos mais recentes.</p>
      </ListState>
    </section>
  </div>
</template>

<script setup lang="ts">
import { adminRequest } from '../lib/admin-api';
import type { IconName } from '../components/AppIcon.vue';

definePageMeta({ middleware: ['admin-auth'], title: 'Início' });
useHead({ title: 'Início | Painel Wellcome' });

/** The most the API returns in one call. */
const PAYMENT_LIMIT = 500;

const { overview, error: overviewError, refresh } = useOverview();
const totals = ref<{ grossRetained: number; realizedPlatformMargin: number } | null>(null);
const paymentCount = ref(0);
const financeError = ref('');

/** On a computer these are in the side menu. */
const directories: { to: string; icon: IconName; label: string }[] = [
  { to: '/usuarios', icon: 'users', label: 'Usuários' },
  { to: '/eventos', icon: 'calendar', label: 'Eventos' },
];

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const queues = computed<{ to: string; icon: IconName; count: number; title: string; detail: string }[]>(() => {
  if (!overview.value) return [];
  const { pendingWithdrawals, processingWithdrawals, pendingKyc, pendingReports } = overview.value;
  return [
    {
      to: '/financeiro',
      icon: 'wallet',
      count: pendingWithdrawals + processingWithdrawals,
      title: pendingWithdrawals ? plural(pendingWithdrawals, 'saque para aprovar', 'saques para aprovar') : 'Saques Pix',
      detail: processingWithdrawals ? `${processingWithdrawals} em processamento no Asaas` : pendingWithdrawals ? 'O anfitrião espera o Pix' : 'Nenhum saque esperando',
    },
    {
      to: '/kyc',
      icon: 'identity',
      count: pendingKyc,
      title: pendingKyc ? plural(pendingKyc, 'identidade para conferir', 'identidades para conferir') : 'Identidades',
      detail: pendingKyc ? 'Compare o documento com a selfie' : 'Nenhuma verificação esperando',
    },
    {
      to: '/denuncias',
      icon: 'flag',
      count: pendingReports,
      title: pendingReports ? plural(pendingReports, 'denúncia para analisar', 'denúncias para analisar') : 'Denúncias',
      detail: pendingReports ? 'Enviadas por usuários do app' : 'Nenhuma denúncia esperando',
    },
  ];
});

async function fetchFinance() {
  financeError.value = '';
  try {
    const result = await adminRequest(`/admin/finance/payments?limit=${PAYMENT_LIMIT}`, {}, 'Não foi possível carregar os valores.');
    totals.value = result.totals;
    paymentCount.value = result.payments.length;
  } catch (err) {
    financeError.value = err instanceof Error ? err.message : 'Não foi possível carregar os valores.';
  }
}

onMounted(() => {
  refresh();
  fetchFinance();
});
</script>
