import previewImage from '/images/cv-builder/landing-page/preview.png';

import { useNavigate } from '@tanstack/react-router';
import { Camera, Check, Loader2, Plus } from 'lucide-react';
import { toast } from 'react-toastify';

import {
  useCreateCvFromTemplate,
  useGetCvTemplateThumbnail,
  useSaveTemplate,
} from '@/hooks/cv-builder';

interface TemplateProps {
  id: string;
  thumbnailKey?: string;
  preview?: string;
  name: string;
  description?: string;
  tags?: string[];
  supportsPhoto?: boolean;
  isSaved?: boolean;
}

export default function Template({
  id,
  thumbnailKey,
  preview = previewImage,
  name,
  description,
  tags = [],
  supportsPhoto = false,
  isSaved = false,
}: TemplateProps) {
  const navigate = useNavigate();
  const { data: thumbnailUrl } = useGetCvTemplateThumbnail(id, thumbnailKey);
  const saveTemplateMutation = useSaveTemplate();
  const createCvMutation = useCreateCvFromTemplate();

  async function handleUseTemplate() {
    try {
      const newCv = await createCvMutation.mutateAsync(id);
      navigate({ to: '/editor/$cv-id', params: { 'cv-id': newCv.id } });
    } catch {
      toast.error('Failed to create CV from template. Please try again.');
    }
  }

  async function handleAddToLibrary() {
    if (isSaved) {
      toast.info('Template is already saved in My Templates.');
      return;
    }

    try {
      await saveTemplateMutation.mutateAsync(id);
      toast.success('Template saved to My Templates.');
    } catch {
      toast.error('Failed to save template to library. Please try again.');
    }
  }

  const cleanDescription = (description ?? '')
    .replace(/^\[Category:[^\]]*\]\s*/i, '')
    .trim();

  return (
    <article className="flex flex-col gap-2.5 rounded-lg border border-line bg-white p-2.5 transition-colors duration-150 ease-out focus-within:border-primary hover:border-primary">
      <div className="aspect-[210/297] max-h-[270px] w-full overflow-hidden rounded-[3px] bg-white ring-1 ring-paper-ring">
        <img
          src={thumbnailUrl || preview}
          alt={`${name} template preview`}
          onError={(event) => {
            if (event.currentTarget.src !== preview) {
              event.currentTarget.src = preview;
            }
          }}
          className="h-full w-full object-cover object-top"
        />
      </div>

      <div className="flex flex-1 flex-col gap-1.5">
        <h3 className="truncate text-base font-semibold text-primary">
          {name}
        </h3>

        <p className="line-clamp-2 min-h-[36px] text-[13px] leading-[18px] text-tertiary">
          {cleanDescription || 'Clean A4 CV template.'}
        </p>

        {(tags.length > 0 || supportsPhoto) && (
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            {supportsPhoto && (
              <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary-white px-2 py-0.5 text-[11px] font-medium text-primary">
                <Camera className="size-3" aria-hidden="true" />
                <span>Photo</span>
              </span>
            )}
            {tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-line px-2 py-0.5 text-xs uppercase text-tertiary"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="-mx-2.5 -mb-2.5 mt-auto flex gap-1.5 border-t border-line px-2.5 pt-2 pb-2.5">
        <button
          type="button"
          disabled={createCvMutation.isPending}
          onClick={handleUseTemplate}
          className="inline-flex h-[34px] flex-1 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-[13px] font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover active:bg-primary-darken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-btn-disabled disabled:text-tertiary"
        >
          {createCvMutation.isPending && (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          )}
          <span>Use template</span>
        </button>

        <button
          type="button"
          disabled={saveTemplateMutation.isPending}
          onClick={handleAddToLibrary}
          aria-label={isSaved ? `${name} saved in library` : `Add ${name} to library`}
          aria-pressed={isSaved}
          title={isSaved ? 'Saved in library' : 'Add to library'}
          className={`inline-flex size-[34px] shrink-0 items-center justify-center rounded-md border transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:text-btn-disabled ${
            isSaved
              ? 'border-primary bg-primary-white text-primary'
              : 'border-line bg-white text-tertiary hover:border-primary hover:bg-primary-white hover:text-primary'
          }`}
        >
          {saveTemplateMutation.isPending ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : isSaved ? (
            <Check className="size-4" aria-hidden="true" />
          ) : (
            <Plus className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </article>
  );
}
