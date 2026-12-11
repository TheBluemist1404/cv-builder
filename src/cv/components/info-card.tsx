import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronDown, GripVertical, Trash2 } from 'lucide-react';
import React, { useRef, useState } from 'react';

import { ConfirmDialog } from '@/ui';

interface InfoCardProps {
  id?: string;
  header: string;
  subheader?: string;
  defaultOpen?: boolean;
  handleDelete?: () => void;
  children?: React.ReactNode;
}

export default function InfoCard({
  id,
  header,
  subheader,
  defaultOpen = false,
  handleDelete,
  children,
}: InfoCardProps) {
  const [open, setOpen] = useState<boolean>(defaultOpen);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState<boolean>(false);
  const deleteBtnRef = useRef<HTMLButtonElement>(null);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: id ?? header });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`mb-1.5 overflow-hidden rounded-md border bg-white transition-shadow ${
        isDragging ? 'relative z-20 border-primary shadow-lg' : 'border-line'
      }`}
    >
      <div className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-1.5 p-2 pl-1.5 hover:bg-ground/50">
        <button
          type="button"
          aria-label={`Reorder ${header}`}
          {...attributes}
          {...listeners}
          className="inline-flex size-7 cursor-grab items-center justify-center rounded text-primary-light transition-colors duration-150 ease-out hover:bg-primary-white hover:text-primary active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <GripVertical className="size-4" aria-hidden="true" />
        </button>

        <h3 className="min-w-0">
          <button
            type="button"
            aria-expanded={open}
            aria-label={`Toggle ${header} details`}
            onClick={() => setOpen((prev) => !prev)}
            className="flex w-full min-w-0 flex-col rounded py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="truncate text-[15px] font-semibold text-default-text">
              {header}
            </span>
            {subheader && (
              <span className="truncate font-mono text-xs text-tertiary">
                {subheader}
              </span>
            )}
          </button>
        </h3>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={open ? `Collapse ${header}` : `Expand ${header}`}
            onClick={() => setOpen((prev) => !prev)}
            className="inline-flex size-7 items-center justify-center rounded text-primary-light transition-colors duration-150 ease-out hover:bg-primary-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ChevronDown
              className={`size-4 transition-transform duration-150 ${
                open ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          <button
            ref={deleteBtnRef}
            type="button"
            aria-label={`Delete ${header}`}
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex size-7 items-center justify-center rounded text-tertiary transition-colors duration-150 ease-out hover:bg-red/10 hover:text-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {open && <div className="pt-1 pr-3.5 pb-3.5 pl-10">{children}</div>}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete entry?"
        description={`Permanently remove "${header}"?`}
        confirmLabel="Delete"
        danger
        returnFocusTo={deleteBtnRef}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          handleDelete?.();
        }}
      />
    </div>
  );
}
