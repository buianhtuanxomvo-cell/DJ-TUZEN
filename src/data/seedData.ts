import djDeckImg from '../assets/images/regenerated_image_1796721792281.jpg';
import type { HighlightVideo, RentalItem, ShowItem } from '../types/nightlife';

export const ASSETS = {
  logo: 'https://lh3.googleusercontent.com/aida/ALJJyrASBMhadVI1szf8njCsyU6n2U3j8eTz0Ss2G1bsLjWIG3sHWOrXl5RSV1ILFX2may5AWT1rdcoP9tBiQz-s9vbTpQySUaF_Wnc4degKl-_vJiXZM2QziGIzRFS5-1ct5KFkRrfjMk1UqKZfmF9P1Afjtgd4JEDTgwDXoKOy6DlxkWVAkd5jq9PIXf3e4SviHPbc95gEeVz6Q5VraXQIpkEC3EgtNM0rQw9sQGQsutsFA_FZq67IHNcBKrE',
  heroBackdrop: 'https://lh3.googleusercontent.com/aida/ALJJyrBpxQb7sF83HG9OMM9H_Ic-NS8izneJBDoXDNfRC8VN9HsgKOPPamSghmAXvJW8K2Z8SqJJfQemhFShARojmz0yRGn48RdaNLJwQ2buWyc-yDCEv4WrzNERPE1in87K1gnVop2IXYlfFjlsLu4zSXdoSHC3hCxMFaIL1vZWP9I3NBjJSYry6QoiW4TIkmrQrDcqMnrazAba4YUDJZf5tsI09kFWilOi4C5zDyD2zOfGkXKdhc921OOKCktjow',
  heroPoster: 'https://lh3.googleusercontent.com/aida/ALJJyrCqBFyLf2rLBoaefMt3l7qQ5YQk9Yu1IE7Gz4-0G_ymKbi2ORcB6-M_fF6T-6IawNSHfV37d7OpY5w5DQpNOKSRRoFkvUsOHkLFggo79oi24zYt858J7XRqgAGfOGgqgnWMsrtt0ixBLQc7ty4V00gTTJHPY_cQfCdz8uFNW-PwCFx07d1mM36FbOrdyAZ7B339oVq-tfTTJ_-bLUPynXH1E7v1_VM2Lz_FeyMbcYY679dOrBK-feEdFMo',
  smokeGun: 'https://lh3.googleusercontent.com/aida/ALJJyrCLNhbb3CpTrYAKOFr6QCjKR4Mvqlno-hCVt2I1mjVlO_md4W6VPmU0s8Q_dN4Vmme4A7HpZRCDB8r3aasjlAovTxTLqTlF1EzfWgYpZySLRnxD7ocmu2i7sz35uoMHVRGOgnk5uUHOytay1gUOUaVyWsyzIVm-QmI-DLsXvRO5r9wAA3QZh5w0SfxyEkpfPvjF5_6y_1Gu_ae_O62B-Ja0lPk796E7e1mtQc0r8J2JwhulJOa65uJI_cA',
  djDeck: djDeckImg,
};

export const FALLBACK_COVERS = [
  ASSETS.heroBackdrop,
  'https://lh3.googleusercontent.com/aida/ALJJyrB1Qq71cWTPa9daq3PWPV_6E_NW5Cdsx9vO1jaFzHhEbIEOcX6mXXFiMz6JrWzhefh6HVift7_ApxVOq6Qzlb0ASDKjFnv1HNnF28taVTrOJQHq0pSE4Vq380FcrG5hb5XFuUcHSdJNy4LkoV5hFlWK44tbtYNlDApfcZpqpkGUl3UvhnuMntS9Ekxa04k01Qe7ihlV-CNMrjKzYTvSRZ4EaOXNkM147NCF-mKt2mW_itcYYCODXaSP30DSwLNqI_9U6YzcNxY',
  'https://lh3.googleusercontent.com/aida/ALJJyrDLfsm_Uv9uxAMj36KHKQIrwypLoJH85AV2HcvzSrkVQ35AsXpUVwFnUb6UH_2vh3VorHG6sc-RdfDAqzyw9MRtl6vsuCzB9sdRqEXzELE6-F6m2ltQGKdy2TPbIa-CM-75iWKxwOEHAbohAFPgvJFuteYEz8h2MxBSr7RVKjFKbe-iRKojRNS9umxYzYrlx6W5xJAiSieQzuOMO5Ydgy6rJ23fnfdRoe3lg0L_j125fbWMJzYyba-TcoUlHw',
  'https://lh3.googleusercontent.com/aida/ALJJyrCxXnbCZgQBgGXVa2zE3GR1ls7OF25S-HDJzZYABtr2aI_8-2F_pFiZSL1PWvn8rLTyHDhe3aPBVxw6FFpluTP1M_-MliSEHpDI5AqrJRb4Cj6zQvvtBuImfDqTZuj9s4xrR-syK18PSKNllvYN2fEg40e7PUcORd9bu-ZTs-JF9ru_byEtoXgn-1xB9L8gMV8LhTkVO5ar4Rf0UXtyKHKYeIygG6QMDDJIBNZwCyg1KYCBcshv10QL4zKDxbd1',
  'https://lh3.googleusercontent.com/aida/ALJJyrCGJmh-M9MpXnTEFRs9TY9tUbWGw2wU9fuVXUM793PWH_WahlQjISmV-0pBkO9vwY3ehwjQMlTYRNC46PvFN2_XozYto67715-td55Msc2GP1Kba0MUbeF3_1WQ6AsJHq25GnpwDsmHxGQbfI2SkLPKtUZ--eZEZ9sXXFmbfprCok8F7AJhBtEq-NgMM_Q-INdX4qpEn5r8Lk-Josz_w1J0s9BxH_bO3AY7xmZkhtoqc23jXLrMkg',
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

export const INITIAL_VIDEOS: HighlightVideo[] = [
  {
    id: 'https://youtu.be/K87jWRFG7g0?si=DuB4vrEPmHdG7U-5',
    title: 'SÚNG KHÓI',
    desc: 'súng khói cùng nhạc vinahouse cực xung',
    link: 'https://youtu.be/K87jWRFG7g0?si=DuB4vrEPmHdG7U-5',
    tag: 'LIVE SET',
    duration: '03:00',
    baseViews: 0,
    baseLikes: 0,
    cover: 'https://img.youtube.com/vi/K87jWRFG7g0/hqdefault.jpg',
  },
  {
    id: 'https://youtu.be/1CmCQusDv0c?si=unrRIXNsDBTbxA6A',
    title: 'DJ TUZEN x MC Sơn Ca',
    desc: 'Vinahouse Căng xung Tươi',
    link: 'https://youtu.be/1CmCQusDv0c?si=unrRIXNsDBTbxA6A',
    tag: 'LIVE SET',
    duration: '03:00',
    baseViews: 0,
    baseLikes: 0,
    cover: 'https://img.youtube.com/vi/1CmCQusDv0c/hqdefault.jpg',
  },
];
