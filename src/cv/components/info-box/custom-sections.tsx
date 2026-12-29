import type { CustomSectionType } from '@/types/cv-builder';
import { Plus } from 'lucide-react';

import { createEmptyCustomSection } from '../../constants/default-cv';
import { InlineAiImproveButton } from '../../editor/ai/inline-ai-improver';
import { useCvEditorStore } from '../../editor/cv-editor-store';
import { stripRichText } from '../../editor/document/utils/rich-text';
import InfoBoxWrapper from '../info-box-wrapper';
import InfoCard from '../info-card';
import InputField from '../input-field';
import RichTextEditor from '../rich-text-editor';
import type { SectionBoxProps } from './personal-details';

interface InfoCardContentProps {
  customSection: CustomSectionType;
  targetRole?: string;
  setCustomSection: (updatedCustomSection: CustomSectionType) => void;
}

function InfoCardContent({
  customSection,
  targetRole,
  setCustomSection,
}: InfoCardContentProps) {
  function updateField<K extends keyof CustomSectionType>(
    key: K,
    value: CustomSectionType[K],
  ) {
    setCustomSection({
      ...customSection,
      [key]: value,
    });
  }

  return (
    <div className="space-y-4">
      <InputField
        label="Section title"
        value={customSection.sectionTitle}
        placeholder="e.g. Publications, Languages, Certifications"
        onChange={(e) => updateField('sectionTitle', e.target.value)}
      />
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-tertiary">
            Content
          </span>
          <InlineAiImproveButton
            section="customSection"
            itemLabel={customSection.sectionTitle || 'Custom section'}
            value={customSection.sectionContent}
            context={{
              sectionTitle: customSection.sectionTitle,
              targetRole,
            }}
            onApply={(next) => updateField('sectionContent', next)}
          />
        </div>
        <RichTextEditor
          initialValue={customSection.sectionContent}
          updateFn={(content) => updateField('sectionContent', content)}
          placeholder="Add section entries or notes…"
        />
      </div>
    </div>
  );
}

export default function CustomSections({
  sectionId = 'section-custom-sections',
  indexNumber = '08',
  open,
  onOpenChange,
}: SectionBoxProps) {
  const customSections =
    useCvEditorStore((state) => state.cv?.customSections) ?? [];
  const targetRole =
    useCvEditorStore((state) => state.cv?.personalDetails?.jobTitle) ||
    undefined;
  const updateCvField = useCvEditorStore((state) => state.updateCvField);

  function setCustomSections(newCustomSections: CustomSectionType[]) {
    updateCvField('customSections', newCustomSections);
  }

  function handleAddCustomSection() {
    setCustomSections([...customSections, createEmptyCustomSection()]);
  }

  const countLabel =
    customSections.length === 1
      ? '1 item'
      : `${customSections.length} items`;

  return (
    <InfoBoxWrapper
      sectionId={sectionId}
      indexNumber={indexNumber}
      title="Custom sections"
      countLabel={countLabel}
      items={customSections}
      setItems={setCustomSections}
      open={open}
      onOpenChange={onOpenChange}
    >
      {customSections.map((customSection) => {
        const subheader = stripRichText(customSection.sectionContent);
        return (
          <InfoCard
            key={customSection.id}
            id={customSection.id}
            header={customSection.sectionTitle || 'Untitled section'}
            subheader={subheader || undefined}
            handleDelete={() =>
              setCustomSections(
                customSections.filter((item) => item.id !== customSection.id),
              )
            }
          >
            <InfoCardContent
              customSection={customSection}
              targetRole={targetRole}
              setCustomSection={(updatedCustomSection) =>
                setCustomSections(
                  customSections.map((item) =>
                    item.id === customSection.id ? updatedCustomSection : item,
                  ),
                )
              }
            />
          </InfoCard>
        );
      })}

      <button
        type="button"
        onClick={handleAddCustomSection}
        className="mt-2 flex h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-primary-lighter text-sm font-semibold text-primary transition-colors duration-150 ease-out hover:border-primary hover:bg-primary-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <Plus className="size-4" aria-hidden="true" />
        <span>Add custom section</span>
      </button>
    </InfoBoxWrapper>
  );
}
