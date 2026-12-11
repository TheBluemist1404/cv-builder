import { Loader2 } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from 'react';

import { ModalDialog } from '@/ui';

const MAX_TITLE_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 280;

interface EditCvDetailsDialogProps {
  open: boolean;
  initialTitle?: string;
  initialDescription?: string;
  isPending?: boolean;
  returnFocusTo?: RefObject<HTMLElement | null>;
  onClose: () => void;
  onSave: (values: { title: string; description: string }) => Promise<void> | void;
}

export default function EditCvDetailsDialog({
  open,
  initialTitle = '',
  initialDescription = '',
  isPending = false,
  returnFocusTo,
  onClose,
  onSave,
}: EditCvDetailsDialogProps) {
  const titleInputId = useId();
  const descriptionInputId = useId();
  const titleInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);

  useEffect(() => {
    if (!open) return;
    setTitle(initialTitle.slice(0, MAX_TITLE_LENGTH));
    setDescription(initialDescription.slice(0, MAX_DESCRIPTION_LENGTH));
  }, [initialDescription, initialTitle, open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    await onSave({
      title: title.trim(),
      description: description.trim(),
    });
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Edit CV details"
      description="Update the title and summary shown on your library card and any active share preview."
      size="md"
      disableClose={isPending}
      initialFocusRef={titleInputRef}
      returnFocusTo={returnFocusTo}
    >
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        <div className="flex flex-col">
          <label
            htmlFor={titleInputId}
            className="text-[13px] font-semibold text-tertiary"
          >
            Title
          </label>
          <input
            ref={titleInputRef}
            id={titleInputId}
            type="text"
            maxLength={MAX_TITLE_LENGTH}
            value={title}
            placeholder="Untitled"
            disabled={isPending}
            onChange={(event) => setTitle(event.target.value)}
            className="mt-1.5 h-10 w-full rounded-md border border-line-strong bg-white px-3 text-base text-default-text placeholder:text-placeholder transition-colors duration-150 ease-out hover:border-primary-light focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45 disabled:cursor-not-allowed disabled:bg-ground"
          />
        </div>

        <div className="flex flex-col">
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor={descriptionInputId}
              className="text-[13px] font-semibold text-tertiary"
            >
              Description
            </label>
            <span className="font-mono text-xs text-tertiary">
              {description.length} / {MAX_DESCRIPTION_LENGTH}
            </span>
          </div>
          <textarea
            id={descriptionInputId}
            rows={3}
            maxLength={MAX_DESCRIPTION_LENGTH}
            value={description}
            placeholder="Short summary, e.g. Tailored for Staff Frontend roles"
            disabled={isPending}
            onChange={(event) => setDescription(event.target.value)}
            className="mt-1.5 w-full resize-none rounded-md border border-line-strong bg-white px-3 py-2 text-sm leading-relaxed text-default-text placeholder:text-placeholder transition-colors duration-150 ease-out hover:border-primary-light focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45 disabled:cursor-not-allowed disabled:bg-ground"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            className="inline-flex h-9 items-center justify-center rounded-md border border-line bg-white px-4 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover active:bg-primary-darken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending && (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            )}
            <span>{isPending ? 'Saving…' : 'Save changes'}</span>
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
