import { useId, useRef } from 'react';
import { Search, X } from 'lucide-react';

/**
 * Search input with an icon and a clear button. `label` is always the accessible name; it is shown
 * above the field only with `showLabel` (use that when the field sits beside labelled selects).
 */
export function SearchField({
  label,
  value,
  onChange,
  clearLabel,
  placeholder,
  showLabel = false,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Accessible name of the clear button, e.g. "Clear search". */
  clearLabel: string;
  /** Defaults to the label when the label is not shown. */
  placeholder?: string;
  showLabel?: boolean;
  maxLength?: number;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="tc-field tc-search">
      <label className={showLabel ? 'tc-field__label' : 'tc-visually-hidden'} htmlFor={id}>
        {label}
      </label>
      <div className="tc-input-wrap">
        <span className="tc-input-icon tc-input-icon--leading" aria-hidden="true">
          <Search size={18} />
        </span>
        <input
          ref={input}
          id={id}
          type="search"
          className="tc-input tc-input--with-icon tc-input--with-action"
          value={value}
          placeholder={placeholder ?? (showLabel ? undefined : label)}
          maxLength={maxLength}
          autoComplete="off"
          enterKeyHint="search"
          onChange={(e) => onChange(e.target.value)}
        />
        {value ? (
          <span className="tc-input-action">
            <button
              type="button"
              className="tc-icon-button"
              aria-label={clearLabel}
              onClick={() => {
                onChange('');
                input.current?.focus();
              }}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </span>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Filter chips: one active filter, shown as pressed buttons. Use it to narrow a list; use
 * SegmentedControl for a form value with 2–4 options and Select for long lists.
 */
export function ChipGroup<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: V;
  options: ReadonlyArray<{ value: V; label: string; count?: number }>;
  onChange: (value: V) => void;
}) {
  return (
    <div className="tc-chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="tc-chip"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
          {o.count !== undefined ? <span className="tc-chip__count">{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}
