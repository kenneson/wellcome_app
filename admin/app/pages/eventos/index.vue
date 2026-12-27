<template>
  <div>
    <div class="mb-5 space-y-4 lg:flex lg:items-center lg:gap-4 lg:space-y-0">
      <SearchField v-model="search" class="lg:flex-1" label="Buscar evento, anfitrião ou cidade" />
      <FilterTabs v-model="status" :options="[{ value: 'UPCOMING', label: 'Próximos' }, { value: 'CANCELLED', label: 'Cancelados' }, { value: 'ALL', label: 'Todos' }]" />
    </div>

    <ListState :loading="loading" :error="error" :empty="items.length ? '' : emptyText" @retry="load">
      <p class="mb-3 text-ink-soft" aria-live="polite">{{ total }} {{ total === 1 ? 'evento' : 'eventos' }}</p>
      <ul class="grid items-start gap-4 lg:grid-cols-2">
        <li v-for="event in items" :key="event.id" class="card p-5">
          <div class="flex items-start gap-3">
            <img v-if="event.coverImageUrl" :src="event.coverImageUrl" alt="" class="h-20 w-20 shrink-0 rounded-2xl bg-track object-cover" />
            <div class="min-w-0 flex-1">
              <StatusBadge :tone="stateOf(event).tone">{{ stateOf(event).label }}</StatusBadge>
              <p class="mt-2 break-words text-lg font-bold leading-snug">{{ event.title }}</p>
              <p class="break-words text-ink-soft">Anfitrião: {{ event.host.fullName || 'Conta sem nome' }}</p>
              <p v-if="event.host.suspendedAt" class="text-sm font-semibold text-danger">Conta suspensa</p>
            </div>
          </div>

          <dl class="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-paper p-4">
            <div>
              <dt class="text-sm text-muted">Data</dt>
              <dd class="font-semibold">{{ formatDateTime(event.eventDate) }}</dd>
            </div>
            <div>
              <dt class="text-sm text-muted">Cidade</dt>
              <dd class="break-words font-semibold">{{ event.city || 'Não informada' }}</dd>
            </div>
            <div>
              <dt class="text-sm text-muted">Preço por pessoa</dt>
              <dd class="font-semibold">{{ event.price ? formatMoney(event.price) : 'Gratuito' }}</dd>
            </div>
            <div v-if="!event.cancelledAt">
              <dt class="text-sm text-muted">Confirmados</dt>
              <dd class="font-semibold">{{ event.confirmedGuests }}</dd>
            </div>
            <div v-if="event.cancelledAt" class="col-span-2">
              <dt class="text-sm text-muted">Cancelado em {{ formatDateTime(event.cancelledAt) }}</dt>
              <dd v-if="event.cancellationReason" class="break-words">{{ event.cancellationReason }}</dd>
            </div>
          </dl>

          <button v-if="canCancel(event)" type="button" class="btn btn-danger mt-4 w-full" :disabled="Boolean(busyId)" @click="cancel(event)">
            {{ busyId === event.id ? 'Cancelando...' : 'Cancelar evento' }}
          </button>
        </li>
      </ul>
      <button v-if="items.length < total" type="button" class="btn btn-secondary mt-4 w-full" :disabled="loadingMore" @click="loadMore().catch(failure)">
        {{ loadingMore ? 'Carregando...' : 'Mostrar mais' }}
      </button>
    </ListState>
  </div>
</template>

<script setup lang="ts">
import type { BadgeTone } from '../../components/StatusBadge.vue';

definePageMeta({ middleware: ['admin-auth'], title: 'Eventos' });
useHead({ title: 'Eventos | Painel Wellcome' });

interface AdminEvent {
  id: string;
  title: string;
  coverImageUrl: string | null;
  eventDate: string;
  endTime: string | null;
  city: string | null;
  price: number;
  cancelledAt: string | null;
  cancellationReason: string | null;
  confirmedGuests: number;
  refundablePayments: number;
  host: { id: string; fullName: string | null; suspendedAt: string | null };
}

const route = useRoute();
const { success, failure } = useToast();
const { cancelEvent } = useModeration();

// "Ver eventos" on an account opens this screen already searching for that host.
const hostSearch = typeof route.query.busca === 'string' ? route.query.busca : '';
const { search, status, items, total, loading, loadingMore, error, load, loadMore, reload } = useDirectory<AdminEvent>(
  '/admin/events',
  { search: hostSearch, status: hostSearch ? 'ALL' : 'UPCOMING' },
  'Não foi possível carregar os eventos.',
);
const busyId = ref('');

const emptyText = computed(() => {
  if (search.value.trim()) return 'Nenhum evento encontrado com essa busca.';
  if (status.value === 'CANCELLED') return 'Nenhum evento cancelado.';
  return status.value === 'UPCOMING' ? 'Nenhum evento marcado.' : 'Nenhum evento foi criado ainda.';
});

const hasStarted = (event: AdminEvent) => new Date(event.eventDate).getTime() <= Date.now();
/** The server refuses to cancel an event that already started. */
const canCancel = (event: AdminEvent) => !event.cancelledAt && !hasStarted(event);

function stateOf(event: AdminEvent): { label: string; tone: BadgeTone } {
  if (event.cancelledAt) return { label: 'Cancelado', tone: 'failed' };
  if (!hasStarted(event)) return { label: 'Marcado', tone: 'done' };
  if (event.endTime && new Date(event.endTime).getTime() > Date.now()) return { label: 'Acontecendo', tone: 'progress' };
  return { label: 'Encerrado', tone: 'neutral' };
}

function refundText(count: number) {
  if (!count) return 'Ninguém pagou por este evento ainda.';
  return `${count === 1 ? '1 pagamento volta para o convidado' : `${count} pagamentos voltam para os convidados`}, e a multa de cancelamento do anfitrião também se aplica.`;
}

async function cancel(event: AdminEvent) {
  const action = await cancelEvent(event.id, `"${event.title}" sai do app. ${refundText(event.refundablePayments)} Não dá para desfazer.`);
  if (!action) return;
  busyId.value = event.id;
  try {
    success(await action());
  } catch (err) {
    failure(err);
  }
  await reload().catch(failure);
  busyId.value = '';
}
</script>
