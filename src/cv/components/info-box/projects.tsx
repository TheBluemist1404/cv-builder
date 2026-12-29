import type { ProjectType } from '@/types/cv-builder';
import { Plus } from 'lucide-react';

import { createEmptyProject } from '../../constants/default-cv';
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
  project: ProjectType;
  targetRole?: string;
  setProject: (updatedProject: ProjectType) => void;
}

function InfoCardContent({
  project,
  targetRole,
  setProject,
}: InfoCardContentProps) {
  function updateField<K extends keyof ProjectType>(
    key: K,
    value: ProjectType[K],
  ) {
    setProject({
      ...project,
      [key]: value,
    });
  }

  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
      <InputField
        label="Project name"
        value={project.projectName}
        placeholder="e.g. OpenTelemetry Dashboard"
        onChange={(e) => updateField('projectName', e.target.value)}
      />
      <InputField
        label="Built at"
        value={project.builtAt}
        placeholder="e.g. Open Source"
        onChange={(e) => updateField('builtAt', e.target.value)}
      />
      <InputField
        type="date"
        label="Start date"
        value={formatDateToInputDate(project.startDate)}
        onChange={(e) => updateField('startDate', e.target.value)}
      />
      <InputField
        type="date"
        label="End date"
        placeholder="Current"
        value={project.endDate ? formatDateToInputDate(project.endDate) : ''}
        onChange={(e) => updateField('endDate', e.target.value || null)}
      />
      <div className="sm:col-span-2">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-tertiary">
            Description
          </span>
          <InlineAiImproveButton
            section="project"
            itemLabel={
              [project.projectName, project.builtAt]
                .filter(Boolean)
                .join(' · ') || 'Project'
            }
            value={project.description}
            context={{
              projectName: project.projectName,
              builtAt: project.builtAt,
              targetRole,
            }}
            onApply={(next) => updateField('description', next)}
          />
        </div>
        <RichTextEditor
          initialValue={project.description}
          updateFn={(content) => updateField('description', content)}
          placeholder="Architecture, stack, and measurable impact…"
        />
      </div>
    </div>
  );
}

export default function Projects({
  sectionId = 'section-projects',
  indexNumber = '07',
  open,
  onOpenChange,
}: SectionBoxProps) {
  const projects = useCvEditorStore((state) => state.cv?.projects) ?? [];
  const targetRole =
    useCvEditorStore((state) => state.cv?.personalDetails?.jobTitle) ||
    undefined;
  const updateCvField = useCvEditorStore((state) => state.updateCvField);

  function setProjects(newProjects: ProjectType[]) {
    updateCvField('projects', newProjects);
  }

  function handleAddProject() {
    setProjects([...projects, createEmptyProject()]);
  }

  const countLabel =
    projects.length === 1 ? '1 item' : `${projects.length} items`;

  return (
    <InfoBoxWrapper
      sectionId={sectionId}
      indexNumber={indexNumber}
      title="Projects"
      countLabel={countLabel}
      items={projects}
      setItems={setProjects}
      open={open}
      onOpenChange={onOpenChange}
    >
      {projects.map((project) => (
        <InfoCard
          key={project.id}
          id={project.id}
          header={
            [project.projectName, project.builtAt]
              .filter(Boolean)
              .join(' · ') || 'New project'
          }
          subheader={formatDateRange(project.startDate, project.endDate)}
          handleDelete={() =>
            setProjects(projects.filter((item) => item.id !== project.id))
          }
        >
          <InfoCardContent
            project={project}
            targetRole={targetRole}
            setProject={(updatedProject) =>
              setProjects(
                projects.map((item) =>
                  item.id === project.id ? updatedProject : item,
                ),
              )
            }
          />
        </InfoCard>
      ))}

      <button
        type="button"
        onClick={handleAddProject}
        className="mt-2 flex h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-primary-lighter text-sm font-semibold text-primary transition-colors duration-150 ease-out hover:border-primary hover:bg-primary-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <Plus className="size-4" aria-hidden="true" />
        <span>Add project</span>
      </button>
    </InfoBoxWrapper>
  );
}
