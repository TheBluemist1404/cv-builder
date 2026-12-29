import type { ProfessionalSummaryType } from '@/types/cv-builder';

import { InlineAiImproveButton } from '../../editor/ai/inline-ai-improver';
import { useCvEditorStore } from '../../editor/cv-editor-store';
import InfoBoxWrapper from '../info-box-wrapper';
import RichTextEditor from '../rich-text-editor';
import type { SectionBoxProps } from './personal-details';

export default function ProfessionalSummary({
  sectionId = 'section-professional-summary',
  indexNumber = '02',
  open,
  onOpenChange,
}: SectionBoxProps) {
  const professionalSummary = useCvEditorStore(
    (state) => state.cv?.professionalSummary,
  );
  const targetRole =
    useCvEditorStore((state) => state.cv?.personalDetails?.jobTitle) ||
    undefined;
  const updateCvField = useCvEditorStore((state) => state.updateCvField);

  function setProfessionalSummary(newSummary: ProfessionalSummaryType) {
    updateCvField('professionalSummary', newSummary);
  }

  return (
    <InfoBoxWrapper
      sectionId={sectionId}
      indexNumber={indexNumber}
      title="Professional summary"
      open={open}
      onOpenChange={onOpenChange}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <p className="text-[13px] text-tertiary">
          Two to four short sentences: the role you want, what you did and the results that prove it.
        </p>
        <InlineAiImproveButton
          section="summary"
          itemLabel="Professional summary"
          value={professionalSummary?.summary ?? ''}
          context={{ targetRole }}
          onApply={(next) => setProfessionalSummary({ summary: next })}
        />
      </div>
      <RichTextEditor
        initialValue={professionalSummary?.summary ?? ''}
        updateFn={(content) => setProfessionalSummary({ summary: content })}
        placeholder="Summarize your background and core strengths…"
      />
    </InfoBoxWrapper>
  );
}
