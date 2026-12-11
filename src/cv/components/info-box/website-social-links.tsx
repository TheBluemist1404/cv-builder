import type { SocialLinkType } from '@/types/cv-builder';
import { Plus } from 'lucide-react';

import { createEmptySocialLink } from '../../constants/default-cv';
import { useCvEditorStore } from '../../editor/cv-editor-store';
import InfoBoxWrapper from '../info-box-wrapper';
import InfoCard from '../info-card';
import InputField from '../input-field';
import type { SectionBoxProps } from './personal-details';

interface InfoCardContentProps {
  socialLink: SocialLinkType;
  setSocialLink: (updatedSocialLink: SocialLinkType) => void;
}

function InfoCardContent({ socialLink, setSocialLink }: InfoCardContentProps) {
  function updateField<K extends keyof SocialLinkType>(
    key: K,
    value: SocialLinkType[K],
  ) {
    setSocialLink({
      ...socialLink,
      [key]: value,
    });
  }

  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
      <InputField
        label="Label"
        value={socialLink.label}
        placeholder="e.g. Portfolio"
        onChange={(e) => updateField('label', e.target.value)}
      />
      <InputField
        label="Link"
        value={socialLink.link}
        placeholder="https://"
        onChange={(e) => updateField('link', e.target.value)}
      />
    </div>
  );
}

export default function WebsiteSocialLinks({
  sectionId = 'section-social-links',
  indexNumber = '05',
  open,
  onOpenChange,
}: SectionBoxProps) {
  const socialLinks =
    useCvEditorStore((state) => state.cv?.socialLinks) ?? [];
  const updateCvField = useCvEditorStore((state) => state.updateCvField);

  function setSocialLinks(newSocialLinks: SocialLinkType[]) {
    updateCvField('socialLinks', newSocialLinks);
  }

  function handleAddSocialLink() {
    setSocialLinks([...socialLinks, createEmptySocialLink()]);
  }

  const countLabel =
    socialLinks.length === 1 ? '1 item' : `${socialLinks.length} items`;

  return (
    <InfoBoxWrapper
      sectionId={sectionId}
      indexNumber={indexNumber}
      title="Website & social links"
      countLabel={countLabel}
      items={socialLinks}
      setItems={setSocialLinks}
      open={open}
      onOpenChange={onOpenChange}
    >
      {socialLinks.map((socialLink) => (
        <InfoCard
          key={socialLink.id}
          id={socialLink.id}
          header={socialLink.label || 'New link'}
          subheader={socialLink.link || undefined}
          handleDelete={() =>
            setSocialLinks(
              socialLinks.filter((item) => item.id !== socialLink.id),
            )
          }
        >
          <InfoCardContent
            socialLink={socialLink}
            setSocialLink={(updatedSocialLink) =>
              setSocialLinks(
                socialLinks.map((item) =>
                  item.id === socialLink.id ? updatedSocialLink : item,
                ),
              )
            }
          />
        </InfoCard>
      ))}

      <button
        type="button"
        onClick={handleAddSocialLink}
        className="mt-2 flex h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-primary-lighter text-sm font-semibold text-primary transition-colors duration-150 ease-out hover:border-primary hover:bg-primary-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <Plus className="size-4" aria-hidden="true" />
        <span>Add link</span>
      </button>
    </InfoBoxWrapper>
  );
}
