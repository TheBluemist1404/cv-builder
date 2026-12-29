import previewImage from '/images/cv-builder/landing-page/preview.png';

import { Camera, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';

import { ConfirmDialog } from '@/ui';
import { useGetCvTemplateThumbnail } from '@/hooks/cv-builder';

interface MyTemplateProps {
  id: string;
  thumbnailKey?: string;
  name?: string;
  description?: string;
  supportsPhoto?: boolean;
  handleUseTemplate: () => void;
  handleDeleteSavedTemplate: () => Promise<void> | void;
}

export default function MyTemplate({
  id,
  thumbnailKey,
  name,
  description,
  supportsPhoto = false,
  handleUseTemplate,
  handleDeleteSavedTemplate,
}: MyTemplateProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const deleteBtnRef = useRef<HTMLButtonElement>(null);
  const { data: thumbnailUrl } = useGetCvTemplateThumbnail(id, thumbnailKey);
  const displayName = name?.trim() || 'Untitled template';
  const cleanDescription = (description ?? '')
    .replace(/^\[Category:[^\]]*\]\s*/i, '')
    .trim();

  function handleDeleteSavedTemplateConfirmDialog() {
    setConfirmOpen(true);
  }

  async function handleConfirmDelete() {
    setIsDeleting(true);
    try {
      await handleDeleteSavedTemplate();
      setConfirmOpen(false);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <article className="flex flex-col gap-2.5 rounded-lg border border-line bg-white p-2.5 transition-colors duration-150 ease-out focus-within:border-primary hover:border-primary">
      <div className="aspect-[210/297] max-h-[260px] w-full overflow-hidden rounded-[3px] bg-white ring-1 ring-paper-ring">
        <img
          src={thumbnailUrl || previewImage}
          alt={`${displayName} preview`}
          onError={(event) => {
            if (event.currentTarget.src !== previewImage) {
              event.currentTarget.src = previewImage;
            }
          }}
          className="h-full w-full object-cover object-top"
        />
      </div>

      <div className="flex flex-1 flex-col gap-1">
        <h3 className="truncate text-base font-semibold text-primary">
          {displayName}
        </h3>
        <p className="line-clamp-2 min-h-[36px] text-[13px] leading-[18px] text-tertiary">
          {cleanDescription || 'Saved template from gallery.'}
        </p>
        {supportsPhoto && (
          <div className="pt-0.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary-white px-2 py-0.5 text-[11px] font-medium text-primary">
              <Camera className="size-3" aria-hidden="true" />
              <span>Photo</span>
            </span>
          </div>
        )}
      </div>

      <div className="-mx-2.5 -mb-2.5 mt-auto flex gap-1.5 border-t border-line px-2.5 pt-2 pb-2.5">
        <button
          type="button"
          onClick={handleUseTemplate}
          className="inline-flex h-[34px] flex-1 items-center justify-center rounded-md bg-primary px-3 text-[13px] font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover active:bg-primary-darken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          Use template
        </button>

        <button
          ref={deleteBtnRef}
          type="button"
          onClick={handleDeleteSavedTemplateConfirmDialog}
          aria-label={`Delete ${displayName} from library`}
          title="Delete saved template"
          className="inline-flex size-[34px] shrink-0 items-center justify-center rounded-md border border-line bg-white text-tertiary transition-colors duration-150 ease-out hover:border-red/40 hover:bg-red/10 hover:text-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Remove saved template?"
        description={`Remove "${displayName}" from your saved templates?`}
        confirmLabel="Remove"
        danger
        isPending={isDeleting}
        returnFocusTo={deleteBtnRef}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </article>
  );
}
