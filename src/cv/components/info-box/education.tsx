import type { EducationType } from '@/types/cv-builder';
import { Plus } from 'lucide-react';

import { createEmptyEducation } from '../../constants/default-cv';
import { useCvEditorStore } from '../../editor/cv-editor-store';
import { formatDateRange } from '../../editor/document/utils/format-date';
import formatDateToInputDate from '../../editor/document/utils/format-input-date';
import InfoBoxWrapper from '../info-box-wrapper';
import InfoCard from '../info-card';
import InputField from '../input-field';
import RichTextEditor from '../rich-text-editor';
import type { SectionBoxProps } from './personal-details';

interface InfoCardContentProps {
  edu: EducationType;
  setEdu: (updatedEdu: EducationType) => void;
}

function InfoCardContent({ edu, setEdu }: InfoCardContentProps) {
  function updateField<K extends keyof EducationType>(
    key: K,
    value: EducationType[K],
  ) {
    setEdu({
      ...edu,
      [key]: value,
    });
  }

  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
      <InputField
        label="School"
        value={edu.school}
        placeholder="e.g. University of Helsinki"
        onChange={(e) => updateField('school', e.target.value)}
      />
      <InputField
        label="Degree"
        value={edu.degree}
        placeholder="e.g. B.Sc. Computer Science"
        onChange={(e) => updateField('degree', e.target.value)}
      />
      <InputField
        type="date"
        label="Start date"
        value={formatDateToInputDate(edu.startDate)}
        onChange={(e) => updateField('startDate', e.target.value)}
      />
      <InputField
        type="date"
        label="End date"
        placeholder="Current"
        value={edu.endDate ? formatDateToInputDate(edu.endDate) : ''}
        onChange={(e) => updateField('endDate', e.target.value || null)}
      />
      <InputField
        className="sm:col-span-2"
        label="Address"
        value={edu.address}
        placeholder="e.g. Helsinki, Finland"
        onChange={(e) => updateField('address', e.target.value)}
      />
      <div className="sm:col-span-2">
        <span className="mb-1.5 block text-[13px] font-semibold text-tertiary">
          Description
        </span>
        <RichTextEditor
          initialValue={edu.description}
          updateFn={(content) => updateField('description', content)}
          placeholder="Coursework, thesis, honors…"
        />
      </div>
    </div>
  );
}

export default function Education({
  sectionId = 'section-education',
  indexNumber = '04',
  open,
  onOpenChange,
}: SectionBoxProps) {
  const education = useCvEditorStore((state) => state.cv?.education) ?? [];
  const updateCvField = useCvEditorStore((state) => state.updateCvField);

  function setEducation(newEducation: EducationType[]) {
    updateCvField('education', newEducation);
  }

  function handleAddEducation() {
    setEducation([...education, createEmptyEducation()]);
  }

  const countLabel =
    education.length === 1 ? '1 item' : `${education.length} items`;

  return (
    <InfoBoxWrapper
      sectionId={sectionId}
      indexNumber={indexNumber}
      title="Education"
      countLabel={countLabel}
      items={education}
      setItems={setEducation}
      open={open}
      onOpenChange={onOpenChange}
    >
      {education.map((edu) => (
        <InfoCard
          key={edu.id}
          id={edu.id}
          header={
            [edu.degree, edu.school].filter(Boolean).join(' · ') ||
            'New education'
          }
          subheader={formatDateRange(edu.startDate, edu.endDate)}
          handleDelete={() =>
            setEducation(education.filter((item) => item.id !== edu.id))
          }
        >
          <InfoCardContent
            edu={edu}
            setEdu={(updatedEdu) =>
              setEducation(
                education.map((item) =>
                  item.id === edu.id ? updatedEdu : item,
                ),
              )
            }
          />
        </InfoCard>
      ))}

      <button
        type="button"
        onClick={handleAddEducation}
        className="mt-2 flex h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-primary-lighter text-sm font-semibold text-primary transition-colors duration-150 ease-out hover:border-primary hover:bg-primary-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <Plus className="size-4" aria-hidden="true" />
        <span>Add education</span>
      </button>
    </InfoBoxWrapper>
  );
}
