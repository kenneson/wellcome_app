<template>
  <div class="space-y-8">
    <section>
      <FilterTabs v-model="filter" class="mb-5" :options="[{ value: 'OPEN', label: `Em aberto (${openCount})` }, { value: 'ALL', label: 'Todos' }]" />

      <ListState :loading="loading" :error="error" :empty="visible.length ? '' : filter === 'OPEN' ? 'Nenhum saque esperando.' : 'Nenhum saque foi pedido ainda.'" @retry="load">
        <ul class="grid items-start gap-4 lg:grid-cols-2">
          <li v-for="item in visible" :key="item.id" class="card p-5">
            <div class="flex items-start justify-between gap-3">
              <p class="min-w-0 break-words font-bold">{{ item.userName || 'Anfitrião sem nome' }}</p>
              <StatusBadge :tone="statuses[item.status]?.tone ?? 'neutral'">{{ statuses[item.status]?.label ?? item.status }}</StatusBadge>
            </div>
            <p class="mt-2 text-3xl font-extrabold tracking-tight">{{ formatMoney(item.amount) }}</p>

            <dl class="mt-4 space-y-3 rounded-2xl bg-paper p-4">
              <div>
                <dt class="text-sm text-muted">Chave Pix{{ item.pixKeyType ? ` (${pixTypes[item.pixKeyType] ?? item.pixKeyType})` : '' }}</dt>
                <dd class="break-all font-semibold">{{ item.pixKey }}</dd>
              </div>
              <div>
                <dt class="text-sm text-muted">Pedido em</dt>
                <dd class="font-semibold">{{ formatDateTime(item.createdAt) }}</dd>
              </div>
              <div v-if="item.providerEndToEndId">
                <dt class="text-sm text-muted">Comprovante Pix</dt>
                <dd class="break-all font-semibold">{{ item.providerEndToEndId }}</dd>
              </div>
            </dl>

            <p v-if="item.failureReason" class="mt-3 text-danger">{{ item.failureReason }}</p>

            <button v-if="item.status === 'PENDING'" type="button" class="btn btn-primary mt-4 w-full" :disabled="Boolean(busyId)" @click="approve(item)">
              {{ busyId === item.id ? 'Enviando...' : 'Aprovar e enviar Pix' }}
            </button>
            <button v-else-if="item.status === 'PROCESSING'" type="button" class="btn btn-secondary mt-4 w-full" :disabled="Boolean(busyId)" @click="reconcile(item)">
              <AppIcon name="refresh" class="h-5 w-5" />
              {{ busyId === item.id ? 'Consultando...' : 'Consultar no Asaas' }}
            </button>
          </li>
        </ul>
      </ListState>
    </section>

    <section class="card p-5">
      <div class="flex items-start gap-3">
        <AppIcon name="scale" class="mt-0.5 h-6 w-6 shrink-0 text-orange-deep" />
        <div class="min-w-0 flex-1">
          <h2 class="text-lg font-bold">Conferência das carteiras</h2>
          <p class="text-ink-soft">Compara o saldo de cada anfitrião com os pagamentos dele. O servidor também faz isso sozinho.</p>
        </div>
      </div>

      <div v-if="report" class="mt-4 rounded-2xl bg-paper p-4">
        <p class="font-bold" :class="reportIssues ? 'text-danger' : 'text-green'">
          {{ reportIssues ? `${reportIssues} ${reportIssues === 1 ? 'ponto' : 'pontos'} para verificar` : 'Todos os saldos batem' }}
        </p>
        <p class="text-sm text-muted">Última conferência em {{ formatDateTime(report.finishedAt) }}</p>
        <ul v-if="reportIssues" class="mt-3 space-y-3">
          <li v-for="violation in report.violations" :key="`${violation.kind}-${violation.userId}`">
            <p class="font-semibold">{{ violation.kind === 'pending_balance_mismatch' ? 'Saldo retido diferente dos pagamentos' : 'Saldo diferente do extrato' }}</p>
            <p>Está {{ formatMoney(violation.actual) }}, deveria ser {{ formatMoney(violation.expected) }}</p>
            <p class="break-all text-sm text-muted">Conta {{ violation.userId }}</p>
          </li>
          <li v-if="report.stalledReleases">{{ report.stalledReleases }} pagamento(s) retido(s) além do prazo</li>
          <li v-if="report.releaseFailures">{{ report.releaseFailures }} liberação(ões) de saldo com falha</li>
        </ul>
      </div>
      <p v-else-if="reportError" class="mt-4 text-danger">{{ reportError }}</p>

      <button type="button" class="btn btn-secondary mt-4 w-full sm:w-auto" :disabled="checking" @click="runCheck">
        <AppIcon name="refresh" class="h-5 w-5" />
        {{ checking ? 'Conferindo...' : 'Conferir agora' }}
      </button>
    </section>
  </div>
</template>

<script setup lang="ts">
import { adminRequest } from '../../lib/admin-api';
import type { BadgeTone } from '../../components/StatusBadge.vue';

definePageMeta({ middleware: ['admin-auth'], title: 'Saques Pix' });
useHead({ title: 'Saques Pix | Painel Wellcome' });

interface Withdrawal {
  id: string;
  userName: string | null;
  amount: number;
  status: string;
  pixKey: string;
  pixKeyType: string | null;
  providerEndToEndId: string | null;
  failureReason: string | null;
  createdAt: string;
}

interface SettlementReport {
  finishedAt: string;
  releaseFailures: number;
  stalledReleases: number;
  violations: { userId: string; kind: string; actual: number; expected: number }[];
}

const statuses: Record<string, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Pendente', tone: 'waiting' },
  PROCESSING: { label: 'Em processamento', tone: 'progress' },
  COMPLETED: { label: 'Pago', tone: 'done' },
  FAILED: { label: 'Falhou', tone: 'failed' },
};
const pixTypes: Record<string, string> = { CPF: 'CPF', CNPJ: 'CNPJ', EMAIL: 'e-mail', PHONE: 'telefone', EVP: 'aleatória' };

const { ask } = useActionDialog();
const { success, failure } = useToast();
const { refresh: refreshOverview } = useOverview();

const withdrawals = ref<Withdrawal[]>([]);
const loading = ref(true);
const error = ref('');
const busyId = ref('');
const filter = ref('OPEN');
const report = ref<SettlementReport | null>(null);
const reportError = ref('');
const checking = ref(false);

const isOpen = (item: Withdrawal) => item.status === 'PENDING' || item.status === 'PROCESSING';
const openCount = computed(() => withdrawals.value.filter(isOpen).length);
const visible = computed(() => (filter.value === 'ALL' ? withdrawals.value : withdrawals.value.filter(isOpen)));
const reportIssues = computed(() => (report.value
  ? report.value.violations.length + report.value.stalledReleases + report.value.releaseFailures
  : 0));

async function fetchWithdrawals() {
  withdrawals.value = await adminRequest<Withdrawal[]>('/admin/withdrawals', {}, 'Não foi possível carregar os saques.');
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    await fetchWithdrawals();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Não foi possível carregar os saques.';
  } finally {
    loading.value = false;
  }
}

async function runAction(item: Withdrawal, action: () => Promise<string>) {
  busyId.value = item.id;
  try {
    success(await action());
  } catch (err) {
    failure(err);
  }
  // A refused transfer also changes the withdrawal, so read the list again either way.
  await Promise.all([fetchWithdrawals().catch(failure), refreshOverview()]);
  busyId.value = '';
}

async function approve(item: Withdrawal) {
  const answer = await ask({
    title: `Enviar ${formatMoney(item.amount)}?`,
    message: `O valor sai da conta Asaas para a chave Pix ${item.pixKey}, de ${item.userName || 'anfitrião sem nome'}. Não dá para desfazer.`,
    confirmLabel: 'Enviar Pix',
  });
  if (answer === null) return;

  await runAction(item, async () => {
    const result = await adminRequest<Withdrawal>(`/admin/withdrawals/${item.id}/approve`, { method: 'POST' }, 'Não foi possível aprovar o saque.');
    return result.status === 'COMPLETED'
      ? 'Pix enviado.'
      : 'O Asaas recebeu a transferência e ainda está processando. Consulte antes de qualquer nova ação.';
  });
}

async function reconcile(item: Withdrawal) {
  await runAction(item, async () => {
    const result = await adminRequest<Withdrawal>(`/admin/withdrawals/${item.id}/reconcile`, { method: 'POST' }, 'Não foi possível consultar o saque.');
    if (result.status === 'COMPLETED') return 'O Asaas confirmou a transferência.';
    if (result.status === 'FAILED') return 'A transferência falhou e o saldo voltou para o anfitrião.';
    return 'A transferência continua em processamento.';
  });
}

async function fetchReport() {
  try {
    report.value = (await adminRequest('/admin/finance/reconciliation', {}, 'Não foi possível carregar a conferência.')).report;
  } catch (err) {
    reportError.value = err instanceof Error ? err.message : 'Não foi possível carregar a conferência.';
  }
}

async function runCheck() {
  checking.value = true;
  try {
    report.value = (await adminRequest('/admin/finance/reconciliation/run', { method: 'POST' }, 'Não foi possível conferir agora.')).report;
    success('Conferência concluída.');
  } catch (err) {
    failure(err);
  } finally {
    checking.value = false;
  }
}

onMounted(() => {
  load();
  fetchReport();
});
</script>
