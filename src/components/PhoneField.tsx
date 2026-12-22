'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { getCountries, getCountryCallingCode, AsYouType, type CountryCode } from 'libphonenumber-js/min';

interface Country {
  code: CountryCode;
  name: string;
  dial: string;
}

/** India first, then countries many Kerala buyers call from. */
const PINNED: CountryCode[] = ['IN', 'AE', 'SA', 'QA', 'OM', 'KW', 'BH', 'GB', 'US', 'CA', 'AU', 'SG'];

let cache: Country[] | null = null;
function countries(): Country[] {
  if (cache) return cache;
  const names = new Intl.DisplayNames(['en-IN'], { type: 'region' });
  const all = getCountries().map((code) => ({ code, name: names.of(code) ?? code, dial: getCountryCallingCode(code) }));
  all.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const pinned = PINNED.map((c) => all.find((x) => x.code === c)!).filter(Boolean);
  cache = [...pinned, ...all.filter((c) => !PINNED.includes(c.code))];
  return cache;
}

function flag(code: string): string {
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function PhoneField({
  id,
  country,
  onCountry,
  value,
  onChange,
  error,
  describedBy,
  required,
}: {
  id: string;
  country: string;
  onCountry: (c: CountryCode) => void;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  describedBy?: string;
  required?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const current = useMemo(() => countries().find((c) => c.code === country) ?? countries()[0], [country]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\+/, '');
    if (!q) return countries();
    return countries().filter((c) => c.name.toLowerCase().includes(q) || c.dial.startsWith(q) || c.code.toLowerCase() === q);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    setActive(0);
    searchRef.current?.focus();
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  useEffect(() => {
    document.getElementById(`${listId}-opt-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, listId]);

  const choose = (c: Country) => {
    onCountry(c.code);
    setOpen(false);
    setQuery('');
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  };

  return (
    <div className="phone" ref={wrapRef}>
      <button
        ref={triggerRef}
        type="button"
        className="phone__country"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Country code: ${current.name} +${current.dial}. Change country`}
        onClick={() => setOpen((o) => !o)}
      >
        <span aria-hidden="true">{flag(current.code)}</span>
        <span>+{current.dial}</span>
        <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
          <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </button>
      <input
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        className="input phone__number"
        value={value}
        required={required}
        aria-required={required}
        aria-invalid={!!error}
        aria-describedby={describedBy}
        onChange={(e) => onChange(e.target.value)}
        onBlur={(e) => {
          const formatted = new AsYouType(current.code).input(e.target.value);
          if (formatted && formatted !== e.target.value) onChange(formatted);
        }}
      />
      {open && (
        <div className="phone__popover">
          <label className="visually-hidden" htmlFor={`${listId}-search`}>
            Search countries
          </label>
          <input
            ref={searchRef}
            id={`${listId}-search`}
            className="input phone__search"
            placeholder="Search country or code"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={filtered[active] ? `${listId}-opt-${active}` : undefined}
            aria-autocomplete="list"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, filtered.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                if (filtered[active]) choose(filtered[active]);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                setOpen(false);
                triggerRef.current?.focus();
              }
            }}
          />
          <ul id={listId} role="listbox" aria-label="Countries" className="phone__list">
            {filtered.length === 0 && <li className="phone__empty">No matching country</li>}
            {filtered.map((c, i) => (
              <li
                key={c.code}
                id={`${listId}-opt-${i}`}
                role="option"
                aria-selected={c.code === current.code}
                className={`phone__option${i === active ? ' is-active' : ''}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(c)}
              >
                <span aria-hidden="true">{flag(c.code)}</span>
                <span className="phone__option-name">{c.name}</span>
                <span className="phone__option-dial">+{c.dial}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
