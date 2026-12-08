import { useEffect, useRef, useState } from 'react';
import type { RentalItem, ScheduleTab, ShowItem } from '../types/nightlife';

interface ScheduleSectionProps {
  shows: ShowItem[];
  rentals: RentalItem[];
}

function StatusBadge({ statusText, isDone }: { statusText: string; isDone: boolean }) {
  if (isDone) {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-label text-label-sm whitespace-nowrap">
        <svg
          className="w-3.5 h-3.5 text-emerald-400 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
        {statusText}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-3 py-1 rounded-full bg-night-surface-high text-night-on-surface font-label text-label-sm border border-night-outline whitespace-nowrap">
      {statusText || 'Đã chốt lịch'}
    </span>
  );
}

export function ScheduleSection({ shows, rentals }: ScheduleSectionProps) {
  const [activeTab, setActiveTab] = useState<ScheduleTab>('shows');
  const showsBoxRef = useRef<HTMLDivElement | null>(null);
  const rentalBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const target = activeTab === 'shows' ? showsBoxRef.current : rentalBoxRef.current;
    if (target) {
      target.scrollTop = target.scrollHeight;
    }
  }, [activeTab, shows.length, rentals.length]);

  return (
    <section id="lich-trinh" className="max-w-6xl mx-auto w-full px-page-margin flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-headline-lg text-night-on-surface uppercase">
          LỊCH DIỄN &amp; THUÊ
        </h2>
      </div>

      <div className="flex flex-col gap-gutter-md">
        <div
          role="tablist"
          aria-label="Lịch hoạt động DJ TUZEN"
          className="inline-flex flex-wrap items-center gap-gutter-sm p-1.5 rounded-full bg-night-surface-container border border-night-outline w-fit"
        >
          <button
            type="button"
            role="tab"
            id="tab-shows"
            aria-selected={activeTab === 'shows'}
            aria-controls="panel-shows"
            onClick={() => setActiveTab('shows')}
            className={`px-gutter-lg py-2.5 rounded-full font-label text-label-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'shows'
                ? 'bg-night-primary text-night-on-primary'
                : 'text-night-on-surface-variant hover:text-night-on-surface'
            }`}
          >
            Lịch diễn DJ sắp tới
          </button>
          <button
            type="button"
            role="tab"
            id="tab-rental"
            aria-selected={activeTab === 'rental'}
            aria-controls="panel-rental"
            onClick={() => setActiveTab('rental')}
            className={`px-gutter-lg py-2.5 rounded-full font-label text-label-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'rental'
                ? 'bg-night-primary text-night-on-primary'
                : 'text-night-on-surface-variant hover:text-night-on-surface'
            }`}
          >
            Lịch cho thuê súng khói &amp; bàn DJ
          </button>
        </div>

        {/* Shows Panel */}
        <div role="tabpanel" id="panel-shows" aria-labelledby="tab-shows" hidden={activeTab !== 'shows'}>
          <div
            ref={showsBoxRef}
            id="shows-scroll-box"
            className="w-full overflow-x-auto max-h-[364px] overflow-y-auto overscroll-contain scroll-smooth comment-scroll bg-night-surface-container border border-night-outline rounded-lg px-gutter-sm pb-gutter-sm"
          >
            <table className="w-full min-w-[640px] table-fixed text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-night-surface-container/95 backdrop-blur-sm">
                <tr className="border-b border-night-outline">
                  <th scope="col" className="w-[22%] py-3.5 px-4 font-label text-label-sm text-night-on-surface-variant uppercase">
                    Ngày / Buổi
                  </th>
                  <th scope="col" className="w-[20%] py-3.5 px-4 font-label text-label-sm text-night-on-surface-variant uppercase">
                    Sự kiện
                  </th>
                  <th scope="col" className="w-[40%] py-3.5 px-4 font-label text-label-sm text-night-on-surface-variant uppercase">
                    Địa điểm
                  </th>
                  <th scope="col" className="w-[18%] py-3.5 px-4 font-label text-label-sm text-night-on-surface-variant uppercase">
                    Trạng thái
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-night-outline">
                {shows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 px-4 text-center font-body text-body-md text-night-on-surface-variant">
                      Chưa có lịch diễn nào.
                    </td>
                  </tr>
                ) : (
                  shows.map((item) => {
                    const textTone = item.isDone ? 'text-night-on-surface-variant' : 'text-night-on-surface';
                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-night-surface-high transition-colors ${item.isDone ? 'opacity-75' : ''}`}
                      >
                        <td className={`py-4 px-4 font-mono text-mono-md tabular-nums ${textTone}`}>
                          {item.timeText}
                        </td>
                        <td className={`py-4 px-4 font-body text-body-md ${textTone}`}>
                          {item.eventText}
                        </td>
                        <td className="py-4 px-4 font-body text-body-md text-night-on-surface-variant">
                          {item.placeText}
                        </td>
                        <td className="py-4 px-4">
                          <StatusBadge statusText={item.statusText} isDone={item.isDone} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Rental Panel */}
        <div role="tabpanel" id="panel-rental" aria-labelledby="tab-rental" hidden={activeTab !== 'rental'}>
          <div
            ref={rentalBoxRef}
            id="rental-scroll-box"
            className="w-full overflow-x-auto max-h-[364px] overflow-y-auto overscroll-contain scroll-smooth comment-scroll bg-night-surface-container border border-night-outline rounded-lg px-gutter-sm pb-gutter-sm"
          >
            <table className="w-full min-w-[540px] text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-night-surface-container/95 backdrop-blur-sm">
                <tr className="border-b border-night-outline">
                  <th scope="col" className="py-3.5 px-4 font-label text-label-sm text-night-on-surface-variant uppercase">
                    Ngày
                  </th>
                  <th scope="col" className="py-3.5 px-4 font-label text-label-sm text-night-on-surface-variant uppercase">
                    Thiết bị cho thuê
                  </th>
                  <th scope="col" className="py-3.5 px-4 font-label text-label-sm text-night-on-surface-variant uppercase">
                    Trạng thái
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-night-outline">
                {rentals.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-8 px-4 text-center font-body text-body-md text-night-on-surface-variant">
                      Hiện chưa có lịch cho thuê thiết bị nào.
                    </td>
                  </tr>
                ) : (
                  rentals.map((item) => {
                    const textTone = item.isDone ? 'text-night-on-surface-variant' : 'text-night-on-surface';
                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-night-surface-high transition-colors ${item.isDone ? 'opacity-75' : ''}`}
                      >
                        <td className={`py-4 px-4 font-mono text-mono-md tabular-nums ${textTone}`}>
                          {item.dateText}
                        </td>
                        <td className={`py-4 px-4 font-body text-body-md ${textTone}`}>
                          {item.equipText}
                        </td>
                        <td className="py-4 px-4">
                          <StatusBadge statusText={item.statusText} isDone={item.isDone} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
