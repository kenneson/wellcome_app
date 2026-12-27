<template>
  <div>
    <div class="mb-5 space-y-4 lg:flex lg:items-center lg:gap-4 lg:space-y-0">
      <SearchField v-model="search" class="lg:flex-1" label="Buscar por nome ou e-mail" />
      <FilterTabs v-model="status" :options="[{ value: 'ALL', label: 'Todas' }, { value: 'SUSPENDED', label: 'Suspensas' }]" />
    </div>

    <ListState :loading="loading" :error="error" :empty="items.length ? '' : emptyText" @retry="load">
      <p class="mb-3 text-ink-soft" aria-live="polite">{{ total }} {{ total === 1 ? 'conta' : 'contas' }}</p>
      <ul class="grid items-start gap-4 lg:grid-cols-2">
        <li v-for="user in items" :key="user.id" class="card p-5">
          <div class="flex items-start gap-3">
            <PersonAvatar :url="user.avatarUrl" :name="user.fullName" />
            <div class="min-w-0 flex-1">
              <StatusBadge v-if="user.suspendedAt" class="mb-2" tone="failed">Suspensa</StatusBadge>
              <StatusBadge v-else-if="user.isAdmin" class="mb-2" tone="progress">Administrador</StatusBadge>
              <p class="break-words font-bold">{{ user.fullName || 'Conta sem nome' }}</p>
              <p v-if="user.email" class="break-all text-sm text-ink-soft">{{ user.email }}</p>
              <p class="text-sm text-muted">{{ user.city ? `${user.city}, desde` : 'Desde' }} {{ formatDate(user.createdAt) }}</p>
            </div>
          </div>

          <div v-if="user.suspendedAt" class="mt-4 rounded-2xl bg-paper p-4">
            <p class="text-sm text-muted">Suspensa em {{ formatDateTime(user.suspendedAt) }}</p>
            <p v-if="user.suspensionReason" class="mt-1 break-words">{{ user.suspensionReason }}</p>
          </div>

          <div v-if="user.eventCount || !user.isAdmin" class="mt-4 flex flex-wrap gap-3">
            <NuxtLink v-if="user.eventCount" :to="{ path: '/eventos', query: { busca: user.fullName || undefined } }" class="btn btn-secondary flex-auto whitespace-nowrap !px-3">
              Ver {{ user.eventCount }} {{ user.eventCount === 1 ? 'evento' : 'eventos' }}
            </NuxtLink>
            <button v-if="!user.isAdmin" type="button" class="btn flex-auto whitespace-nowrap !px-3" :class="user.suspendedAt ? 'btn-secondary' : 'btn-danger'" :disabled="Boolean(busyId)" @click="toggle(user)">
              {{ busyId === user.id ? 'Salvando...' : user.suspendedAt ? 'Reativar conta' : 'Suspender conta' }}
            </button>
          </div>
        </li>
      </ul>
      <button v-if="items.length < total" type="button" class="btn btn-secondary mt-4 w-full" :disabled="loadingMore" @click="loadMore().catch(failure)">
        {{ loadingMore ? 'Carregando...' : 'Mostrar mais' }}
      </button>
    </ListState>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ middleware: ['admin-auth'], title: 'Usuários' });
useHead({ title: 'Usuários | Painel Wellcome' });

interface User {
  id: string;
  fullName: string | null;
  email: string | null;
  city: string | null;
  avatarUrl: string | null;
  isAdmin: boolean;
  createdAt: string | null;
  suspendedAt: string | null;
  suspensionReason: string | null;
  eventCount: number;
}

const { success, failure } = useToast();
const { toggleSuspension } = useModeration();
const { search, status, items, total, loading, loadingMore, error, load, loadMore, reload } = useDirectory<User>('/admin/users', { status: 'ALL' }, 'Não foi possível carregar as contas.');
const busyId = ref('');

const emptyText = computed(() => {
  if (search.value.trim()) return 'Nenhuma conta encontrada com essa busca.';
  return status.value === 'SUSPENDED' ? 'Nenhuma conta suspensa.' : 'Nenhuma conta foi criada ainda.';
});

async function toggle(user: User) {
  const action = await toggleSuspension(user);
  if (!action) return;
  busyId.value = user.id;
  try {
    success(await action());
  } catch (err) {
    failure(err);
  }
  await reload().catch(failure);
  busyId.value = '';
}
</script>
