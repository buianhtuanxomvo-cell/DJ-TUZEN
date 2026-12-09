import clubBackdropImg from '../assets/images/club_stage_backdrop_1796808557769.jpg';
import djDeckImg from '../assets/images/regenerated_image_1796721792281.jpg';
import type { HighlightVideo, RentalItem, ShowItem } from '../types/nightlife';

const SMOKE_GUN_IMAGE = '/assets/aistudio/2026-08-07-181649659_exported_32869_2ae5a8a8.jpg';

export const ASSETS = {
  logo: '',
  heroBackdrop: clubBackdropImg,
  heroPoster: '/assets/aistudio/FB_IMG_1784393665427_7f304213.jpg',
  smokeGun: SMOKE_GUN_IMAGE,
  djDeck: djDeckImg,
};

export const FALLBACK_COVERS = [
  clubBackdropImg,
  SMOKE_GUN_IMAGE,
  djDeckImg,
  '/assets/aistudio/FB_IMG_1784393665427_7f304213.jpg',
];

export const GOOGLE_SHEET_ID = '1BkfwuHNLCylvclBtrEAnehbYQ1SzRiYJ1ZNYl3InYow';

export const SHEET_GIDS = {
  shows: '0',
  rental: '1901456212',
  videos: '91126370',
};

export const BOOKING_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbzt9TDn55pGyL1z64vQNjZOzkbyyN5mq4k7DXwn_yd-TOWmJ_usPumiWcBjFT8EmR8O/exec';

export const INITIAL_SHOWS: ShowItem[] = [
  {
    id: 'show-1',
    timeText: '05/12/2026 · Sáng',
    eventText: 'Sự Kiện',
    placeText: 'Hà Đông - Hà Nội',
    statusText: 'Đã diễn',
    isDone: true,
  },
  {
    id: 'show-2',
    timeText: '06/12/2026 · chiều',
    eventText: 'Sinh Nhật',
    placeText: 'Tam nông - Phú Thọ',
    statusText: 'Đã chốt lịch',
    isDone: false,
  },
  {
    id: 'show-3',
    timeText: '25/12/2026 · Tối',
    eventText: 'Đám Cưới',
    placeText: 'Thôn Vọ - Dũng Tiến - Phú Thọ',
    statusText: 'Đã chốt lịch',
    isDone: false,
  },
  {
    id: 'show-4',
    timeText: '26/12/2026 · Tối',
    eventText: 'Đám Cưới',
    placeText: 'Hợp Kim - Phú Thọ',
    statusText: 'Đã chốt lịch',
    isDone: false,
  },
];

export const INITIAL_RENTALS: RentalItem[] = [
  {
    id: 'rental-1',
    dateText: '12/10/2026',
    equipText: 'Súng Khói + Bàn DJ RX2',
    statusText: 'Đã hoàn thành',
    isDone: true,
  },
];

export const INITIAL_VIDEOS: HighlightVideo[] = [];
