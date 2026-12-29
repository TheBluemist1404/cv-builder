import { Link } from '@tanstack/react-router';
import axios from 'axios';
import { AlertCircle, Loader2, Sparkles } from 'lucide-react';
import { useId, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';

import {
  useAiStudioState,
  useCreateCvVersion,
  useImproveCvText,
} from '@/hooks/cv-builder';
import type {
  AiImproveContext,
  AiImproveMode,
  AiImproveSection,
  AiImproveTextResponse,
} from '@/types/cv-builder';
import { ModalDialog } from '@/ui';

import { useCvEditorStore } from '../cv-editor-store';
import {
  RICH_TEXT_PREFIX,
  richTextToPlainLines,
} from '../document/utils/rich-text';
import AiDiffPreview from './ai-diff-preview';

export interface InlineAiImproveButtonProps {
  section: AiImproveSection;
  itemLabel: string;
  value: string;
  context?: AiImproveContext;
  onApply: (improvedText: string) => void;
}

const SECTION_TITLES: Record<AiImproveSection, string> = {
  summary: 'Improve professional summary',
  workExperience: 'Improve work experience',
  project: 'Improve project',
  education: 'Improve education',
  customSection: 'Improve custom section',
};

const MODE_OPTIONS: Array<{ id: AiImproveMode; label: string }> = [
  { id: 'impact', label: 'Stronger impact' },
  { id: 'tighten', label: 'Tighten' },
  { id: 'ats', label: 'ATS clarity' },
  { id: 'custom', label: 'Custom' },
];

function extractImproveErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const serverMessage = (
      error.response?.data as { message?: string | string[] } | undefined
    )?.message;
    if (Array.isArray(serverMessage) && serverMessage.length > 0) {
      return serverMessage.join('. ');
    }
    if (typeof serverMessage === 'string' && serverMessage.trim()) {
      return serverMessage.trim();
    }
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }

  return 'Unable to generate an AI suggestion right now. Please try again.';
}

export function InlineAiImproveButton({
  section,
  itemLabel,
  value,
  context,
  onApply,
}: InlineAiImproveButtonProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const instructionId = useId();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AiImproveMode>('impact');
  const [instruction, setInstruction] = useState('');
  const [result, setResult] = useState<AiImproveTextResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const cvId = useCvEditorStore((state) => state.cvId);
  const { data: studioState } = useAiStudioState();
  const improveMutation = useImproveCvText();
  const createVersionMutation = useCreateCvVersion();

  const plainText = useMemo(() => richTextToPlainLines(value), [value]);
  const isTextEmpty = plainText.trim().length === 0;
  const hasRichFormatting = value.startsWith(RICH_TEXT_PREFIX);

  const activeProviderId = studioState?.config?.provider;
  const isHeuristic = activeProviderId === 'heuristic';
  const activeProviderMeta = studioState?.providers?.find(
    (p) => p.id === activeProviderId,
  );
  const activeProviderLabel =
    activeProviderMeta?.label ?? activeProviderId ?? 'Local AI';
  const activeModel =
    activeProviderId === 'ollama'
      ? studioState?.config?.ollamaModel?.trim()
      : activeProviderId === 'heuristic'
        ? ''
        : studioState?.config?.cliModel?.trim();

  function resetModalState() {
    setMode('impact');
    setInstruction('');
    setResult(null);
    setErrorMessage('');
  }

  function handleOpen() {
    resetModalState();
    setOpen(true);
  }

  function handleClose() {
    if (improveMutation.isPending) return;
    setOpen(false);
    resetModalState();
  }

  async function handleGenerate() {
    if (improveMutation.isPending || isHeuristic) return;
    if (mode === 'custom' && !instruction.trim()) return;

    setErrorMessage('');
    try {
      const response = await improveMutation.mutateAsync({
        section,
        text: plainText,
        mode,
        instruction: instruction.trim() || undefined,
        context,
      });
      setResult(response);
    } catch (error) {
      setErrorMessage(extractImproveErrorMessage(error));
    }
  }

  function handleApply() {
    if (!result) return;
    if (cvId) {
      void createVersionMutation
        .mutateAsync({
          cvId,
          source: 'ai-before-apply',
          label: `Before AI edit · ${itemLabel}`.slice(0, 120),
        })
        .catch(() => undefined);
    }
    onApply(result.improvedText);
    setOpen(false);
    resetModalState();
    toast.success('Applied AI suggestion');
  }

  const isGenerateDisabled =
    improveMutation.isPending ||
    isHeuristic ||
    (mode === 'custom' && !instruction.trim());

  const resultModelLabel = result
    ? (() => {
        const providerLabel =
          studioState?.providers?.find((p) => p.id === result.provider)
            ?.label ?? result.provider;
        return result.model
          ? `${providerLabel} · ${result.model}`
          : providerLabel;
      })()
    : undefined;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={isTextEmpty}
        title={
          isTextEmpty ? 'Add some text first to improve with AI' : undefined
        }
        onClick={handleOpen}
        className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-line bg-white px-2.5 text-xs font-medium text-primary transition-colors duration-150 ease-out hover:border-primary hover:bg-primary-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Sparkles className="size-3.5" aria-hidden="true" />
        <span>Improve with AI</span>
      </button>

      <ModalDialog
        open={open}
        onClose={handleClose}
        title={SECTION_TITLES[section]}
        description={itemLabel}
        size="xl"
        disableClose={improveMutation.isPending}
        returnFocusTo={triggerRef}
      >
        <div className="space-y-3">
          {/* Active model bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-ground px-3 py-2 text-xs">
            <span className="font-mono text-tertiary">
              Using {activeProviderLabel}
              {activeModel ? ` · ${activeModel}` : ''}
            </span>
            <Link
              to="/studio"
              className="font-medium text-primary underline underline-offset-2 hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Change in Studio
            </Link>
          </div>

          {isHeuristic && (
            <div className="rounded-md border border-line bg-ground px-3 py-2 text-xs text-tertiary">
              Select an AI model in{' '}
              <Link
                to="/studio"
                className="font-medium text-primary underline underline-offset-2"
              >
                Studio
              </Link>{' '}
              to generate suggestions (currently set to Rule-based offline).
            </div>
          )}

          {/* Mode selector pills */}
          <div className="space-y-1.5">
            <span className="block text-[13px] font-semibold text-tertiary">
              Rewrite goal
            </span>
            <div
              role="radiogroup"
              aria-label="Improvement mode"
              className="flex flex-wrap gap-1.5"
            >
              {MODE_OPTIONS.map((option) => {
                const isSelected = mode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={improveMutation.isPending}
                    onClick={() => setMode(option.id)}
                    className={`inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 ${
                      isSelected
                        ? 'border-primary bg-primary-white font-semibold text-primary ring-1 ring-primary'
                        : 'border-line bg-white text-tertiary hover:border-primary-light hover:text-primary'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional/custom instruction */}
          <div>
            <label
              htmlFor={instructionId}
              className="block text-[13px] font-semibold text-tertiary"
            >
              {mode === 'custom'
                ? 'Instruction'
                : 'Additional guidance (optional)'}
            </label>
            <textarea
              id={instructionId}
              rows={2}
              value={instruction}
              disabled={improveMutation.isPending}
              onChange={(event) => setInstruction(event.target.value)}
              placeholder={
                mode === 'custom'
                  ? 'Describe how to rewrite this text…'
                  : 'Optional focus, e.g. emphasize distributed systems or leadership'
              }
              className="mt-1.5 w-full resize-none rounded-md border border-line-strong bg-white px-3 py-2 text-sm leading-relaxed text-default-text placeholder:text-placeholder transition-colors duration-150 ease-out hover:border-primary-light focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45 disabled:bg-ground"
            />
          </div>

          {hasRichFormatting && (
            <p className="text-xs text-tertiary">
              Applying will replace inline bold, italic, or underline formatting with plain text.
            </p>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-red/25 bg-red/10 px-3 py-2 text-xs text-red"
            >
              <AlertCircle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5">
            {!result && (
              <button
                type="button"
                disabled={improveMutation.isPending}
                onClick={handleClose}
                className="inline-flex h-9 items-center justify-center rounded-md border border-line bg-white px-4 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              disabled={isGenerateDisabled}
              onClick={() => void handleGenerate()}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover active:bg-primary-darken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-btn-disabled disabled:text-tertiary"
            >
              {improveMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="size-4" aria-hidden="true" />
              )}
              <span>
                {improveMutation.isPending
                  ? 'Generating…'
                  : result
                    ? 'Regenerate'
                    : 'Generate suggestion'}
              </span>
            </button>
          </div>

          {result && (
            <AiDiffPreview
              beforeText={plainText}
              afterText={result.improvedText}
              rationale={result.rationale}
              modelLabel={resultModelLabel}
              latencyMs={result.latencyMs}
              onApply={handleApply}
              onDiscard={handleClose}
            />
          )}
        </div>
      </ModalDialog>
    </>
  );
}
