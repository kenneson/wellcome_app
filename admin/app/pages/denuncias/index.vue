<template>
  <div>
    <FilterTabs v-model="filter" class="mb-5" :options="[{ value: 'PENDING', label: `Pendentes (${pendingCount})` }, { value: 'ALL', label: 'Todas' }]" />

    <ListState :loading="loading" :error="error" :empty="visible.length ? '' : filter === 'PENDING' ? 'Nenhuma denúncia para analisar.' : 'Nenhuma denúncia foi recebida ainda.'" @retry="load">
      <ul class="grid items-start gap-4 lg:grid-cols-2">
        <li v-for="report in visible" :key="report.id" class="card p-5">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-sm text-muted">{{ targets[report.targetType] ?? report.targetType }}</p>
              <p class="break-words text-lg font-bold leading-snug">{{ report.targetLabel || 'Sem descrição' }}</p>
              <p v-if="report.targetDetail" class="break-words text-ink-soft">{{ report.targetDetail }}</p>
            </div>
            <StatusBadge :tone="statuses[report.status]?.tone ?? 'neutral'">{{ statuses[report.status]?.label ?? report.status }}</StatusBadge>
          </div>

          <div class="mt-4 rounded-2xl bg-paper p-4">
            <p class="font-bold text-danger">{{ reasons[report.reason] ?? report.reason }}</p>
            <p v-if="report.details" class="mt-1 whitespace-pre-line break-words">{{ report.details }}</p>
            <p class="mt-2 text-sm text-muted">{{ report.reporterName || 'Conta sem nome' }}, em {{ formatDateTime(report.createdAt) }}</p>
          </div>

          <div v-if="report.status === 'PENDING'" class="mt-4 grid grid-cols-2 gap-3">
            <button type="button" class="btn btn-secondary" :disabled="Boolean(busyId)" @click="resolve(report, 'DISMISSED')">Descartar</button>
            <button type="button" class="btn btn-primary" :disabled="Boolean(busyId)" @click="resolve(report, 'RESOLVED')">{{ busyId === report.id ? 'Salvando...' : 'Resolver' }}</button>
            <button v-if="removalLabel(report)" type="button" class="btn btn-danger col-span-2" :disabled="Boolean(busyId)" @click="removeContent(report)">{{ removalLabel(report) }}</button>
          </div>

          <div v-if="report.author" class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p class="min-w-0 break-words">
              <span class="font-semibold">{{ report.author.fullName || 'Conta sem nome' }}</span>
              <span v-if="report.author.suspendedAt" class="block text-sm font-semibold text-danger">Conta suspensa</span>
            </p>
            <button type="button" class="btn" :class="report.author.suspendedAt ? 'btn-secondary' : 'btn-danger'" :disabled="Boolean(busyId)" @click="toggleSuspension(report)">
              {{ report.author.suspendedAt ? 'Reativar conta' : 'Suspender conta' }}
            </button>
          </div>
        </li>
      </ul>
    </ListState>
  </div>
</template>

<script setup lang="ts">
import { adminRequest } from '../../lib/admin-api';
import type { BadgeTone } from '../../components/StatusBadge.vue';

definePageMeta({ middleware: ['admin-auth'], title: 'Denúncias' });
useHead({ title: 'Denúncias | Painel Wellcome' });

interface Report {
  id: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  targetDetail: string;
  reason: string;
  details: string | null;
  status: string;
  reporterName: string | null;
  createdAt: string;
  author: { id: string; fullName: string | null; suspendedAt: string | null } | null;
}

const statuses: Record<string, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Pendente', tone: 'waiting' },
  RESOLVED: { label: 'Resolvida', tone: 'done' },
  DISMISSED: { label: 'Descartada', tone: 'neutral' },
};
const targets: Record<string, string> = { EVENT: 'Evento', USER: 'Usuário', REVIEW: 'Avaliação', MESSAGE: 'Mensagem' };
const reasons: Record<string, string> = {
  SPAM: 'Spam',
  HARASSMENT: 'Assédio',
  INAPPROPRIATE_CONTENT: 'Conteúdo impróprio',
  SCAM: 'Golpe',
  VIOLENCE: 'Violência',
  OTHER: 'Outro motivo',
};

const { ask } = useActionDialog();
const { success, failure } = useToast();
const { refresh: refreshOverview } = useOverview();

const reports = ref<Report[]>([]);
const loading = ref(true);
const error = ref('');
const busyId = ref('');
const filter = ref('PENDING');

const pendingCount = computed(() => reports.value.filter((report) => report.status === 'PENDING').length);
const visible = computed(() => (filter.value === 'ALL' ? reports.value : reports.value.filter((report) => report.status === 'PENDING')));

async function fetchReports() {
  reports.value = await adminRequest<Report[]>('/admin/reports', {}, 'Não foi possível carregar as denúncias.');
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    await fetchReports();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Não foi possível carregar as denúncias.';
  } finally {
    loading.value = false;
  }
}

async function runAction(report: Report, message: string, action: () => Promise<unknown>) {
  busyId.value = report.id;
  try {
    await action();
    success(message);
  } catch (err) {
    failure(err);
  }
  await Promise.all([fetchReports().catch(failure), refreshOverview()]);
  busyId.value = '';
}

function removalLabel(report: Report) {
  if (report.targetType === 'EVENT' && report.author) return 'Cancelar evento';
  if (report.targetType === 'REVIEW' && report.author) return 'Remover avaliação';
  return '';
}

async function removeContent(report: Report) {
  if (report.targetType === 'REVIEW') {
    const answer = await ask({
      title: 'Remover esta avaliação?',
      message: 'Ela some do app. Não dá para desfazer.',
      confirmLabel: 'Remover avaliação',
      danger: true,
    });
    if (answer === null) return;
    await runAction(report, 'Avaliação removida.', () => adminRequest(`/admin/reviews/${report.targetId}`, { method: 'DELETE' }));
    return;
  }

  const reason = await ask({
    title: 'Cancelar este evento?',
    message: 'Os convidados recebem o dinheiro de volta e a multa de cancelamento do anfitrião também se aplica. Não dá para desfazer.',
    confirmLabel: 'Cancelar evento',
    danger: true,
    reasonLabel: 'Motivo do cancelamento',
  });
  if (reason === null) return;
  await runAction(report, 'Evento cancelado.', () => adminRequest(`/admin/events/${report.targetId}/remove`, { method: 'POST', body: JSON.stringify({ reason }) }));
}

async function toggleSuspension(report: Report) {
  if (!report.author) return;
  const { id, fullName, suspendedAt } = report.author;

  if (suspendedAt) {
    const answer = await ask({
      title: 'Reativar esta conta?',
      message: `${fullName || 'A pessoa'} volta a usar o app.`,
      confirmLabel: 'Reativar conta',
    });
    if (answer === null) return;
    await runAction(report, 'Conta reativada.', () => adminRequest(`/admin/users/${id}/reactivate`, { method: 'POST', body: '{}' }));
    return;
  }

  const reason = await ask({
    title: 'Suspender esta conta?',
    message: `${fullName || 'A pessoa'} não poderá usar o app, e os eventos dela saem da busca. Os eventos já marcados continuam até serem cancelados.`,
    confirmLabel: 'Suspender conta',
    danger: true,
    reasonLabel: 'Motivo da suspensão',
  });
  if (reason === null) return;
  await runAction(report, 'Conta suspensa.', () => adminRequest(`/admin/users/${id}/suspend`, { method: 'POST', body: JSON.stringify({ reason }) }));
}

async function resolve(report: Report, status: 'RESOLVED' | 'DISMISSED') {
  const resolving = status === 'RESOLVED';
  const answer = await ask({
    title: resolving ? 'Marcar como resolvida?' : 'Descartar esta denúncia?',
    message: resolving
      ? 'Use quando você já tomou a medida necessária. Isso não remove o conteúdo nem suspende a conta.'
      : 'Use quando não há nada de errado com o conteúdo.',
    confirmLabel: resolving ? 'Marcar como resolvida' : 'Descartar',
  });
  if (answer === null) return;
  await runAction(report, resolving ? 'Denúncia resolvida.' : 'Denúncia descartada.', () => adminRequest(`/admin/reports/${report.id}/resolve`, { method: 'POST', body: JSON.stringify({ status }) }));
}

onMounted(load);
</script>
