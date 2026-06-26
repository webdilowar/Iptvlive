export interface IPTVChannel {
  id: string;
  name: string;
  logo: string;
  group: string;
  url: string;
  isFavorite?: boolean;
}

export interface PlaylistInfo {
  url: string;
  resolvedUrl: string;
  totalChannels: number;
  channels: IPTVChannel[];
  categories: string[];
}

export interface PlaybackHistoryItem {
  channelId: string;
  channelName: string;
  channelLogo: string;
  group: string;
  url: string;
  timestamp: number;
}
