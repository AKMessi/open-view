import { describe, expect, it } from 'vitest';
import {
  createDefaultWatchlists,
  createWatchlist,
  deleteWatchlist,
  duplicateWatchlist,
  hydrateWatchlists,
  moveSymbolInWatchlist,
  renameWatchlist,
  setWatchlistColor,
  toggleSymbolInWatchlist,
} from './watchlist-state.ts';

describe('Multi-Watchlist State Management', () => {
  it('provides curated multi-market default watchlists and migrates legacy single watchlist cleanly', () => {
    const defaults = createDefaultWatchlists();
    expect(defaults.length).toBeGreaterThanOrEqual(5);
    expect(defaults.map((w) => w.name)).toContain('India NSE & MCX');
    expect(defaults.map((w) => w.name)).toContain('Crypto');

    // Legacy snapshot migration preserves custom user symbols in first watchlist
    const migrated = hydrateWatchlists({
      watchlist: ['BINANCE:BTCUSDT', 'NSE:RELIANCE', 'BINANCE:BTCUSDT'],
    });
    expect(migrated.watchlists[0]!.symbols).toEqual(['BINANCE:BTCUSDT', 'NSE:RELIANCE']);
    expect(migrated.activeWatchlistId).toBe(migrated.watchlists[0]!.id);
    expect(migrated.watchlists.length).toBe(defaults.length);
  });

  it('supports unlimited create, rename, recolor, duplicate, reorder, toggle, and guarded delete', () => {
    let lists = createDefaultWatchlists();
    let activeId = lists[0]!.id;

    // Create custom list
    const createdRes = createWatchlist(lists, 'Swing Setups', 'rose', ['US:NVDA', 'BINANCE:SOLUSDT']);
    lists = createdRes.watchlists;
    activeId = createdRes.created.id;
    expect(lists.find((w) => w.id === activeId)?.name).toBe('Swing Setups');
    expect(lists.find((w) => w.id === activeId)?.color).toBe('rose');

    // Toggle symbols (add + remove)
    lists = toggleSymbolInWatchlist(lists, activeId, 'NSE:TCS');
    expect(lists.find((w) => w.id === activeId)?.symbols).toEqual([
      'US:NVDA',
      'BINANCE:SOLUSDT',
      'NSE:TCS',
    ]);
    lists = moveSymbolInWatchlist(lists, activeId, 'NSE:TCS', -1);
    expect(lists.find((w) => w.id === activeId)?.symbols).toEqual([
      'US:NVDA',
      'NSE:TCS',
      'BINANCE:SOLUSDT',
    ]);
    lists = toggleSymbolInWatchlist(lists, activeId, 'US:NVDA');
    expect(lists.find((w) => w.id === activeId)?.symbols).toEqual(['NSE:TCS', 'BINANCE:SOLUSDT']);

    // Rename & recolor
    lists = renameWatchlist(lists, activeId, 'High Conviction');
    lists = setWatchlistColor(lists, activeId, 'emerald');
    expect(lists.find((w) => w.id === activeId)?.name).toBe('High Conviction');
    expect(lists.find((w) => w.id === activeId)?.color).toBe('emerald');

    // Duplicate
    const dup = duplicateWatchlist(lists, activeId);
    lists = dup.watchlists;
    expect(dup.created?.name).toBe('High Conviction (Copy)');
    expect(dup.created?.symbols).toEqual(['NSE:TCS', 'BINANCE:SOLUSDT']);

    // Delete active -> selects neighbor cleanly
    const afterDel = deleteWatchlist(lists, dup.created!.id, dup.created!.id);
    expect(afterDel.watchlists.some((w) => w.id === dup.created!.id)).toBe(false);
    expect(afterDel.activeWatchlistId).toBe(activeId);

    // Guard against deleting final remaining list
    const single = [lists[0]!];
    const guarded = deleteWatchlist(single, single[0]!.id, single[0]!.id);
    expect(guarded.watchlists).toHaveLength(1);
  });

  it('round-trips full multi-watchlist workspace snapshots accurately', () => {
    const base = createDefaultWatchlists();
    const hydrated = hydrateWatchlists({
      watchlists: base,
      activeWatchlistId: base[2]!.id,
    });
    expect(hydrated.activeWatchlistId).toBe(base[2]!.id);
    expect(hydrated.watchlists).toHaveLength(base.length);
  });
});
