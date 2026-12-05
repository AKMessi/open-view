import { DEFAULT_WATCHLIST_IDS } from '@openview/datafeed-sdk';
import type { WatchlistCollection, WatchlistColor, WorkspaceSnapshot } from '@openview/protocol';

export const WATCHLIST_COLORS: readonly { id: WatchlistColor; hex: string; label: string }[] = [
  { id: 'blue', hex: '#2962ff', label: 'Blue' },
  { id: 'emerald', hex: '#089981', label: 'Emerald' },
  { id: 'amber', hex: '#f7931a', label: 'Amber' },
  { id: 'rose', hex: '#f23645', label: 'Rose' },
  { id: 'violet', hex: '#ab47bc', label: 'Violet' },
  { id: 'cyan', hex: '#26c6da', label: 'Cyan' },
];

export function watchlistColorHex(color?: WatchlistColor): string {
  return WATCHLIST_COLORS.find((c) => c.id === color)?.hex ?? '#2962ff';
}

export function createDefaultWatchlists(): WatchlistCollection[] {
  return [
    {
      id: 'wl-main',
      name: 'Main Watchlist',
      color: 'blue',
      symbols: [...DEFAULT_WATCHLIST_IDS],
    },
    {
      id: 'wl-crypto',
      name: 'Crypto',
      color: 'amber',
      symbols: [
        'BINANCE:BTCUSDT',
        'BINANCE:ETHUSDT',
        'BINANCE:SOLUSDT',
        'BINANCE:BTCUSDT.P',
        'BINANCE:PAXGUSDT',
      ],
    },
    {
      id: 'wl-india',
      name: 'India NSE & MCX',
      color: 'emerald',
      symbols: [
        'NSE:NIFTY',
        'NSE:BANKNIFTY',
        'NSE:NIFTY1!',
        'NSE:BANKNIFTY1!',
        'NSE:RELIANCE',
        'NSE:TCS',
        'NSE:HDFCBANK',
        'NSE:ICICIBANK',
        'NSE:INFY',
        'NSE:SBIN',
        'MCX:GOLD1!',
        'MCX:CRUDEOIL1!',
      ],
    },
    {
      id: 'wl-us',
      name: 'US Equities',
      color: 'violet',
      symbols: [
        'US:NVDA',
        'US:AAPL',
        'US:MSFT',
        'US:TSLA',
        'US:AMZN',
        'US:META',
        'US:GOOGL',
        'US:AMD',
        'US:SPY',
        'US:QQQ',
      ],
    },
    {
      id: 'wl-fx',
      name: 'Forex & Gold',
      color: 'cyan',
      symbols: [
        'FX:XAUUSD',
        'FX:XAGUSD',
        'FX:EURUSD',
        'FX:GBPUSD',
        'FX:USDJPY',
        'FX:USDINR',
        'FX:USOIL',
        'FX:DXY',
      ],
    },
  ];
}

function dedupeSymbols(symbols: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of symbols) {
    const id = raw.trim();
    if (!id) continue;
    const key = id.toUpperCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(id);
    }
  }
  return out;
}

/**
 * Hydrates multi-watchlist state from a persisted WorkspaceSnapshot, cleanly migrating
 * legacy single-watchlist snapshots without losing any user-saved symbols.
 */
export function hydrateWatchlists(
  ws?: Pick<WorkspaceSnapshot, 'watchlist' | 'watchlists' | 'activeWatchlistId'> | null,
): { watchlists: WatchlistCollection[]; activeWatchlistId: string } {
  if (ws?.watchlists && ws.watchlists.length > 0) {
    const cleaned: WatchlistCollection[] = ws.watchlists
      .filter((w) => w && typeof w.id === 'string' && typeof w.name === 'string')
      .map((w) => ({
        id: w.id,
        name: w.name.trim() || 'Watchlist',
        color: w.color ?? 'blue',
        symbols: dedupeSymbols(Array.isArray(w.symbols) ? w.symbols : []),
      }));
    if (cleaned.length > 0) {
      const validActive =
        ws.activeWatchlistId && cleaned.some((w) => w.id === ws.activeWatchlistId)
          ? ws.activeWatchlistId
          : cleaned[0]!.id;
      return { watchlists: cleaned, activeWatchlistId: validActive };
    }
  }

  const defaults = createDefaultWatchlists();
  if (ws?.watchlist && ws.watchlist.length > 0) {
    defaults[0] = {
      ...defaults[0]!,
      symbols: dedupeSymbols(ws.watchlist),
    };
  }
  return { watchlists: defaults, activeWatchlistId: defaults[0]!.id };
}

export function createWatchlist(
  lists: readonly WatchlistCollection[],
  name: string,
  color: WatchlistColor = 'blue',
  initialSymbols: readonly string[] = [],
): { watchlists: WatchlistCollection[]; created: WatchlistCollection } {
  const trimmed = name.trim() || `Watchlist ${lists.length + 1}`;
  const id = `wl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const created: WatchlistCollection = {
    id,
    name: trimmed,
    color,
    symbols: dedupeSymbols(initialSymbols),
  };
  return { watchlists: [...lists, created], created };
}

export function renameWatchlist(
  lists: readonly WatchlistCollection[],
  id: string,
  nextName: string,
): WatchlistCollection[] {
  const trimmed = nextName.trim();
  if (!trimmed) return [...lists];
  return lists.map((w) => (w.id === id ? { ...w, name: trimmed } : w));
}

export function setWatchlistColor(
  lists: readonly WatchlistCollection[],
  id: string,
  color: WatchlistColor,
): WatchlistCollection[] {
  return lists.map((w) => (w.id === id ? { ...w, color } : w));
}

export function duplicateWatchlist(
  lists: readonly WatchlistCollection[],
  sourceId: string,
): { watchlists: WatchlistCollection[]; created: WatchlistCollection | null } {
  const src = lists.find((w) => w.id === sourceId);
  if (!src) return { watchlists: [...lists], created: null };
  return createWatchlist(lists, `${src.name} (Copy)`, src.color ?? 'blue', src.symbols);
}

export function deleteWatchlist(
  lists: readonly WatchlistCollection[],
  targetId: string,
  currentActiveId: string,
): { watchlists: WatchlistCollection[]; activeWatchlistId: string } {
  // Always keep at least one watchlist
  if (lists.length <= 1) {
    return { watchlists: [...lists], activeWatchlistId: lists[0]?.id ?? currentActiveId };
  }
  const idx = lists.findIndex((w) => w.id === targetId);
  if (idx === -1) {
    return { watchlists: [...lists], activeWatchlistId: currentActiveId };
  }
  const next = lists.filter((w) => w.id !== targetId);
  const nextActive =
    currentActiveId === targetId
      ? next[Math.max(0, idx - 1)]!.id
      : currentActiveId;
  return { watchlists: next, activeWatchlistId: nextActive };
}

export function toggleSymbolInWatchlist(
  lists: readonly WatchlistCollection[],
  listId: string,
  symbolId: string,
): WatchlistCollection[] {
  const targetKey = symbolId.trim().toUpperCase();
  if (!targetKey) return [...lists];
  return lists.map((w) => {
    if (w.id !== listId) return w;
    const exists = w.symbols.some((s) => s.toUpperCase() === targetKey);
    return {
      ...w,
      symbols: exists
        ? w.symbols.filter((s) => s.toUpperCase() !== targetKey)
        : [...w.symbols, symbolId],
    };
  });
}

export function moveSymbolInWatchlist(
  lists: readonly WatchlistCollection[],
  listId: string,
  symbolId: string,
  delta: -1 | 1,
): WatchlistCollection[] {
  return lists.map((w) => {
    if (w.id !== listId) return w;
    const idx = w.symbols.indexOf(symbolId);
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= w.symbols.length) return w;
    const copy = [...w.symbols];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item!);
    return { ...w, symbols: copy };
  });
}
