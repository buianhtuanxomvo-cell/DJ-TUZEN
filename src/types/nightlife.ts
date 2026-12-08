export interface ShowItem {
  id: string;
  timeText: string;
  eventText: string;
  placeText: string;
  statusText: string;
  isDone: boolean;
}

export interface RentalItem {
  id: string;
  dateText: string;
  equipText: string;
  statusText: string;
  isDone: boolean;
}

export interface HighlightVideo {
  id: string;
  title: string;
  desc: string;
  link: string;
  tag: string;
  duration: string;
  baseViews: number;
  baseLikes: number;
  cover: string;
}

export interface VideoStatsEntry {
  views: number;
  liked: boolean;
  likeOffset?: number;
}

export type VideoStatsMap = Record<string, VideoStatsEntry>;

export interface IntroComment {
  id: string;
  name: string;
  initials: string;
  text: string;
  createdAt: number;
  likes: number;
  liked: boolean;
  isOwn?: boolean;
}

export type VideoCommentsMap = Record<string, IntroComment[]>;

export interface SheetTabInfo {
  sheetId: number;
  title: string;
  index: number;
}

export interface SpreadsheetMetaInfo {
  spreadsheetId: string;
  title: string;
  videoTabTitle: string | null;
  commentsTabTitle: string | null;
  tabs: SheetTabInfo[];
}

export type EventTypeKey = 'wedding' | 'birthday' | 'club';

export interface ServiceSelection {
  dj: boolean;
  smoke: boolean;
  deck: boolean;
}

export type ScheduleTab = 'shows' | 'rental';
