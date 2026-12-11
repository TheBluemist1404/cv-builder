import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  restrictToParentElement,
  restrictToVerticalAxis,
} from '@dnd-kit/modifiers';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { ChevronDown } from 'lucide-react';
import React, { useId, useState } from 'react';

interface SortableItem {
  id: string;
}

interface InfoBoxWrapperProps<T extends SortableItem> {
  sectionId?: string;
  indexNumber?: string;
  title: string;
  countLabel?: string;
  items?: T[];
  setItems?: (items: T[]) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (nextOpen: boolean) => void;
  children: React.ReactNode;
}

export default function InfoBoxWrapper<T extends SortableItem>({
  sectionId,
  indexNumber,
  title,
  countLabel,
  items,
  setItems,
  open,
  defaultOpen = false,
  onOpenChange,
  children,
}: InfoBoxWrapperProps<T>) {
  const panelId = useId();
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isOpen = open !== undefined ? open : internalOpen;

  const setOpen = (next: boolean) => {
    if (onOpenChange) {
      onOpenChange(next);
    }
    if (open === undefined) {
      setInternalOpen(next);
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  function handleDragEnd(event: DragEndEvent) {
    if (!items || !setItems) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = items.findIndex((item) => item.id === active.id);
    const newIndex = items.findIndex((item) => item.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    setItems(arrayMove(items, oldIndex, newIndex));
  }

  return (
    <section
      id={sectionId}
      className="scroll-mt-[68px] overflow-hidden rounded-lg border border-line bg-white"
    >
      <h2>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => setOpen(!isOpen)}
          className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors duration-150 ease-out hover:bg-ground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
        >
          {indexNumber && (
            <span className="w-5 shrink-0 font-mono text-xs text-tertiary">
              {indexNumber}
            </span>
          )}
          <span className="min-w-0 flex-1 truncate text-[17px] font-semibold text-primary">
            {title}
          </span>
          {countLabel !== undefined && (
            <span className="shrink-0 font-mono text-[13px] text-tertiary">
              {countLabel}
            </span>
          )}
          <ChevronDown
            className={`size-4 shrink-0 text-primary-light transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      </h2>

      {isOpen && (
        <div id={panelId} className="border-t border-line px-3.5 pt-3.5 pb-4">
          {items && setItems ? (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              modifiers={[restrictToVerticalAxis, restrictToParentElement]}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={items.map((item) => item.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-1.5">{children}</div>
              </SortableContext>
            </DndContext>
          ) : (
            children
          )}
        </div>
      )}
    </section>
  );
}
