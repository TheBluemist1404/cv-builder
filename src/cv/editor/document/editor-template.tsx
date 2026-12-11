import templatePreview from '/images/cv-builder/landing-page/preview.png';

import { useGetCvTemplateThumbnail } from '@/hooks/cv-builder';

interface EditorTemplateProps {
  id: string;
  thumbnailKey?: string;
  name: string;
  description?: string;
  isSelected?: boolean;
  onSelect?: () => void;
}

export default function EditorTemplate({
  id,
  thumbnailKey,
  name,
  description,
  isSelected = false,
  onSelect,
}: EditorTemplateProps) {
  const { data: thumbnailUrl } = useGetCvTemplateThumbnail(id, thumbnailKey);
  const cleanDescription = (description ?? '')
    .replace(/^\[Category:[^\]]*\]\s*/i, '')
    .trim();

  const inner = (
    <>
      <div
        className={`aspect-[210/297] w-full overflow-hidden rounded-[3px] bg-white transition-all duration-150 ${
          isSelected
            ? 'ring-2 ring-primary ring-offset-[3px]'
            : 'ring-1 ring-line group-hover:ring-2 group-hover:ring-primary-lighter'
        }`}
      >
        <img
          src={thumbnailUrl ?? templatePreview}
          alt={`${name} template preview`}
          onError={(event) => {
            if (event.currentTarget.getAttribute('src') !== templatePreview) {
              event.currentTarget.src = templatePreview;
            }
          }}
          className="h-full w-full object-cover object-top"
        />
      </div>
      <span className="mt-2 block line-clamp-2 text-[13px] font-semibold leading-snug text-primary">
        {name}
      </span>
      <span className="mt-0.5 block line-clamp-2 text-xs leading-[17px] text-tertiary">
        {cleanDescription || 'Clean A4 CV template.'}
      </span>
    </>
  );

  if (onSelect) {
    return (
      <button
        type="button"
        onClick={onSelect}
        aria-label={`Use ${name} template`}
        aria-pressed={isSelected}
        className="group flex w-full flex-col rounded-md p-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        {inner}
      </button>
    );
  }

  return <div className="flex flex-col">{inner}</div>;
}
