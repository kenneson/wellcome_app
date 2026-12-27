<template>
  <div class="min-h-dvh md:flex">
    <!-- Computer: side menu -->
    <aside class="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface md:flex">
      <div class="mb-5 flex items-center gap-3 bg-orange px-6 py-6">
        <img src="/logo-mark.svg" alt="" class="h-9 w-9" />
        <span class="text-2xl font-extrabold tracking-tight text-white">Wellcome</span>
      </div>

      <nav class="flex-1 space-y-1 px-3" aria-label="Menu do painel">
        <NuxtLink
          v-for="item in items"
          :key="item.to"
          :to="item.to"
          class="flex min-h-12 items-center gap-3 rounded-full px-4 font-semibold text-ink-soft transition-colors hover:bg-paper"
          active-class="!bg-orange-soft !text-orange-darker"
        >
          <AppIcon :name="item.icon" class="h-6 w-6" />
          <span class="flex-1">{{ item.label }}</span>
          <span v-if="item.count" class="min-w-6 rounded-full bg-orange-deep px-2 text-center text-sm font-bold leading-6 text-white">{{ item.count }}</span>
        </NuxtLink>
      </nav>

      <div class="p-3">
        <button type="button" class="btn btn-secondary w-full" @click="handleLogout">
          <AppIcon name="logout" class="h-5 w-5" />
          Sair
        </button>
      </div>
    </aside>

    <div class="min-w-0 flex-1">
      <!-- Phone: the app's orange header with the paper sheet over it -->
      <header class="bg-orange px-5 pb-12 pt-[calc(1.25rem+env(safe-area-inset-top))] md:hidden">
        <div class="flex items-center justify-between gap-3">
          <div class="flex min-w-0 items-center gap-3">
            <img src="/logo-mark.svg" alt="Wellcome" class="h-9 w-9 shrink-0" />
            <h1 class="text-2xl font-extrabold leading-tight tracking-tight text-white">{{ route.meta.title }}</h1>
          </div>
          <button type="button" class="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 font-bold text-orange-deep" @click="handleLogout">
            <AppIcon name="logout" class="h-5 w-5" />
            Sair
          </button>
        </div>
      </header>

      <main class="relative -mt-7 min-h-[70dvh] rounded-t-sheet bg-paper px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-6 md:mt-0 md:rounded-none md:px-10 md:py-10">
        <div class="mx-auto max-w-5xl">
          <h1 class="mb-6 hidden text-3xl font-extrabold tracking-tight md:block">{{ route.meta.title }}</h1>
          <slot />
        </div>
      </main>
    </div>

    <!-- Phone: tab bar, always in view -->
    <nav class="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-surface px-1 pb-[env(safe-area-inset-bottom)] pt-2 md:hidden" aria-label="Menu do painel">
      <NuxtLink
        v-for="item in tabs"
        :key="item.to"
        :to="item.to"
        class="group flex min-h-14 flex-col items-center gap-1 pb-2 text-[0.8125rem] font-semibold text-ink-soft"
        :class="{ 'is-active !text-orange-deep': item.to === '/' && inDirectory }"
        active-class="is-active !text-orange-deep"
      >
        <span class="relative flex h-8 w-14 items-center justify-center rounded-full group-[.is-active]:bg-orange-soft">
          <AppIcon :name="item.icon" class="h-6 w-6" />
          <span v-if="item.count" class="absolute -top-1 right-0 min-w-5 rounded-full bg-orange-deep px-1 text-center text-xs font-bold leading-5 text-white">{{ item.count }}</span>
        </span>
        {{ item.shortLabel ?? item.label }}
      </NuxtLink>
    </nav>

    <ToastMessage />
    <ActionDialog />
  </div>
</template>

<script setup lang="ts">
import { useAdminSupabase } from '../lib/supabase';
import type { IconName } from '../components/AppIcon.vue';

const route = useRoute();
const router = useRouter();
const supabase = useAdminSupabase();
const { overview, refresh } = useOverview();

interface MenuItem {
  to: string;
  label: string;
  shortLabel?: string;
  icon: IconName;
  count: number;
}

const items = computed<MenuItem[]>(() => [
  { to: '/', label: 'Início', icon: 'home', count: 0 },
  { to: '/financeiro', label: 'Saques Pix', shortLabel: 'Saques', icon: 'wallet', count: (overview.value?.pendingWithdrawals ?? 0) + (overview.value?.processingWithdrawals ?? 0) },
  { to: '/kyc', label: 'Identidades', icon: 'identity', count: overview.value?.pendingKyc ?? 0 },
  { to: '/denuncias', label: 'Denúncias', icon: 'flag', count: overview.value?.pendingReports ?? 0 },
  { to: '/usuarios', label: 'Usuários', icon: 'users', count: 0 },
  { to: '/eventos', label: 'Eventos', icon: 'calendar', count: 0 },
]);

// Six tabs do not fit a phone, so there these two open from Início, which stays marked.
const directories = ['/usuarios', '/eventos'];
const tabs = computed(() => items.value.filter((item) => !directories.includes(item.to)));
const inDirectory = computed(() => directories.includes(route.path.replace(/\/$/, '')));

onMounted(refresh);

async function handleLogout() {
  await supabase.auth.signOut();
  overview.value = null;
  await router.push('/login');
}
</script>
