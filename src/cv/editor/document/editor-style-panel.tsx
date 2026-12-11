import { Check, RotateCcw, Slash } from 'lucide-react';

import type { CvStyleType } from '@/types/cv-builder';

import {
  CV_ACCENT_COLORS,
  CV_FONT_FAMILIES,
  CV_PAGE_MARGINS,
  type CvPageMarginOption,
  getSwatchStyle,
} from '../../constants/cv-style';

interface EditorStylePanelProps {
  style?: CvStyleType;
  onChange: (nextStyle: CvStyleType) => void;
}

const ORDERED_PAGE_MARGINS: CvPageMarginOption[] = (
  ['compact', '', 'spacious'] as const
)
  .map((value) => CV_PAGE_MARGINS.find((option) => option.value === value))
  .filter((option): option is CvPageMarginOption => Boolean(option));

export default function EditorStylePanel({
  style,
  onChange,
}: EditorStylePanelProps) {
  const activeColor = style?.accentColor ?? '';
  const activeFont = style?.fontFamily ?? '';
  const activeMargin = style?.pageMargin ?? '';
  const hasOverrides = Boolean(activeColor || activeFont || activeMargin);

  function updateStyleField<K extends keyof CvStyleType>(
    key: K,
    value: CvStyleType[K],
  ) {
    const next: CvStyleType = { ...style };
    if (value) {
      next[key] = value;
    } else {
      delete next[key];
    }
    onChange(next);
  }

  return (
    <div className="px-6 pt-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-xs text-tertiary">
          Override accent color, typography, and page margins for this CV.
        </p>
        {hasOverrides && (
          <button
            type="button"
            onClick={() => onChange({})}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-white px-2.5 py-1 text-xs font-medium text-primary transition-colors duration-150 ease-out hover:border-primary hover:bg-primary-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            <span>Reset to template defaults</span>
          </button>
        )}
      </div>

      <section aria-labelledby="style-accent-heading" className="mt-6">
        <h2
          id="style-accent-heading"
          className="text-sm font-semibold text-primary"
        >
          Accent color
        </h2>
        <p className="mt-0.5 text-xs text-tertiary">
          Applies to headings, rules, and section highlights.
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {CV_ACCENT_COLORS.map((option) => {
            const isSelected = activeColor === option.value;
            return (
              <button
                key={option.label}
                type="button"
                aria-pressed={isSelected}
                aria-label={`Accent color: ${option.label}`}
                onClick={() => updateStyleField('accentColor', option.value)}
                className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
                  isSelected
                    ? 'border-primary bg-primary-white ring-2 ring-primary/20'
                    : 'border-line bg-white hover:border-primary-light hover:bg-ground'
                }`}
              >
                {option.value ? (
                  <span
                    style={getSwatchStyle(option)}
                    aria-hidden="true"
                    className="inline-flex size-5 shrink-0 items-center justify-center rounded-full ring-1 ring-black/15"
                  >
                    {isSelected && (
                      <Check
                        className="size-3 text-white"
                        strokeWidth={2.5}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                ) : (
                  <span
                    aria-hidden="true"
                    className="inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-line-strong bg-ground"
                  >
                    <Slash
                      className="size-3 text-tertiary"
                      aria-hidden="true"
                    />
                  </span>
                )}
                <span className="min-w-0 truncate text-xs font-medium text-default-text">
                  {option.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="style-font-heading" className="mt-7">
        <h2
          id="style-font-heading"
          className="text-sm font-semibold text-primary"
        >
          Typography
        </h2>
        <p className="mt-0.5 text-xs text-tertiary">
          Choose a document typeface or keep the template’s own pairing.
        </p>

        <div
          role="radiogroup"
          aria-labelledby="style-font-heading"
          className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2"
        >
          {CV_FONT_FAMILIES.map((option) => {
            const isSelected = activeFont === option.value;
            return (
              <button
                key={option.label}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => updateStyleField('fontFamily', option.value)}
                className={`flex items-start justify-between gap-3 rounded-lg border p-3 text-left transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
                  isSelected
                    ? 'border-primary bg-primary-white ring-1 ring-primary'
                    : 'border-line bg-white hover:border-primary-light hover:bg-ground'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-primary">
                    {option.label}
                  </div>
                  <div className="mt-0.5 text-xs text-tertiary">
                    {option.preview}
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={`mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full border ${
                    isSelected
                      ? 'border-primary bg-primary text-white'
                      : 'border-line-strong bg-white'
                  }`}
                >
                  {isSelected && <Check className="size-2.5" strokeWidth={3} />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="style-margin-heading" className="mt-7">
        <h2
          id="style-margin-heading"
          className="text-sm font-semibold text-primary"
        >
          Page margins
        </h2>
        <p className="mt-0.5 text-xs text-tertiary">
          Adjust whitespace around the A4 page frame.
        </p>

        <div
          role="radiogroup"
          aria-labelledby="style-margin-heading"
          className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3"
        >
          {ORDERED_PAGE_MARGINS.map((option) => {
            const isSelected = activeMargin === option.value;
            return (
              <button
                key={option.label}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => updateStyleField('pageMargin', option.value)}
                className={`flex flex-col justify-between rounded-lg border p-3 text-left transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
                  isSelected
                    ? 'border-primary bg-primary-white ring-1 ring-primary'
                    : 'border-line bg-white hover:border-primary-light hover:bg-ground'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-primary">
                    {option.label}
                  </span>
                  {isSelected && (
                    <Check
                      className="size-3.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <span className="mt-1 text-xs text-tertiary">{option.hint}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
