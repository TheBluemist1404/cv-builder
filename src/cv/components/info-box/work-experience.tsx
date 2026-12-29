import type { WorkExperienceType } from '@/types/cv-builder';
import { Plus } from 'lucide-react';

import { createEmptyWorkExperience } from '../../constants/default-cv';
import { InlineAiImproveButton } from '../../editor/ai/inline-ai-improver';
import { useCvEditorStore } from '../../editor/cv-editor-store';
import { formatDateRange } from '../../editor/document/utils/format-date';
import formatDateToInputDate from '../../editor/document/utils/format-input-date';
import InfoBoxWrapper from '../info-box-wrapper';
import InfoCard from '../info-card';
import InputField from '../input-field';
import RichTextEditor from '../rich-text-editor';
import type { SectionBoxProps } from './personal-details';

interface InfoCardContentProps {
  work: WorkExperienceType;
  targetRole?: string;
  setWork: (updatedWork: WorkExperienceType) => void;
}

function InfoCardContent({
  work,
  targetRole,
  setWork,
}: InfoCardContentProps) {
  function updateField<K extends keyof WorkExperienceType>(
    key: K,
    value: WorkExperienceType[K],
  ) {
    setWork({
      ...work,
      [key]: value,
    });
  }

  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
      <InputField
        label="Job title"
        value={work.jobTitle}
        placeholder="e.g. Software Engineer"
        onChange={(e) => updateField('jobTitle', e.target.value)}
      />
      <InputField
        label="Employer"
        value={work.employer}
        placeholder="e.g. Acme Corp"
        onChange={(e) => updateField('employer', e.target.value)}
      />
      <InputField
        type="date"
        label="Start date"
        value={formatDateToInputDate(work.startDate)}
        onChange={(e) => updateField('startDate', e.target.value)}
      />
      <InputField
        type="date"
        label="End date"
        placeholder="Current"
        value={work.endDate ? formatDateToInputDate(work.endDate) : ''}
        onChange={(e) => updateField('endDate', e.target.value || null)}
      />
      <InputField
        className="sm:col-span-2"
        label="Address"
        value={work.address}
        placeholder="e.g. Berlin, Germany"
        onChange={(e) => updateField('address', e.target.value)}
      />
      <div className="sm:col-span-2">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-tertiary">
            Description
          </span>
          <InlineAiImproveButton
            section="workExperience"
            itemLabel={
              [work.jobTitle, work.employer].filter(Boolean).join(' · ') ||
              'Work experience'
            }
            value={work.description}
            context={{
              jobTitle: work.jobTitle,
              employer: work.employer,
              targetRole,
            }}
            onApply={(next) => updateField('description', next)}
          />
        </div>
        <RichTextEditor
          initialValue={work.description}
          updateFn={(content) => updateField('description', content)}
          placeholder="Key responsibilities and measurable outcomes…"
        />
      </div>
    </div>
  );
}

export default function WorkExperience({
  sectionId = 'section-work-experience',
  indexNumber = '03',
  open,
  onOpenChange,
}: SectionBoxProps) {
  const workExperience =
    useCvEditorStore((state) => state.cv?.workExperience) ?? [];
  const targetRole =
    useCvEditorStore((state) => state.cv?.personalDetails?.jobTitle) ||
    undefined;
  const updateCvField = useCvEditorStore((state) => state.updateCvField);

  function setWorkExperience(newWorkExperience: WorkExperienceType[]) {
    updateCvField('workExperience', newWorkExperience);
  }

  function handleAddWorkExperience() {
    setWorkExperience([...workExperience, createEmptyWorkExperience()]);
  }

  const countLabel =
    workExperience.length === 1
      ? '1 item'
      : `${workExperience.length} items`;

  return (
    <InfoBoxWrapper
      sectionId={sectionId}
      indexNumber={indexNumber}
      title="Work experience"
      countLabel={countLabel}
      items={workExperience}
      setItems={setWorkExperience}
      open={open}
      defaultOpen
      onOpenChange={onOpenChange}
    >
      {workExperience.map((work) => (
        <InfoCard
          key={work.id}
          id={work.id}
          header={
            [work.jobTitle, work.employer].filter(Boolean).join(' · ') ||
            'New role'
          }
          subheader={formatDateRange(work.startDate, work.endDate)}
          handleDelete={() =>
            setWorkExperience(
              workExperience.filter((item) => item.id !== work.id),
            )
          }
        >
          <InfoCardContent
            work={work}
            targetRole={targetRole}
            setWork={(updatedWork) =>
              setWorkExperience(
                workExperience.map((item) =>
                  item.id === work.id ? updatedWork : item,
                ),
              )
            }
          />
        </InfoCard>
      ))}

      <button
        type="button"
        onClick={handleAddWorkExperience}
        className="mt-2 flex h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-primary-lighter text-sm font-semibold text-primary transition-colors duration-150 ease-out hover:border-primary hover:bg-primary-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <Plus className="size-4" aria-hidden="true" />
        <span>Add work experience</span>
      </button>
    </InfoBoxWrapper>
  );
}
