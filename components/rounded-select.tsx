'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type SelectOption = { value: string; label: string };

export default function RoundedSelect({
  value,
  onChange,
  options,
  placeholder = 'Pilih...',
  disabled = false,
  searchable,
  size = 'md',
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  options: readonly SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  searchable?: boolean;
  size?: 'sm' | 'md';
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; width: number; maxHeight: number }>({
    top: 0,
    left: 0,
    width: 200,
    maxHeight: 260,
  });

  const btnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const enableSearch = searchable ?? options.length >= 10;

  useEffect(() => { setMounted(true); }, []);

  const selected = useMemo(() => options.find((o) => o.value === value), [options, value]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q));
  }, [options, query]);

  function recalc() {
    const el = btnRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const margin = 10;
    const gap = 6;
    const below = window.innerHeight - rect.bottom - margin - gap;
    const above = rect.top - margin - gap;
    const openUp = below < 190 && above > below;
    const width = Math.min(window.innerWidth - margin * 2, Math.max(rect.width, 160));
    const left = Math.max(margin, Math.min(rect.left, window.innerWidth - margin - width));
    const maxHeight = Math.max(120, Math.min(280, openUp ? above : below));
    setPos({
      top: openUp ? undefined : rect.bottom + gap,
      bottom: openUp ? window.innerHeight - rect.top + gap : undefined,
      left,
      width,
      maxHeight,
    });
  }

  useEffect(() => {
    if (!open) return;
    recalc();
    const onDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (btnRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown, { passive: true });
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', recalc);
    window.addEventListener('scroll', recalc, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', recalc);
      window.removeEventListener('scroll', recalc, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, options.length]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  return (
    <div className="rselect-wrap">
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`rselect-trigger ${size === 'sm' ? 'sm' : ''} ${open ? 'open' : ''}`}
      >
        <span className={`rselect-text ${selected ? '' : 'placeholder'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke={open ? '#0f5132' : '#405247'}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.18s ease' }}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            className="rselect-menu no-print"
            style={{
              position: 'fixed',
              top: pos.top !== undefined ? `${pos.top}px` : undefined,
              bottom: pos.bottom !== undefined ? `${pos.bottom}px` : undefined,
              left: `${pos.left}px`,
              width: `${pos.width}px`,
              maxHeight: `${pos.maxHeight}px`,
            }}
          >
            {enableSearch && (
              <input
                type="text"
                className="rselect-search"
                placeholder="Cari pilihan..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            )}
            <div className="rselect-list">
              {filtered.length === 0 ? (
                <div className="muted" style={{ textAlign: 'center', padding: '10px 6px' }}>Tidak ditemukan.</div>
              ) : (
                filtered.map((opt) => (
                  <button
                    key={`${opt.value}::${opt.label}`}
                    type="button"
                    role="option"
                    aria-selected={opt.value === value}
                    className={`rselect-opt ${opt.value === value ? 'selected' : ''}`}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{opt.label}</span>
                    {opt.value === value && <span style={{ color: '#f6df97', fontSize: 11 }}>✓</span>}
                  </button>
                ))
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
