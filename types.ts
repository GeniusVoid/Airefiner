
export enum ProcessingStatus {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  REFINING = 'REFINING',
  DONE = 'DONE',
  ERROR = 'ERROR',
}

export interface RefinedParagraph {
  id: number;
  original: string;
  refined: string;
}
