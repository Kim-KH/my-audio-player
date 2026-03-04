export interface Track {
  id: string;
  name: string;
  url: string;
  file: File;
  duration?: number;
}

export enum PlaybackState {
  IDLE = 'IDLE',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
}
