import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { BOOKING_WEBHOOK_URL } from '../data/seedData';
import type { EventTypeKey, IntroComment, ServiceSelection } from '../types/nightlife';
import { formatCommentTime } from '../utils/sheets';

interface BookingAndIntroSectionProps {
  services: ServiceSelection;
  onServicesChange: (next: ServiceSelection) => void;
  comments: IntroComment[];
  onAddComment: (name: string, text: string) => void;
  onToggleCommentLike: (commentId: string) => void;
  onDeleteComment: (commentId: string) => void;
}

const EVENT_TYPE_OPTIONS: Array<{ key: EventTypeKey; label: string; icon: string }> = [
  { key: 'wedding', label: 'Tiệc cưới', icon: 'favorite' },
  { key: 'birthday', label: 'Sinh nhật', icon: 'cake' },
  { key: 'club', label: 'Club / Sự kiện', icon: 'nightlife' },
];

export function BookingAndIntroSection({
  services,
  onServicesChange,
  comments,
  onAddComment,
  onToggleCommentLike,
  onDeleteComment,
}: BookingAndIntroSectionProps) {
  // Quick comments state
  const [commentName, setCommentName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [scrollFade, setScrollFade] = useState({ top: false, bottom: false });
  const commentListRef = useRef<HTMLDivElement | null>(null);

  // Booking form state
  const [eventType, setEventType] = useState<EventTypeKey>('wedding');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [date, setDate] = useState('2026-12-13');
  const [location, setLocation] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const dateInputRef = useRef<HTMLInputElement | null>(null);
  const locationInputRef = useRef<HTMLInputElement | null>(null);
  const djCheckboxRef = useRef<HTMLInputElement | null>(null);

  const updateCommentScrollFades = useCallback(() => {
    const list = commentListRef.current;
    if (!list) return;
    const atTop = list.scrollTop <= 4;
    const atBottom = list.scrollTop + list.clientHeight >= list.scrollHeight - 4;
    setScrollFade({ top: !atTop, bottom: !atBottom });
  }, []);

  useEffect(() => {
    updateCommentScrollFades();
  }, [comments, updateCommentScrollFades]);

  const handleSubmitComment = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = commentName.trim();
    const trimmedText = commentText.trim();
    if (!trimmedName || !trimmedText) return;

    onAddComment(trimmedName, trimmedText);
    setCommentName('');
    setCommentText('');
    if (commentListRef.current) {
      commentListRef.current.scrollTop = 0;
    }
  };

  const toggleCommentLike = (id: string) => {
    onToggleCommentLike(id);
  };

  const handleServiceToggle = (source: 'dj' | 'smoke' | 'deck', checked: boolean) => {
    setShowSuccess(false);
    setErrorMsg('');
    if (source === 'dj') {
      if (checked) {
        onServicesChange({ dj: true, smoke: false, deck: false });
      } else {
        onServicesChange({ ...services, dj: false });
      }
    } else if (source === 'smoke') {
      onServicesChange({
        dj: checked ? false : services.dj,
        smoke: checked,
        deck: services.deck,
      });
    } else {
      onServicesChange({
        dj: checked ? false : services.dj,
        smoke: services.smoke,
        deck: checked,
      });
    }
  };

  const validateBooking = () => {
    const hasService = services.dj || services.smoke || services.deck;
    if (!hasService) {
      return {
        valid: false as const,
        message: 'Vui lòng chọn ít nhất một dịch vụ (Booking DJ, Súng khói hoặc Bàn DJ Pioneer).',
        focusRef: djCheckboxRef,
      };
    }
    if (!name.trim()) {
      return {
        valid: false as const,
        message: 'Vui lòng điền Họ tên / Đơn vị.',
        focusRef: nameInputRef,
      };
    }
    const cleanPhone = phone.trim();
    if (!cleanPhone) {
      return {
        valid: false as const,
        message: 'Vui lòng điền Số điện thoại / Zalo.',
        focusRef: phoneInputRef,
      };
    }
    if (cleanPhone.replace(/\D/g, '').length < 9) {
      return {
        valid: false as const,
        message: 'Vui lòng nhập Số điện thoại / Zalo hợp lệ (ít nhất 9 chữ số).',
        focusRef: phoneInputRef,
      };
    }
    if (!date.trim()) {
      return {
        valid: false as const,
        message: 'Vui lòng chọn Ngày sự kiện.',
        focusRef: dateInputRef,
      };
    }
    if (!location.trim()) {
      return {
        valid: false as const,
        message: 'Vui lòng điền Địa điểm tổ chức.',
        focusRef: locationInputRef,
      };
    }
    const selectedEventLabel =
      EVENT_TYPE_OPTIONS.find((opt) => opt.key === eventType)?.label || 'Tiệc cưới';

    return {
      valid: true as const,
      data: {
        action: 'booking',
        type: 'booking',
        eventType: selectedEventLabel,
        services: [
          services.dj ? 'Booking DJ (Tặng MC Hype & Súng khói)' : '',
          services.smoke ? 'Súng khói' : '',
          services.deck ? 'Bàn DJ Pioneer' : '',
        ].filter(Boolean),
        name: name.trim(),
        phone: cleanPhone,
        date: date.trim(),
        location: location.trim(),
      },
    };
  };

  const validation = validateBooking();

  const handleBookingSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!validation.valid) {
      setShowSuccess(false);
      setErrorMsg(validation.message);
      validation.focusRef.current?.focus();
      return;
    }

    setErrorMsg('');
    try {
      fetch(BOOKING_WEBHOOK_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(validation.data),
      }).catch(() => {});
    } catch {
      // ignore webhook errors in restricted sandboxes
    }

    setShowSuccess(true);
  };

  return (
    <section
      id="dat-lich"
      className="max-w-6xl mx-auto w-full px-page-margin grid grid-cols-12 gap-gutter-xl items-start"
    >
      {/* Left Column: About DJ TUZEN + Quick Comments */}
      <div className="col-span-5 flex flex-col gap-gutter-lg">
        <div
          id="gioi-thieu"
          className="bg-night-surface-container border border-night-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-lg text-night-on-surface uppercase">
              GIỚI THIỆU
            </h2>
          </div>

          <p className="font-body text-body-md text-night-on-surface-variant text-pretty">
            Đây là trang web booking online của DJ TUZEN. Giúp mọi người có thể check Profile dễ dàng,
            xem lịch diễn và đặt lịch diễn ngay trong trang web
          </p>

          <dl className="flex flex-col gap-gutter-sm divide-y divide-night-outline">
            <div className="pt-gutter-xs flex items-center justify-between gap-gutter-md">
              <dt className="font-body text-body-md text-night-on-surface-variant">Bàn DJ lưu diễn</dt>
              <dd className="font-mono text-mono-sm text-night-on-surface">Pioneer XDJ-RX2</dd>
            </div>
            <div className="pt-gutter-sm flex items-center justify-between gap-gutter-md">
              <dt className="font-body text-body-md text-night-on-surface-variant">
                Hiệu ứng sân khấu
              </dt>
              <dd className="font-mono text-mono-sm text-night-secondary">Súng khói LED</dd>
            </div>
            <div className="pt-gutter-sm flex items-center justify-between gap-gutter-md">
              <dt className="font-body text-body-md text-night-on-surface-variant">Khu vực</dt>
              <dd className="font-mono text-mono-sm text-night-on-surface">Toàn quốc</dd>
            </div>
            <div className="pt-gutter-sm flex items-center justify-between gap-gutter-md">
              <dt className="font-body text-body-md text-night-on-surface-variant">Zalo Booking</dt>
              <dd className="font-mono text-mono-sm text-night-amber tabular-nums">0969 113 083</dd>
            </div>
          </dl>
        </div>

        {/* Compact Comment Box */}
        <div
          id="binh-luan-nhanh"
          className="bg-night-surface-container border border-night-outline rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-title-md text-night-secondary" aria-hidden="true">
                chat_bubble
              </span>
              <h3 className="font-headline text-title-lg text-night-on-surface uppercase">
                NHẬN XÉT NHANH
              </h3>
            </div>
            <span className="font-mono text-mono-sm text-night-secondary tabular-nums whitespace-nowrap">
              {comments.length} BÌNH LUẬN
            </span>
          </div>

          <div className="relative">
            <div
              className={`pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-night-surface-container to-transparent z-10 transition-opacity duration-200 ${
                scrollFade.top ? 'opacity-100' : 'opacity-0'
              }`}
            />

            <div
              ref={commentListRef}
              onScroll={updateCommentScrollFades}
              className="flex flex-col gap-gutter-sm max-h-[214px] overflow-y-auto overscroll-contain scroll-smooth snap-y snap-proximity pr-2 pb-4 comment-scroll"
            >
              {comments.length === 0 ? (
                <p className="py-6 text-center font-body text-[13px] text-night-on-surface-variant">
                  Chưa có nhận xét nào. Hãy là người đầu tiên chia sẻ cảm nhận!
                </p>
              ) : (
                comments.map((item) => (
                  <article
                    key={item.id}
                    className="snap-start bg-night-surface-low border border-night-outline rounded-lg p-3 flex flex-col gap-1.5 shrink-0"
                  >
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-night-primary/20 border border-night-primary-bright font-mono text-[10px] text-night-primary-bright shrink-0">
                          {item.initials || 'KH'}
                        </span>
                        <span className="font-label text-label-sm text-night-on-surface truncate">
                          {item.name || 'Khách hàng'}
                        </span>
                        <span className="font-mono text-[11px] text-night-on-surface-variant whitespace-nowrap">
                          · {formatCommentTime(item.createdAt)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleCommentLike(item.id)}
                          aria-pressed={item.liked}
                          aria-label={item.liked ? 'Bỏ thích bình luận' : 'Thích bình luận'}
                          title={item.liked ? 'Bỏ tim' : 'Thả tim'}
                          className={
                            item.liked
                              ? 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-night-primary/20 border border-night-primary-bright text-night-primary-bright transition-colors font-mono text-[11px] tabular-nums cursor-pointer shrink-0'
                              : 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-night-surface border border-night-outline text-night-on-surface-variant hover:text-night-primary-bright hover:border-night-primary-bright transition-colors font-mono text-[11px] tabular-nums cursor-pointer shrink-0'
                          }
                        >
                          <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                            favorite
                          </span>
                          <span>{item.likes || 0}</span>
                        </button>

                        {item.isOwn && (
                          <button
                            type="button"
                            onClick={() => onDeleteComment(item.id)}
                            aria-label="Xoá bình luận"
                            title="Xoá bình luận"
                            className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-night-surface border border-night-outline text-night-on-surface-variant hover:text-night-primary-bright hover:border-night-primary-bright transition-colors cursor-pointer shrink-0"
                          >
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="font-body text-[13px] leading-snug text-night-on-surface-variant">
                      {item.text}
                    </p>
                  </article>
                ))
              )}
            </div>

            <div
              className={`pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-night-surface-container via-night-surface-container/80 to-transparent z-10 flex items-end justify-center pb-0.5 transition-opacity duration-200 ${
                scrollFade.bottom ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-night-secondary/90 uppercase tracking-wider">
                <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                  keyboard_arrow_down
                </span>
                Vuốt để xem thêm
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmitComment} className="flex flex-col gap-2 pt-1 border-t border-night-outline">
            <div className="flex items-center gap-2">
              <input
                type="text"
                required
                value={commentName}
                onChange={(e) => setCommentName(e.target.value)}
                placeholder="Tên bạn"
                aria-label="Tên bạn"
                className="w-1/3 px-3 py-2 rounded-lg bg-night-surface-low border border-night-outline text-night-on-surface placeholder:text-night-on-surface-variant font-body text-[13px] focus:outline-none focus:border-night-secondary focus:ring-1 focus:ring-night-secondary"
              />
              <input
                type="text"
                required
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Viết nhận xét hoặc góp ý nhanh..."
                aria-label="Viết nhận xét hoặc góp ý nhanh"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-night-surface-low border border-night-outline text-night-on-surface placeholder:text-night-on-surface-variant font-body text-[13px] focus:outline-none focus:border-night-secondary focus:ring-1 focus:ring-night-secondary"
              />
              <button
                type="submit"
                aria-label="Gửi nhận xét"
                className="inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-lg bg-night-secondary text-night-on-secondary font-label text-label-sm hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  send
                </span>
                <span>Gửi</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Right Column: Prominent Booking Console Form */}
      <div className="col-span-7 bg-gradient-to-br from-night-surface-container via-night-surface-container to-night-primary/10 border-2 border-night-primary-bright/70 rounded-xl p-gutter-xl flex flex-col gap-gutter-lg shadow-[0_0_48px_-12px_rgba(217,27,82,0.55)]">
        <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-sm">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-night-primary text-night-on-primary">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  event_available
                </span>
              </span>
              <h2 className="font-headline text-headline-lg text-night-on-surface uppercase">
                ĐẶT LỊCH
              </h2>
            </div>
            <p className="font-body text-body-md text-night-on-surface-variant">
              Chúng tôi sẽ xác nhận lại lịch trong 30 phút.
            </p>
          </div>

          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-night-primary/20 border border-night-primary-bright font-mono text-mono-sm text-night-primary-bright uppercase whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-night-primary-bright" aria-hidden="true" />
            BOOKING NHANH · 24/7
          </span>
        </div>

        {/* Event Type Tabs */}
        <div className="flex flex-col gap-gutter-md">
          <div
            role="tablist"
            aria-label="Loại sự kiện"
            className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-night-surface border border-night-outline w-full"
          >
            {EVENT_TYPE_OPTIONS.map((opt) => {
              const selected = eventType === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setEventType(opt.key)}
                  className={`inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-xl font-label text-label-lg transition-all cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'bg-night-primary text-night-on-primary shadow-md'
                      : 'text-night-on-surface-variant hover:text-night-on-surface hover:bg-night-surface-high/60'
                  }`}
                >
                  <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                    {opt.icon}
                  </span>
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Booking Form */}
        <form id="booking-form" onSubmit={handleBookingSubmit} className="flex flex-col gap-gutter-md" noValidate>
          <div className="grid grid-cols-3 gap-gutter-sm">
            <label className="flex items-center gap-gutter-sm p-gutter-md rounded-lg bg-night-surface border border-night-outline hover:border-night-primary-bright/60 cursor-pointer transition-colors">
              <input
                ref={djCheckboxRef}
                id="svc-dj"
                type="checkbox"
                checked={services.dj}
                onChange={(e) => handleServiceToggle('dj', e.target.checked)}
                className="w-4 h-4 rounded bg-night-surface border-night-outline text-night-primary accent-night-primary focus:ring-night-primary shrink-0"
              />
              <span className="flex flex-col gap-0.5">
                <span className="font-body text-body-md text-night-on-surface">Booking DJ</span>
                <span className="font-body text-[11px] leading-tight text-night-on-surface-variant/80">
                  Tặng MC Hype và Súng khói
                </span>
              </span>
            </label>

            <label className="flex items-center gap-gutter-sm p-gutter-md rounded-lg bg-night-surface border border-night-outline hover:border-night-secondary/60 cursor-pointer transition-colors">
              <input
                id="svc-smoke"
                type="checkbox"
                checked={services.smoke}
                onChange={(e) => handleServiceToggle('smoke', e.target.checked)}
                className="w-4 h-4 rounded bg-night-surface border-night-outline text-night-primary accent-night-primary focus:ring-night-primary shrink-0"
              />
              <span className="font-body text-body-md text-night-on-surface">Súng khói</span>
            </label>

            <label className="flex items-center gap-gutter-sm p-gutter-md rounded-lg bg-night-surface border border-night-outline hover:border-night-secondary/60 cursor-pointer transition-colors">
              <input
                id="svc-deck"
                type="checkbox"
                checked={services.deck}
                onChange={(e) => handleServiceToggle('deck', e.target.checked)}
                className="w-4 h-4 rounded bg-night-surface border-night-outline text-night-primary accent-night-primary focus:ring-night-primary shrink-0"
              />
              <span className="font-body text-body-md text-night-on-surface">Bàn DJ Pioneer</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-night-on-surface">Họ tên / Đơn vị</span>
              <input
                ref={nameInputRef}
                id="booking-name"
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setShowSuccess(false);
                  setErrorMsg('');
                }}
                placeholder="Ví dụ: Anh Khoa — Tiệc cưới Hòa Bình"
                className="w-full px-4 py-3 rounded-lg bg-night-surface border border-night-outline text-night-on-surface placeholder:text-night-on-surface-variant/45 font-body text-body-md focus:outline-none focus:border-night-secondary focus:ring-1 focus:ring-night-secondary"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-night-on-surface">
                Số điện thoại / Zalo
              </span>
              <div className="relative flex items-center">
                <span className="material-symbols-outlined absolute left-3.5 text-night-on-surface-variant" aria-hidden="true">
                  call
                </span>
                <input
                  ref={phoneInputRef}
                  id="booking-phone"
                  type="tel"
                  required
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setShowSuccess(false);
                    setErrorMsg('');
                  }}
                  placeholder="090x xxx xxx"
                  className="w-full pl-11 pr-4 py-3 rounded-lg bg-night-surface border border-night-outline text-night-on-surface placeholder:text-night-on-surface-variant/45 font-mono text-mono-md focus:outline-none focus:border-night-secondary focus:ring-1 focus:ring-night-secondary"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-night-on-surface">Ngày sự kiện</span>
              <input
                ref={dateInputRef}
                id="booking-date"
                type="date"
                required
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setShowSuccess(false);
                  setErrorMsg('');
                }}
                className="w-full px-4 py-3 rounded-lg bg-night-surface border border-night-outline text-night-on-surface font-mono text-mono-md focus:outline-none focus:border-night-secondary focus:ring-1 focus:ring-night-secondary"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-night-on-surface">Địa điểm</span>
              <input
                ref={locationInputRef}
                id="booking-location"
                type="text"
                required
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  setShowSuccess(false);
                  setErrorMsg('');
                }}
                placeholder="Dũng Tiến - Phú Thọ"
                className="w-full px-4 py-3 rounded-lg bg-night-surface border border-night-outline text-night-on-surface placeholder:text-night-on-surface-variant/45 font-body text-body-md focus:outline-none focus:border-night-secondary focus:ring-1 focus:ring-night-secondary"
              />
            </label>
          </div>

          <div className="pt-gutter-xs">
            <button
              id="booking-submit-btn"
              type="submit"
              className={`w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-3.5 rounded-full bg-night-primary text-night-on-primary font-label text-label-lg shadow-[0_0_24px_-4px_rgba(217,27,82,0.65)] hover:opacity-90 transition-opacity cursor-pointer ${
                validation.valid ? '' : 'opacity-60'
              }`}
            >
              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                send
              </span>
              <span>Gửi yêu cầu giữ lịch ngay</span>
            </button>
          </div>

          {errorMsg && (
            <div
              id="booking-error"
              role="alert"
              className="p-gutter-md rounded-lg bg-night-primary/15 border border-night-primary-bright text-night-primary-bright font-body text-body-md"
            >
              {errorMsg}
            </div>
          )}

          {showSuccess && (
            <div
              id="booking-success"
              role="status"
              className="p-gutter-md rounded-lg bg-night-secondary text-night-on-secondary font-body text-body-md font-semibold"
            >
              Đã ghi nhận yêu cầu giữ lịch! Đội ngũ DJ TUZEN sẽ liên hệ xác nhận qua Zalo trong ít
              phút.
            </div>
          )}
        </form>
      </div>
    </section>
  );
}
