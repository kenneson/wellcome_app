import { adminRequest } from '../lib/admin-api';

const PAGE_SIZE = 20;
/** The most the API returns in one call. */
const MAX_LIMIT = 100;

/** A list the server searches, filters and pages. */
export function useDirectory<T extends { id: string }>(path: string, initial: { search?: string; status: string }, fallback: string) {
  const search = ref(initial.search ?? '');
  const status = ref(initial.status);
  const items = ref<T[]>([]) as Ref<T[]>;
  const total = ref(0);
  const loading = ref(true);
  const loadingMore = ref(false);
  const error = ref('');

  // Answers can arrive out of order while the person types; only the newest question counts.
  let latest = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function request(limit: number, offset: number) {
    const query = new URLSearchParams({ search: search.value.trim(), status: status.value, limit: String(limit), offset: String(offset) });
    return adminRequest<{ items: T[]; total: number }>(`${path}?${query}`, {}, fallback);
  }

  async function load() {
    clearTimeout(timer);
    const current = ++latest;
    loading.value = true;
    error.value = '';
    try {
      const page = await request(PAGE_SIZE, 0);
      if (current !== latest) return;
      items.value = page.items;
      total.value = page.total;
    } catch (err) {
      if (current === latest) error.value = err instanceof Error ? err.message : fallback;
    } finally {
      if (current === latest) loading.value = false;
    }
  }

  async function loadMore() {
    const current = latest;
    loadingMore.value = true;
    try {
      const page = await request(PAGE_SIZE, items.value.length);
      if (current !== latest) return;
      const known = new Set(items.value.map((item) => item.id));
      items.value.push(...page.items.filter((item) => !known.has(item.id)));
      total.value = page.total;
    } finally {
      loadingMore.value = false;
    }
  }

  /** Reads what is on screen again after an action, without going back to the top. */
  async function reload() {
    const current = ++latest;
    const page = await request(Math.min(Math.max(items.value.length, PAGE_SIZE), MAX_LIMIT), 0);
    if (current !== latest) return;
    items.value = page.items;
    total.value = page.total;
  }

  watch(status, load);
  watch(search, () => {
    clearTimeout(timer);
    timer = setTimeout(load, 300);
  });
  onMounted(load);
  onBeforeUnmount(() => {
    clearTimeout(timer);
    latest++;
  });

  return { search, status, items, total, loading, loadingMore, error, load, loadMore, reload };
}
