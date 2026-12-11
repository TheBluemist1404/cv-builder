export interface CvTemplateInterface {
  name: string;
  description: string;
  template: string;
  tags: string[];
  thumbnailKey?: string;
}

export interface CreateCVTemplateInput extends CvTemplateInterface {}
export interface UpdateCVTemplateInput extends Partial<CvTemplateInterface> {}
