import { useEffect, useMemo, useRef, useState } from 'react';
import { findSymbolById } from '@openview/datafeed-sdk';
import type { QuoteTick, SymbolInfo, WatchlistCollection, WatchlistColor } from '@openview/protocol';
import { WATCHLIST_COLORS, watchlistColorHex } from './watchlist-state.ts';

interface WatchlistPanelProps {
  watchlists: readonly WatchlistCollection[];
  activeWatchlistId: string;
  activeSymbolId: string;
  quotes: Record<string, QuoteTick>;
  isDark: boolean;
  onSelectSymbol: (symbol: SymbolInfo) => void;
  onSelectWatchlist: (watchlistId: string) => void;
  onCreateWatchlist: (name: string, color: WatchlistColor) => void;
  onRenameWatchlist: (watchlistId: string, nextName: string, color?: WatchlistColor) => void;
  onDuplicateWatchlist: (watchlistId: string) => void;
  onDeleteWatchlist: (watchlistId: string) => void;
  onRemoveSymbol: (symbolId: string) => void;
  onMoveSymbol?: (symbolId: string, delta: -1 | 1) => void;
  onOpenSearch: () => void;
}

type SortKey = 'custom' | 'symbol' | 'last' | 'changePct';
type SortDir = 'asc' | 'desc';

export function WatchlistPanel({
  watchlists,
  activeWatchlistId,
  activeSymbolId,
  quotes,
  isDark,
  onSelectSymbol,
  onSelectWatchlist,
  onCreateWatchlist,
  onRenameWatchlist,
  onDuplicateWatchlist,
  onDeleteWatchlist,
  onRemoveSymbol,
  onMoveSymbol,
  onOpenSearch,
}: WatchlistPanelProps) {
  const activeList =
    watchlists.find((w) => w.id === activeWatchlistId) ??
    watchlists[0] ?? { id: 'wl-main', name: 'Watchlist', color: 'blue' as WatchlistColor, symbols: [] };

  const [menuOpen, setMenuOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<WatchlistColor>('blue');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editingColor, setEditingColor] = useState<WatchlistColor>('blue');
  const [sortKey, setSortKey] = useState<SortKey>('custom');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (ev: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(ev.target as Node)) {
        setMenuOpen(false);
        setEditingId(null);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (editingId) {
          setEditingId(null);
        } else {
          setMenuOpen(false);
        }
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen, editingId]);

  const toggleSort = (key: Exclude<SortKey, 'custom'>) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir(key === 'symbol' ? 'asc' : 'desc');
    } else if ((key === 'symbol' && sortDir === 'asc') || (key !== 'symbol' && sortDir === 'desc')) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey('custom');
    }
  };

  const orderedSymbols = useMemo(() => {
    const list = [...activeList.symbols];
    if (sortKey === 'custom') return list;
    const mult = sortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      if (sortKey === 'symbol') {
        const sa = findSymbolById(a)?.ticker ?? a;
        const sb = findSymbolById(b)?.ticker ?? b;
        return sa.localeCompare(sb) * mult;
      }
      const qa = quotes[a];
      const qb = quotes[b];
      const va = sortKey === 'last' ? (qa?.last ?? -Infinity) : (qa?.changePct ?? -Infinity);
      const vb = sortKey === 'last' ? (qb?.last ?? -Infinity) : (qb?.changePct ?? -Infinity);
      return (va - vb) * mult;
    });
    return list;
  }, [activeList.symbols, quotes, sortKey, sortDir]);

  const handleCreateSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreateWatchlist(trimmed, newColor);
    setNewName('');
    setNewColor('blue');
    setMenuOpen(false);
  };

  const handleRenameCommit = (id: string) => {
    const trimmed = editingName.trim();
    if (trimmed) {
      onRenameWatchlist(id, trimmed, editingColor);
    }
    setEditingId(null);
  };

  const activeHex = watchlistColorHex(activeList.color);

  return (
    <aside
      className={`relative flex h-full w-64 shrink-0 flex-col border-l text-xs ${
        isDark ? 'border-[#2a2e39] bg-[#131722]' : 'border-[#e0e3eb] bg-white'
      }`}
    >
      {/* Multi-Watchlist Header & Switcher */}
      <div
        ref={menuRef}
        className={`relative flex items-center justify-between gap-1 border-b px-2.5 py-2 ${
          isDark ? 'border-[#2a2e39]' : 'border-[#e0e3eb]'
        }`}
      >
        <button
          onClick={() => setMenuOpen((o) => !o)}
          className={`flex min-w-0 flex-1 items-center gap-1.5 rounded px-1.5 py-1 text-left font-semibold transition ${
            isDark
              ? 'text-[#e2e8f0] hover:bg-[#1e222d]'
              : 'text-[#131722] hover:bg-[#f0f3fa]'
          }`}
          title="Switch, create, rename, or manage watchlists"
        >
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: activeHex }}
          />
          <span className="truncate text-[11.5px] tracking-tight">{activeList.name}</span>
          <span className="shrink-0 font-mono text-[10px] font-normal text-[#787b86]">
            ({activeList.symbols.length})
          </span>
          <span className="ml-auto shrink-0 text-[10px] text-[#787b86]">{menuOpen ? '▴' : '▾'}</span>
        </button>

        <button
          onClick={onOpenSearch}
          className={`shrink-0 rounded px-1.5 py-1 text-[11px] font-semibold text-[#6aa0ff] transition ${
            isDark ? 'hover:bg-[#1e222d] hover:text-white' : 'hover:bg-[#f0f3fa] hover:text-[#2962ff]'
          }`}
          title={`Add symbols to "${activeList.name}" (Ctrl+K)`}
        >
          + Add
        </button>

        {/* Watchlist Manager Popover */}
        {menuOpen && (
          <div
            className={`absolute top-full right-2 left-2 z-40 mt-1 overflow-hidden rounded-md border shadow-2xl ${
              isDark
                ? 'border-[#2a2e39] bg-[#181c28] text-[#d1d4dc]'
                : 'border-[#d1d4dc] bg-white text-[#131722]'
            }`}
          >
            <div
              className={`flex items-center justify-between border-b px-2.5 py-1.5 text-[10px] font-semibold tracking-wider uppercase text-[#787b86] ${
                isDark ? 'border-[#242936]' : 'border-[#eceff5]'
              }`}
            >
              <span>Watchlists ({watchlists.length})</span>
              <span className="font-mono text-[9.5px] text-[#089981]">Unlimited</span>
            </div>

            <div className="max-h-60 overflow-y-auto py-1">
              {watchlists.map((wl) => {
                const isSelected = wl.id === activeList.id;
                const isEditing = editingId === wl.id;
                const dotHex = watchlistColorHex(wl.color);

                if (isEditing) {
                  return (
                    <div
                      key={wl.id}
                      className={`border-y px-2.5 py-2 ${
                        isDark ? 'border-[#2a2e39] bg-[#131722]' : 'border-[#e0e3eb] bg-[#f8f9fd]'
                      }`}
                    >
                      <input
                        autoFocus
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRenameCommit(wl.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className={`w-full rounded border px-2 py-1 text-[11px] outline-none ${
                          isDark
                            ? 'border-[#2962ff] bg-[#0b0e14] text-white'
                            : 'border-[#2962ff] bg-white text-[#131722]'
                        }`}
                      />
                      <div className="mt-1.5 flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          {WATCHLIST_COLORS.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => setEditingColor(c.id)}
                              title={c.label}
                              className={`h-3.5 w-3.5 rounded-full border ${
                                editingColor === c.id ? 'scale-110 border-white ring-1 ring-[#2962ff]' : 'border-transparent'
                              }`}
                              style={{ backgroundColor: c.hex }}
                            />
                          ))}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded px-1.5 py-0.5 text-[10px] text-[#787b86] hover:text-white"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRenameCommit(wl.id)}
                            className="rounded bg-[#2962ff] px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-[#1e53e5]"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={wl.id}
                    className={`group flex items-center justify-between gap-1 px-2.5 py-1.5 transition ${
                      isSelected
                        ? isDark
                          ? 'bg-[#2962ff]/20 text-white'
                          : 'bg-[#2962ff]/10 text-[#131722]'
                        : isDark
                          ? 'hover:bg-[#1e222d]'
                          : 'hover:bg-[#f4f6fb]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectWatchlist(wl.id);
                        setMenuOpen(false);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: dotHex }}
                      />
                      <span className="truncate text-[11.5px] font-medium">{wl.name}</span>
                      <span className="shrink-0 font-mono text-[10px] text-[#787b86]">
                        {wl.symbols.length}
                      </span>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingId(wl.id);
                          setEditingName(wl.name);
                          setEditingColor(wl.color ?? 'blue');
                        }}
                        title="Rename / change color"
                        className="rounded px-1 py-0.5 text-[10px] text-[#868993] hover:bg-[#2a2e39] hover:text-white"
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDuplicateWatchlist(wl.id);
                        }}
                        title="Duplicate watchlist"
                        className="rounded px-1 py-0.5 text-[10px] text-[#868993] hover:bg-[#2a2e39] hover:text-white"
                      >
                        ⧉
                      </button>
                      {watchlists.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteWatchlist(wl.id);
                          }}
                          title="Delete watchlist"
                          className="rounded px-1 py-0.5 text-[10px] text-[#f23645] hover:bg-[#f23645] hover:text-white"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Inline Create New Watchlist Form */}
            <form
              onSubmit={handleCreateSubmit}
              className={`border-t p-2.5 ${
                isDark ? 'border-[#242936] bg-[#131722]' : 'border-[#eceff5] bg-[#f8f9fd]'
              }`}
            >
              <div className="mb-1.5 text-[10px] font-semibold uppercase text-[#787b86]">
                Create New Watchlist
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Swing Setups, Earnings..."
                  className={`min-w-0 flex-1 rounded border px-2 py-1 text-[11px] outline-none ${
                    isDark
                      ? 'border-[#2a2e39] bg-[#0b0e14] text-white placeholder:text-[#5d606b] focus:border-[#2962ff]'
                      : 'border-[#d1d4dc] bg-white text-[#131722] placeholder:text-[#94a3b8] focus:border-[#2962ff]'
                  }`}
                />
                <button
                  type="submit"
                  disabled={!newName.trim()}
                  className="shrink-0 rounded bg-[#2962ff] px-2 py-1 text-[10.5px] font-semibold text-white hover:bg-[#1e53e5] disabled:opacity-40"
                >
                  Create
                </button>
              </div>
              <div className="mt-2 flex items-center gap-1.5">
                {WATCHLIST_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setNewColor(c.id)}
                    title={c.label}
                    className={`h-3.5 w-3.5 rounded-full border transition ${
                      newColor === c.id ? 'scale-110 border-white ring-1 ring-[#2962ff]' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Sortable Column Header */}
      <div
        className={`grid grid-cols-12 border-b px-3 py-1.5 text-[10px] font-medium uppercase text-[#787b86] ${
          isDark ? 'border-[#1e222d]' : 'border-[#eceff5]'
        }`}
      >
        <button
          type="button"
          onClick={() => toggleSort('symbol')}
          className="col-span-5 text-left hover:text-[#d1d4dc]"
          title="Sort by Symbol"
        >
          Symbol{sortKey === 'symbol' ? (sortDir === 'asc' ? ' ▴' : ' ▾') : ''}
        </button>
        <button
          type="button"
          onClick={() => toggleSort('last')}
          className="col-span-4 text-right hover:text-[#d1d4dc]"
          title="Sort by Last Price"
        >
          Last{sortKey === 'last' ? (sortDir === 'asc' ? ' ▴' : ' ▾') : ''}
        </button>
        <button
          type="button"
          onClick={() => toggleSort('changePct')}
          className="col-span-3 text-right hover:text-[#d1d4dc]"
          title="Sort by % Change"
        >
          Chg%{sortKey === 'changePct' ? (sortDir === 'asc' ? ' ▴' : ' ▾') : ''}
        </button>
      </div>

      {/* Watchlist Symbol Rows */}
      <div className="flex-1 overflow-y-auto">
        {orderedSymbols.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
            <div className="mb-2 text-[11.5px] font-medium text-[#787b86]">
              "{activeList.name}" is empty
            </div>
            <button
              type="button"
              onClick={onOpenSearch}
              className="rounded border border-[#2962ff]/50 bg-[#2962ff]/15 px-3 py-1.5 text-[11px] font-semibold text-[#6aa0ff] hover:bg-[#2962ff]/25"
            >
              + Add Symbols (Ctrl+K)
            </button>
          </div>
        ) : (
          orderedSymbols.map((id, idx) => {
            const sym = findSymbolById(id);
            if (!sym) return null;
            const q = quotes[id];
            const isActive = id === activeSymbolId;
            const pct = q?.changePct ?? 0;
            const color = pct >= 0 ? 'text-[#089981]' : 'text-[#f23645]';

            return (
              <div
                key={id}
                className={`group relative grid w-full grid-cols-12 items-center border-b px-3 py-2 text-left font-mono text-[11px] transition ${
                  isDark ? 'border-[#1a1e2a]' : 'border-[#f0f3fa]'
                } ${
                  isActive
                    ? isDark
                      ? 'bg-[#2962ff]/20'
                      : 'bg-[#2962ff]/10'
                    : isDark
                      ? 'hover:bg-[#1b202e]'
                      : 'hover:bg-[#f4f6fb]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSymbol(sym)}
                  className="col-span-12 grid grid-cols-12 items-center text-left"
                >
                  <div className="col-span-5 overflow-hidden pr-1">
                    <div className={`truncate font-semibold ${isDark ? 'text-white' : 'text-[#131722]'}`}>
                      {sym.ticker}
                    </div>
                    <div className="truncate text-[9.5px] text-[#787b86]">{sym.exchange}</div>
                  </div>
                  <div className={`col-span-4 text-right ${isDark ? 'text-[#d1d4dc]' : 'text-[#131722]'}`}>
                    {q ? q.last.toFixed(sym.precision) : '—'}
                  </div>
                  <div className={`col-span-3 text-right ${q ? color : 'text-[#787b86]'}`}>
                    {q ? `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%` : '—'}
                  </div>
                </button>

                <div
                  className={`absolute top-1/2 right-1 hidden -translate-y-1/2 items-center gap-0.5 rounded px-0.5 py-0.5 group-hover:flex ${
                    isDark ? 'bg-[#131722]/95' : 'bg-white/95 shadow-xs'
                  }`}
                >
                  {sortKey === 'custom' && onMoveSymbol && idx > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveSymbol(id, -1);
                      }}
                      title="Move up"
                      className="rounded px-1 text-[10px] text-[#868993] hover:bg-[#2a2e39] hover:text-white"
                    >
                      ↑
                    </button>
                  )}
                  {sortKey === 'custom' && onMoveSymbol && idx < orderedSymbols.length - 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveSymbol(id, 1);
                      }}
                      title="Move down"
                      className="rounded px-1 text-[10px] text-[#868993] hover:bg-[#2a2e39] hover:text-white"
                    >
                      ↓
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveSymbol(id);
                    }}
                    title={`Remove from "${activeList.name}"`}
                    className="rounded px-1 text-[10px] text-[#f23645] hover:bg-[#f23645] hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
