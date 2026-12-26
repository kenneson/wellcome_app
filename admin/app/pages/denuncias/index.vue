<template>
  <div>
    <div class="mb-8 flex justify-between items-end">
      <div>
        <h2 class="text-3xl font-bold text-white tracking-tight">Denúncias</h2>
        <p class="text-slate-400 mt-1">Modere conteúdo denunciado por usuários.</p>
      </div>
      <div class="flex gap-3">
        <button
          @click="filterStatus = 'PENDING'"
          :class="filterStatus === 'PENDING' ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' : 'bg-slate-800 text-slate-400 border-slate-700'"
          class="px-4 py-2 rounded-xl text-sm font-medium border transition-all hover:bg-slate-700"
        >
          Pendentes ({{ pendingCount }})
        </button>
        <button
          @click="filterStatus = 'ALL'"
          :class="filterStatus === 'ALL' ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30' : 'bg-slate-800 text-slate-400 border-slate-700'"
          class="px-4 py-2 rounded-xl text-sm font-medium border transition-all hover:bg-slate-700"
        >
          Todas
        </button>
      </div>
    </div>

    <div v-if="loading" class="text-slate-400">Carregando denúncias...</div>
    <div v-else-if="error" class="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl">
      {{ error }}
    </div>

    <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div
        v-for="report in filteredReports"
        :key="report.id"
        class="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl"
      >
        <div class="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="text-xs font-medium px-2.5 py-1 rounded-full border bg-slate-500/10 text-slate-300 border-slate-500/20">
              {{ targetLabel(report.targetType) }}
            </span>
            <span class="text-xs font-medium px-2.5 py-1 rounded-full border bg-red-500/10 text-red-400 border-red-500/20">
              {{ reasonLabel(report.reason) }}
            </span>
          </div>
          <span
            :class="{
              'bg-yellow-500/10 text-yellow-500 border-yellow-500/20': report.status === 'PENDING',
              'bg-emerald-500/10 text-emerald-500 border-emerald-500/20': report.status === 'RESOLVED',
              'bg-slate-500/10 text-slate-400 border-slate-500/20': report.status === 'DISMISSED',
            }"
            class="text-xs font-medium px-2.5 py-1 rounded-full border"
          >
            {{ statusLabel(report.status) }}
          </span>
        </div>

        <div class="p-6">
          <div class="mb-4">
            <p class="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">
              {{ targetLabel(report.targetType) }} denunciado
            </p>
            <p class="text-base font-semibold text-white">{{ report.targetLabel || '—' }}</p>
            <p v-if="report.targetDetail" class="text-sm text-slate-400">{{ report.targetDetail }}</p>
          </div>

          <div v-if="report.details" class="bg-slate-800/40 rounded-lg p-3 mb-4">
            <p class="text-xs text-slate-500 mb-1">Descrição do denunciante</p>
            <p class="text-sm text-slate-300">{{ report.details }}</p>
          </div>

          <div class="text-xs text-slate-500 space-y-1 mb-4">
            <div>Denunciado por: <span class="text-slate-300">{{ report.reporterName || '(sem nome)' }}</span></div>
            <div>Recebida: {{ new Date(report.createdAt).toLocaleString('pt-BR') }}</div>
            <div class="font-mono text-slate-600">Alvo ID: {{ report.targetId }}</div>
          </div>

          <div v-if="report.author" class="flex items-center justify-between gap-3 bg-slate-800/40 rounded-lg p-3 mb-4">
            <p class="text-sm text-slate-300">
              {{ report.author.fullName || 'Conta sem nome' }}
              <span v-if="report.author.suspendedAt" class="text-red-400 font-medium">está suspensa</span>
            </p>
            <button
              @click="toggleSuspension(report)"
              :disabled="processingId === report.id"
              class="text-sm font-medium px-4 py-2 rounded-xl border border-slate-600 text-slate-200 hover:bg-slate-700 disabled:opacity-50"
            >
              {{ report.author.suspendedAt ? 'Reativar conta' : 'Suspender conta' }}
            </button>
          </div>

          <div v-if="report.status === 'PENDING'" class="flex gap-3">
            <button
              @click="resolve(report.id, 'RESOLVED')"
              :disabled="processingId === report.id"
              class="flex-1 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-all shadow-lg shadow-emerald-500/20"
            >
              <span v-if="processingId === report.id">Processando...</span>
              <span v-else>Resolver</span>
            </button>
            <button
              v-if="removalLabel(report)"
              @click="removeContent(report)"
              :disabled="processingId === report.id"
              class="flex-1 bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 disabled:opacity-50 text-red-300 text-sm font-medium px-4 py-2.5 rounded-xl transition-all"
            >
              {{ removalLabel(report) }}
            </button>
            <button
              @click="resolve(report.id, 'DISMISSED')"
              :disabled="processingId === report.id"
              class="flex-1 bg-slate-700/40 hover:bg-slate-700 border border-slate-600 disabled:opacity-50 text-slate-300 text-sm font-medium px-4 py-2.5 rounded-xl transition-all"
            >
              <span v-if="processingId === report.id">Processando...</span>
              <span v-else>Descartar</span>
            </button>
          </div>
        </div>
      </div>

      <div v-if="filteredReports.length === 0 && !loading" class="col-span-2 text-center py-16">
        <p class="text-slate-500 text-lg">Nenhuma denúncia encontrada.</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { adminFetch } from '../../lib/admin-api';

definePageMeta({
  middleware: ['admin-auth'],
})

useHead({
  title: 'Denúncias | Wellcome Admin',
})

const reports = ref([]);
const loading = ref(true);
const error = ref('');
const processingId = ref(null);
const filterStatus = ref('PENDING');

const pendingCount = computed(() => reports.value.filter(r => r.status === 'PENDING').length);

const filteredReports = computed(() => {
  if (filterStatus.value === 'ALL') return reports.value;
  return reports.value.filter(r => r.status === filterStatus.value);
});

const statusLabel = (status) => ({
  PENDING: 'Pendente',
  RESOLVED: 'Resolvida',
  DISMISSED: 'Descartada',
}[status] || status);

const targetLabel = (type) => ({
  EVENT: 'Evento',
  USER: 'Usuário',
  REVIEW: 'Avaliação',
  MESSAGE: 'Mensagem',
}[type] || type);

const reasonLabel = (reason) => ({
  SPAM: 'Spam',
  HARASSMENT: 'Assédio',
  INAPPROPRIATE_CONTENT: 'Conteúdo impróprio',
  SCAM: 'Golpe',
  VIOLENCE: 'Violência',
  OTHER: 'Outro',
}[reason] || reason);

const fetchReports = async () => {
  try {
    const response = await adminFetch('/admin/reports');
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.message || 'Erro ao carregar denúncias');
    }
    reports.value = await response.json();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Erro ao carregar denúncias';
  } finally {
    loading.value = false;
  }
};

// Reads the server's message so the administrator knows why an action was refused.
const send = async (path, options) => {
  const response = await adminFetch(path, options);
  if (response.ok) return;
  const payload = await response.json().catch(() => ({}));
  throw new Error(payload.message || 'Não foi possível concluir a ação.');
};

const runAction = async (report, action) => {
  processingId.value = report.id;
  try {
    await action();
    await fetchReports();
  } catch (err) {
    alert(err instanceof Error ? err.message : 'Não foi possível concluir a ação.');
  } finally {
    processingId.value = null;
  }
};

const removalLabel = (report) => {
  if (report.targetType === 'EVENT' && report.author) return 'Cancelar evento';
  if (report.targetType === 'REVIEW' && report.author) return 'Remover avaliação';
  return '';
};

const removeContent = async (report) => {
  if (report.targetType === 'REVIEW') {
    if (!confirm('Remover esta avaliação? Não dá para desfazer.')) return;
    await runAction(report, () => send(`/admin/reviews/${report.targetId}`, { method: 'DELETE' }));
    return;
  }
  const reason = prompt('O evento será cancelado e os convidados receberão o dinheiro de volta. A multa de cancelamento do anfitrião também se aplica. Não dá para desfazer.\n\nMotivo:');
  if (!reason) return;
  await runAction(report, () => send(`/admin/events/${report.targetId}/remove`, { method: 'POST', body: JSON.stringify({ reason }) }));
};

const toggleSuspension = async (report) => {
  const { id, suspendedAt } = report.author;
  if (suspendedAt) {
    if (!confirm('Reativar esta conta?')) return;
    await runAction(report, () => send(`/admin/users/${id}/reactivate`, { method: 'POST', body: '{}' }));
    return;
  }
  const reason = prompt('A pessoa não poderá usar o app, e os eventos dela saem da busca. Os eventos já marcados continuam até serem cancelados.\n\nMotivo:');
  if (!reason) return;
  await runAction(report, () => send(`/admin/users/${id}/suspend`, { method: 'POST', body: JSON.stringify({ reason }) }));
};

const resolve = async (id, status) => {
  const verb = status === 'RESOLVED' ? 'resolver' : 'descartar';
  if (!confirm(`Confirma ${verb} esta denúncia?`)) return;

  processingId.value = id;
  try {
    const response = await adminFetch(`/admin/reports/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.message || 'Erro ao processar');
    }
    const index = reports.value.findIndex(r => r.id === id);
    if (index !== -1) reports.value[index].status = status;
  } catch (err) {
    alert(`Erro: ${err instanceof Error ? err.message : 'desconhecido'}`);
  } finally {
    processingId.value = null;
  }
};

onMounted(() => fetchReports());
</script>
