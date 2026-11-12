export interface AttachedItem {
  id: string;
  file: File | Blob;
  name: string;
  type: string;
  size: number;
  previewUrl: string;
}

export type CreatorTab = 'screen' | 'note';
export type DictationLang = 'es' | 'en';

