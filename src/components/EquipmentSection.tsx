import { ASSETS } from '../data/seedData';
import { ResilientImage } from './ResilientImage';

interface EquipmentSectionProps {
  onSelectEquipment: (type: 'smoke-gun' | 'dj-deck') => void;
}

export function EquipmentSection({ onSelectEquipment }: EquipmentSectionProps) {
  return (
    <section id="dich-vu" className="max-w-6xl mx-auto w-full px-page-margin flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-headline-lg text-night-on-surface uppercase">
          THUÊ BÀN DJ &amp; SÚNG KHÓI LED
        </h2>
      </div>

      <div className="grid grid-cols-2 gap-gutter-lg items-stretch">
        {/* Card 1: Súng khói LED CO2 */}
        <article className="h-full bg-night-surface-container border border-night-outline rounded-lg overflow-hidden flex flex-col justify-between">
          <div className="flex flex-col">
            <div className="relative h-60 overflow-hidden">
              <ResilientImage
                src={ASSETS.smokeGun}
                alt="Súng khói LED CO2 phun lạnh sân khấu"
                className="w-full h-full object-cover"
                fallbackLabel="Súng Khói LED Sân Khấu"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-night-surface-container via-transparent to-transparent pointer-events-none" />
              <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-night-surface-low/90 border border-night-outline font-mono text-mono-sm text-night-secondary uppercase">
                HIỆU ỨNG SÂN KHẤU
              </span>
              <span className="absolute top-3 right-3 px-3 py-1 rounded-full bg-night-surface-low/90 border border-night-outline font-mono text-mono-sm text-night-amber tabular-nums">
                Từ 500.000đ
              </span>
            </div>

            <div className="p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h3 className="font-headline text-headline-md text-night-on-surface">
                  Súng Khói LED Sân Khấu
                </h3>
                <p className="font-body text-body-md text-night-on-surface-variant">
                  Tạo cột khói trắng xóa kết hợp ánh sáng LED đổi màu rực rỡ, khuấy động cao trào cho
                  màn drop nhạc.
                </p>
              </div>

              <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-night-on-surface">
                <li className="flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-body-lg text-night-secondary shrink-0" aria-hidden="true">
                    check_circle
                  </span>
                  <span>Khói dày, tiết kiệm dầu</span>
                </li>
                <li className="flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-body-lg text-night-secondary shrink-0" aria-hidden="true">
                    check_circle
                  </span>
                  <span>Gói Thuê bao gồm: Súng khói, dây nguồn 5m, kèm 2 lít dầu khói</span>
                </li>
              </ul>
            </div>
          </div>

          <footer className="px-gutter-lg pb-gutter-lg">
            <a
              href="#dat-lich"
              onClick={() => onSelectEquipment('smoke-gun')}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-night-secondary text-night-on-secondary font-label text-label-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <span>Đặt thuê súng khói</span>
            </a>
          </footer>
        </article>

        {/* Card 2: Bàn DJ Pioneer XDJ-RX2 */}
        <article className="h-full bg-night-surface-container border border-night-outline rounded-lg overflow-hidden flex flex-col justify-between">
          <div className="flex flex-col">
            <div className="relative h-60 overflow-hidden">
              <ResilientImage
                src={ASSETS.djDeck}
                alt="Bàn DJ Pioneer XDJ-RX2 chuyên nghiệp cho sự kiện"
                className="w-full h-full object-cover"
                fallbackLabel="Bàn DJ Pioneer XDJ-RX2"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-night-surface-container via-transparent to-transparent pointer-events-none" />
              <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-night-surface-low/90 border border-night-outline font-mono text-mono-sm text-night-primary-bright uppercase">
                Thiết bị DJ
              </span>
              <span className="absolute top-3 right-3 px-3 py-1 rounded-full bg-night-surface-low/90 border border-night-outline font-mono text-mono-sm text-night-amber tabular-nums">
                Từ 800.000đ
              </span>
            </div>

            <div className="p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h3 className="font-headline text-headline-md text-night-on-surface">
                  Bàn DJ Pioneer XDJ-RX2
                </h3>
                <p className="font-body text-body-md text-night-on-surface-variant">
                  Hệ thống bàn DJ hiện đại gọn gàng, xử lý âm thanh sắc nét, lý tưởng cho DJ biểu diễn
                  tại tiệc cưới, sinh nhật và private party.
                </p>
              </div>

              <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-night-on-surface">
                <li className="flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-body-lg text-night-primary-bright shrink-0" aria-hidden="true">
                    check_circle
                  </span>
                  <span>Gọn nhẹ, dễ dàng sử dụng, đầy đủ chức năng</span>
                </li>
                <li className="flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-body-lg text-night-primary-bright shrink-0" aria-hidden="true">
                    check_circle
                  </span>
                  <span>Gói thuê bao gồm: bàn XDJ RX2, dây nguồn, dây âm thanh 10m</span>
                </li>
              </ul>
            </div>
          </div>

          <footer className="px-gutter-lg pb-gutter-lg">
            <a
              href="#dat-lich"
              onClick={() => onSelectEquipment('dj-deck')}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-night-primary text-night-on-primary font-label text-label-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <span>Đặt thuê bàn XDJ-RX2</span>
            </a>
          </footer>
        </article>
      </div>
    </section>
  );
}
