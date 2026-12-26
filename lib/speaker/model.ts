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
  notes?: string;
  preview: SpeakerImage;
  download?: SpeakerAsset;
};

export type Deck = {
  id: string;
  revision: string;
  appearanceId: string;
  talkSlug: string;
  eventSlug?: string;
  sourceFolder?: string;
  sourceFiles?: { filename: string; sha256: string }[];
  exportStatus: 'approved-public';
  slides: Slide[];
  pdf?: SpeakerAsset;
  credit?: string;
};

export type AvailableRecording = {
  status: 'available';
  watchUrl: string;
  youtubeId?: string;
  thumbnail?: SpeakerImage & { credit: string };
};

export type Recording = AvailableRecording | { status: 'pending'; confirmation: string };

export type SpeakerResource = { title: string } & ({ href: string } | { appearanceId: string });

export type Appearance = {
  id: string;
  slug: string;
  status: 'delivered' | 'presentation' | 'published' | 'upcoming';
  format?: 'conference' | 'meetup' | 'podcast' | 'demonstration';
  title: string;
  shortTitle?: string;
  seo?: { title: string; description: string; subject: string };
  event?: string;
  location?: string;
  date?: string;
  datePrecision?: 'day' | 'month';
  familyKey: string;
  workKey?: string;
  sourceUrl?: string;
  premise?: string;
  cover?: SpeakerImage & { credit?: string };
  recording?: Recording;
  deck?: Deck;
  detail?: {
    introduction?: string | string[];
    background: string[];
    sectionGroup?: {
      title?: string;
      sections: { title: string; body: string | string[]; resources?: SpeakerResource[] }[];
    };
    playbook?: { title: string; steps: string[] };
    takeawaysTitle?: string;
    takeaways?: string[];
    conclusion?: string;
    relatedArticles?: (string | { slug: string; title: string })[];
    resources?: SpeakerResource[];
  };
};
