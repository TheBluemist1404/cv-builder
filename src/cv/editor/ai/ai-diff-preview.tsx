import { useMemo, useState } from 'react';

import { computeLineDiff } from './text-diff';

export interface AiDiffPreviewProps {
  beforeText: string;
  afterText: string;
  rationale?: string;
  modelLabel?: string;
  latencyMs?: number;
  onApply: () => void;
  onDiscard: () => void;
  applyLabel?: string;
}

export default function AiDiffPreview({
  beforeText,
  afterText,
  rationale,
  modelLabel,
  latencyMs,
  onApply,
  onDiscard,
  applyLabel = 'Apply changes',
}: AiDiffPreviewProps) {
  const [viewMode, setViewMode] = useState<'diff' | 'clean'>('diff');

  const diffLines = useMemo(
    () => computeLineDiff(beforeText, afterText),
    [afterText, beforeText],
  );

  const metaParts: string[] = [];
  if (modelLabel?.trim()) metaParts.push(modelLabel.trim());
  if (latencyMs !== undefined && Number.isFinite(latencyMs)) {
    metaParts.push(`${(latencyMs / 1000).toFixed(1)}s`);
  }
  const metaBadge = metaParts.join(' · ');

  return (
    <div className="space-y-3 border-t border-line pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Preview format"
          className="inline-flex items-center gap-0.5 rounded-md border border-line bg-ground p-0.5"
        >
          <button
            type="button"
            aria-pressed={viewMode === 'diff'}
            onClick={() => setViewMode('diff')}
            className={`rounded px-2.5 py-1 text-xs font-medium transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              viewMode === 'diff'
                ? 'bg-white font-semibold text-primary ring-1 ring-line'
                : 'text-tertiary hover:text-primary'
            }`}
          >
            Diff
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'clean'}
            onClick={() => setViewMode('clean')}
            className={`rounded px-2.5 py-1 text-xs font-medium transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              viewMode === 'clean'
                ? 'bg-white font-semibold text-primary ring-1 ring-line'
                : 'text-tertiary hover:text-primary'
            }`}
          >
            Clean result
          </button>
        </div>

        {metaBadge && (
          <span className="font-mono text-xs text-tertiary">{metaBadge}</span>
        )}
      </div>

      {rationale?.trim() && (
        <p className="rounded-md border border-line bg-ground px-3 py-2 text-xs leading-relaxed text-tertiary">
          {rationale.trim()}
        </p>
      )}

      {viewMode === 'diff' ? (
        <div className="max-h-[220px] overflow-y-auto rounded-md border border-line bg-white font-mono text-xs leading-relaxed">
          {diffLines.length === 0 ? (
            <p className="px-3.5 py-3 text-tertiary">No changes suggested.</p>
          ) : (
            <div className="divide-y divide-line/40">
              {diffLines.map((line, index) => {
                const rowClass =
                  line.type === 'removed'
                    ? 'bg-red/10 text-red'
                    : line.type === 'added'
                      ? 'bg-green/10 text-green'
                      : 'text-default-text';
                const gutter =
                  line.type === 'removed'
                    ? '-'
                    : line.type === 'added'
                      ? '+'
                      : ' ';

                return (
                  <div
                    key={`${index}-${line.type}`}
                    className={`flex items-start gap-2 px-3 py-1 ${rowClass}`}
                  >
                    <span
                      aria-hidden="true"
                      className="w-3 shrink-0 select-none text-center font-semibold"
                    >
                      {gutter}
                    </span>
                    <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                      {line.text || '\u00A0'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="max-h-[220px] overflow-y-auto rounded-md border border-line bg-white px-3.5 py-3 text-sm leading-relaxed text-default-text whitespace-pre-wrap">
          {afterText}
        </div>
      )}

      <div className="flex items-center justify-end gap-2.5 pt-1">
        <button
          type="button"
          onClick={onDiscard}
          className="inline-flex h-9 items-center justify-center rounded-md border border-line bg-white px-4 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          Discard
        </button>
        <button
          type="button"
          onClick={onApply}
          className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover active:bg-primary-darken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          {applyLabel}
        </button>
      </div>
    </div>
  );
}
