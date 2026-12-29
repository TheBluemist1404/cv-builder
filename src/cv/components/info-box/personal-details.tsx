import { Loader2, Trash2, Upload, User } from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { toast } from 'react-toastify';

import {
  useDeleteCvPhoto,
  useGetCvPhoto,
  useUploadCvPhoto,
} from '@/hooks/cv-builder';
import type { PersonalDetailsType } from '@/types/cv-builder';

import { useCvEditorStore } from '../../editor/cv-editor-store';
import InfoBoxWrapper from '../info-box-wrapper';
import InputField from '../input-field';
import PhotoCropDialog from '../photo-crop-dialog';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export interface SectionBoxProps {
  sectionId?: string;
  indexNumber?: string;
  supportsPhoto?: boolean;
  open?: boolean;
  onOpenChange?: (nextOpen: boolean) => void;
}

export default function PersonalDetails({
  sectionId = 'section-personal-details',
  indexNumber = '01',
  supportsPhoto = false,
  open,
  onOpenChange,
}: SectionBoxProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadButtonRef = useRef<HTMLButtonElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [cropOpen, setCropOpen] = useState(false);

  const cvId = useCvEditorStore((state) => state.cvId) ?? '';
  const photoKey = useCvEditorStore((state) => state.cv?.photoKey);
  const personalDetails = useCvEditorStore(
    (state) => state.cv?.personalDetails,
  );
  const updateCvField = useCvEditorStore((state) => state.updateCvField);
  const syncCvServerFields = useCvEditorStore(
    (state) => state.syncCvServerFields,
  );

  const { data: photoUrl } = useGetCvPhoto(
    cvId,
    supportsPhoto ? photoKey : undefined,
  );
  const uploadPhotoMutation = useUploadCvPhoto();
  const deletePhotoMutation = useDeleteCvPhoto();

  const isPhotoBusy =
    uploadPhotoMutation.isPending || deletePhotoMutation.isPending;

  function setPersonalDetails(newPersonalDetails: PersonalDetailsType) {
    updateCvField('personalDetails', newPersonalDetails);
  }

  function updateField(key: keyof PersonalDetailsType, value: string) {
    if (!personalDetails) return;
    setPersonalDetails({
      ...personalDetails,
      [key]: value,
    });
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!ALLOWED_PHOTO_TYPES.has(file.type)) {
      toast.error('Please select a JPEG, PNG, or WebP image.');
      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      toast.error('Photo must be 5 MB or smaller.');
      return;
    }

    setSelectedFile(file);
    setCropOpen(true);
  }

  async function handleConfirmCrop(croppedBlob: Blob) {
    if (!cvId) return;
    try {
      const updated = await uploadPhotoMutation.mutateAsync({
        cvId,
        photo: croppedBlob,
      });
      syncCvServerFields({
        photoKey: updated.photoKey,
      });
      setCropOpen(false);
      setSelectedFile(null);
      toast.success('Profile photo updated');
    } catch {
      toast.error('Failed to upload profile photo. Please try again.');
    }
  }

  async function handleRemovePhoto() {
    if (!cvId || isPhotoBusy) return;
    try {
      await deletePhotoMutation.mutateAsync(cvId);
      syncCvServerFields({ photoKey: undefined });
      toast.success('Profile photo removed');
    } catch {
      toast.error('Failed to remove profile photo. Please try again.');
    }
  }

  return (
    <InfoBoxWrapper
      sectionId={sectionId}
      indexNumber={indexNumber}
      title="Personal details"
      open={open}
      defaultOpen
      onOpenChange={onOpenChange}
    >
      <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
        <InputField
          className="sm:col-span-2"
          label="Job title"
          value={personalDetails?.jobTitle ?? ''}
          placeholder="e.g. Senior Frontend Engineer"
          onChange={(e) => updateField('jobTitle', e.target.value)}
        />
        <InputField
          label="First name"
          value={personalDetails?.firstName ?? ''}
          placeholder="e.g. Ada"
          autoComplete="given-name"
          onChange={(e) => updateField('firstName', e.target.value)}
        />
        <InputField
          label="Last name"
          value={personalDetails?.lastName ?? ''}
          placeholder="e.g. Lovelace"
          autoComplete="family-name"
          onChange={(e) => updateField('lastName', e.target.value)}
        />
        <InputField
          label="Email"
          type="email"
          autoComplete="email"
          value={personalDetails?.email ?? ''}
          placeholder="e.g. ada@example.com"
          onChange={(e) => updateField('email', e.target.value)}
        />
        <InputField
          label="Phone number"
          type="tel"
          autoComplete="tel"
          value={personalDetails?.phoneNumber ?? ''}
          placeholder="e.g. +1 555 0100"
          onChange={(e) => updateField('phoneNumber', e.target.value)}
        />
      </div>

      {supportsPhoto && (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3.5 rounded-lg border-[1.5px] border-dashed border-primary-lighter p-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="sr-only"
              aria-label="Choose profile photo file"
            />

            {photoKey && photoUrl ? (
              <img
                src={photoUrl}
                alt="Profile photo"
                className="size-14 shrink-0 rounded-full border border-line object-cover"
              />
            ) : (
              <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary-white text-primary">
                <User className="size-6" aria-hidden="true" />
              </span>
            )}

            <div className="min-w-[190px] flex-1">
              <p className="text-sm font-semibold text-default-text">
                Profile photo
              </p>
              <p className="mt-0.5 font-mono text-xs leading-relaxed text-tertiary">
                Shown in this template&apos;s header. Upload a clear square headshot.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                ref={uploadButtonRef}
                type="button"
                disabled={!cvId || isPhotoBusy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-white px-3.5 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {uploadPhotoMutation.isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="size-4" aria-hidden="true" />
                )}
                <span>{photoKey ? 'Change' : 'Upload photo'}</span>
              </button>

              {photoKey && (
                <button
                  type="button"
                  disabled={isPhotoBusy}
                  onClick={() => void handleRemovePhoto()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-white px-3 text-sm font-medium text-red transition-colors duration-150 ease-out hover:border-red hover:bg-red/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {deletePhotoMutation.isPending ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="size-4" aria-hidden="true" />
                  )}
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>

          <PhotoCropDialog
            open={cropOpen}
            file={selectedFile}
            isPending={uploadPhotoMutation.isPending}
            returnFocusTo={uploadButtonRef}
            onCancel={() => {
              setCropOpen(false);
              setSelectedFile(null);
            }}
            onConfirm={handleConfirmCrop}
          />
        </>
      )}
    </InfoBoxWrapper>
  );
}
