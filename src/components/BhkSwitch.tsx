'use client';
import { useId } from 'react';
import type { Bhk } from '@/content/projects';

/** Segmented radio group: native radios give arrow-key navigation for free. */
export function BhkSwitch({ value, onChange, label }: { value: Bhk; onChange: (b: Bhk) => void; label: string }) {
  const name = useId();
  return (
    <fieldset className="segmented">
      <legend className="visually-hidden">{label}: number of bedrooms</legend>
      {([3, 4] as Bhk[]).map((b) => (
        <label key={b} className="segmented__opt">
          <input type="radio" name={name} value={b} checked={value === b} onChange={() => onChange(b)} />
          <span>{b} BHK</span>
        </label>
      ))}
    </fieldset>
  );
}
