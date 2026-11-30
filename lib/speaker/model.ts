export type SpeakerImage = {
  src: string;
  width: number;
  height: number;
  alt: string;
};

export type SpeakerAsset = {
  id: string;
  src: string;
  bytes: number;
  format: 'png' | 'pdf';
};

export type Slide = {
  id: string;
  number: number;
  title: string;
  caption: string;
  preview: SpeakerImage;
  download?: SpeakerAsset;
};

export type Deck = {
  id: string;
  revision: string;
  appearanceId: string;
  talkSlug: string;
  eventSlug: string;
  exportStatus: 'approved-public';
  slides: Slide[];
  pdf?: SpeakerAsset;
  credit?: string;
};

export type Recording = {
  watchUrl: string;
  youtubeId?: string;
  thumbnail?: SpeakerImage & { credit: string };
};

export type Appearance = {
  id: string;
  slug: string;
  status: 'delivered';
  title: string;
  event: string;
  date: string;
  datePrecision: 'day' | 'month';
  familyKey: string;
  sourceUrl: string;
  premise: string;
  recording?: Recording;
  deck?: Deck;
  detail?: {
    background: string[];
    takeaways?: string[];
    relatedArticles?: string[];
  };
};
