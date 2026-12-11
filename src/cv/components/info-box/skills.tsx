import type { SkillType } from '@/types/cv-builder';
import { Plus } from 'lucide-react';

import { createEmptySkill } from '../../constants/default-cv';
import { useCvEditorStore } from '../../editor/cv-editor-store';
import { stripRichText } from '../../editor/document/utils/rich-text';
import InfoBoxWrapper from '../info-box-wrapper';
import InfoCard from '../info-card';
import InputField from '../input-field';
import RichTextEditor from '../rich-text-editor';
import type { SectionBoxProps } from './personal-details';

interface InfoCardContentProps {
  skill: SkillType;
  setSkill: (updatedSkill: SkillType) => void;
}

function InfoCardContent({ skill, setSkill }: InfoCardContentProps) {
  function updateField<K extends keyof SkillType>(
    key: K,
    value: SkillType[K],
  ) {
    setSkill({
      ...skill,
      [key]: value,
    });
  }

  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
      <InputField
        className="sm:col-span-2"
        label="Skill"
        value={skill.skill}
        placeholder="e.g. Frontend Systems"
        onChange={(e) => updateField('skill', e.target.value)}
      />
      <div className="sm:col-span-2">
        <span className="mb-1.5 block text-[13px] font-semibold text-tertiary">
          Description
        </span>
        <RichTextEditor
          initialValue={skill.description}
          updateFn={(content) => updateField('description', content)}
          placeholder="TypeScript, React, TanStack Router…"
        />
      </div>
    </div>
  );
}

export default function Skills({
  sectionId = 'section-skills',
  indexNumber = '06',
  open,
  onOpenChange,
}: SectionBoxProps) {
  const skills = useCvEditorStore((state) => state.cv?.skills) ?? [];
  const updateCvField = useCvEditorStore((state) => state.updateCvField);

  function setSkills(newSkills: SkillType[]) {
    updateCvField('skills', newSkills);
  }

  function handleAddSkill() {
    setSkills([...skills, createEmptySkill()]);
  }

  const countLabel = skills.length === 1 ? '1 item' : `${skills.length} items`;

  return (
    <InfoBoxWrapper
      sectionId={sectionId}
      indexNumber={indexNumber}
      title="Skills"
      countLabel={countLabel}
      items={skills}
      setItems={setSkills}
      open={open}
      onOpenChange={onOpenChange}
    >
      {skills.map((skill) => {
        const subheader = stripRichText(skill.description);
        return (
          <InfoCard
            key={skill.id}
            id={skill.id}
            header={skill.skill || 'New skill'}
            subheader={subheader || undefined}
            handleDelete={() =>
              setSkills(skills.filter((item) => item.id !== skill.id))
            }
          >
            <InfoCardContent
              skill={skill}
              setSkill={(updatedSkill) =>
                setSkills(
                  skills.map((item) =>
                    item.id === skill.id ? updatedSkill : item,
                  ),
                )
              }
            />
          </InfoCard>
        );
      })}

      <button
        type="button"
        onClick={handleAddSkill}
        className="mt-2 flex h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-primary-lighter text-sm font-semibold text-primary transition-colors duration-150 ease-out hover:border-primary hover:bg-primary-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <Plus className="size-4" aria-hidden="true" />
        <span>Add skill</span>
      </button>
    </InfoBoxWrapper>
  );
}
