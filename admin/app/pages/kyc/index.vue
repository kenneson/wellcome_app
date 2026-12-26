<template>
  <div>
    <FilterTabs v-model="filter" class="mb-5" :options="[{ value: 'PENDING', label: `Pendentes (${pendingCount})` }, { value: 'ALL', label: 'Todas' }]" />

    <ListState :loading="loading" :error="error" :empty="visible.length ? '' : filter === 'PENDING' ? 'Nenhuma identidade para conferir.' : 'Ninguém enviou documentos ainda.'" @retry="load">
      <ul class="grid items-start gap-4 lg:grid-cols-2">
        <li v-for="user in visible" :key="user.id" class="card p-5">
          <div class="flex items-start gap-3">
            <img v-if="user.avatarUrl" :src="user.avatarUrl" alt="" class="h-12 w-12 shrink-0 rounded-full object-cover" />
            <span v-else class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-orange-soft text-lg font-bold text-orange-darker">
              {{ (user.fullName || '?').charAt(0).toUpperCase() }}
            </span>
            <div class="min-w-0 flex-1">
              <p class="break-words font-bold">{{ user.fullName || 'Conta sem nome' }}</p>
              <p class="break-all text-sm text-ink-soft">{{ user.email }}</p>
              <p v-if="user.city" class="text-sm text-ink-soft">{{ user.city }}</p>
            </div>
            <StatusBadge :tone="statuses[user.kycStatus]?.tone ?? 'neutral'">{{ statuses[user.kycStatus]?.label ?? user.kycStatus }}</StatusBadge>
          </div>

          <div class="mt-4 grid grid-cols-2 gap-3">
            <div v-for="photo in photosOf(user)" :key="photo.label">
              <button v-if="photo.url" type="button" class="block w-full overflow-hidden rounded-2xl border border-line" :aria-label="`Ampliar ${photo.label.toLowerCase()}`" @click="openPhoto(photo.url, photo.label)">
                <img :src="photo.url" alt="" class="h-36 w-full bg-track object-cover" />
              </button>
              <div v-else class="flex h-36 items-center justify-center rounded-2xl bg-track text-sm text-ink-soft">Sem imagem</div>
              <p class="mt-1 text-sm text-ink-soft">{{ photo.label }}</p>
            </div>
          </div>

          <dl class="mt-4 space-y-3 rounded-2xl bg-paper p-4">
            <div>
              <dt class="text-sm text-muted">Semelhança entre as fotos</dt>
              <dd class="font-semibold" :class="scoreColor(user.kycSimilarityScore)">{{ user.kycSimilarityScore != null ? `${Math.round(user.kycSimilarityScore)}%` : 'Não calculada' }}</dd>
            </div>
            <div>
              <dt class="text-sm text-muted">Enviado em</dt>
              <dd class="font-semibold">{{ formatDateTime(user.kycSubmittedAt) }}</dd>
            </div>
            <div v-if="user.kycRejectionReason">
              <dt class="text-sm text-muted">Motivo da recusa</dt>
              <dd class="break-words font-semibold text-danger">{{ user.kycRejectionReason }}</dd>
            </div>
          </dl>

          <div v-if="user.kycStatus === 'PENDING'" class="mt-4 grid grid-cols-2 gap-3">
            <button type="button" class="btn btn-danger" :disabled="Boolean(busyId)" @click="reject(user)">Recusar</button>
            <button type="button" class="btn btn-primary" :disabled="Boolean(busyId)" @click="approve(user)">{{ busyId === user.id ? 'Salvando...' : 'Aprovar' }}</button>
          </div>
        </li>
      </ul>
    </ListState>

    <dialog ref="viewer" class="m-auto max-h-none max-w-none bg-transparent p-0 backdrop:bg-ink/90" :aria-label="photo.label" @click="viewer?.close()">
      <img v-if="photo.url" :src="photo.url" :alt="photo.label" class="max-h-[80dvh] max-w-[94vw] rounded-2xl object-contain" />
      <button type="button" class="btn btn-secondary mx-auto mt-4 flex">Fechar</button>
    </dialog>
  </div>
</template>

<script setup lang="ts">
import { adminRequest } from '../../lib/admin-api';
import type { BadgeTone } from '../../components/StatusBadge.vue';

definePageMeta({ middleware: ['admin-auth'], title: 'Identidades' });
useHead({ title: 'Identidades | Painel Wellcome' });

interface KycUser {
  id: string;
  fullName: string | null;
  email: string;
  city: string | null;
  avatarUrl: string | null;
  kycStatus: string;
  kycDocumentSignedUrl: string | null;
  kycSelfieSignedUrl: string | null;
  kycSimilarityScore: number | null;
  kycSubmittedAt: string | null;
  kycRejectionReason: string | null;
}

const statuses: Record<string, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Pendente', tone: 'waiting' },
  APPROVED: { label: 'Aprovada', tone: 'done' },
  REJECTED: { label: 'Recusada', tone: 'failed' },
};

const { ask } = useActionDialog();
const { success, failure } = useToast();
const { refresh: refreshOverview } = useOverview();

const users = ref<KycUser[]>([]);
const loading = ref(true);
const error = ref('');
const busyId = ref('');
const filter = ref('PENDING');
const viewer = ref<HTMLDialogElement | null>(null);
const photo = ref({ url: '', label: '' });

const pendingCount = computed(() => users.value.filter((user) => user.kycStatus === 'PENDING').length);
const visible = computed(() => (filter.value === 'ALL' ? users.value : users.value.filter((user) => user.kycStatus === 'PENDING')));

const photosOf = (user: KycUser) => [
  { label: 'Documento', url: user.kycDocumentSignedUrl },
  { label: 'Selfie', url: user.kycSelfieSignedUrl },
];

function scoreColor(score: number | null) {
  if (score == null) return '';
  if (score >= 90) return 'text-green';
  return score >= 80 ? 'text-orange-deep' : 'text-danger';
}

function openPhoto(url: string, label: string) {
  photo.value = { url, label };
  viewer.value?.showModal();
}

async function fetchUsers() {
  users.value = await adminRequest<KycUser[]>('/admin/kyc?status=ALL', {}, 'Não foi possível carregar as verificações.');
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    await fetchUsers();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Não foi possível carregar as verificações.';
  } finally {
    loading.value = false;
  }
}

async function runAction(user: KycUser, message: string, action: () => Promise<unknown>) {
  busyId.value = user.id;
  try {
    await action();
    success(message);
  } catch (err) {
    failure(err);
  }
  await Promise.all([fetchUsers().catch(failure), refreshOverview()]);
  busyId.value = '';
}

async function approve(user: KycUser) {
  const answer = await ask({
    title: 'Aprovar esta identidade?',
    message: `${user.fullName || 'A pessoa'} vai poder publicar eventos pagos e pedir saques.`,
    confirmLabel: 'Aprovar',
  });
  if (answer === null) return;
  await runAction(user, 'Identidade aprovada.', () => adminRequest(`/admin/kyc/${user.id}/approve`, { method: 'POST' }));
}

async function reject(user: KycUser) {
  const reason = await ask({
    title: 'Recusar esta identidade?',
    message: 'A pessoa recebe o motivo no app e pode enviar as fotos de novo.',
    confirmLabel: 'Recusar',
    danger: true,
    reasonLabel: 'Motivo da recusa',
  });
  if (reason === null) return;
  await runAction(user, 'Identidade recusada.', () => adminRequest(`/admin/kyc/${user.id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) }));
}

onMounted(load);
</script>
