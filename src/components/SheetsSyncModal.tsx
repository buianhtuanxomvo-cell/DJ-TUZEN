import { useEffect, useState } from 'react';
import type { SpreadsheetMetaInfo } from '../types/nightlife';
import { extractSpreadsheetId } from '../utils/googleSheetsSync';

interface SheetsSyncModalProps {
  isOpen: boolean;
  spreadsheetId: string;
  spreadsheetMeta: SpreadsheetMetaInfo | null;
  pendingVideoCount: number;
  pendingCommentCount: number;
  isBusy: boolean;
  errorMsg: string;
  onClose: () => void;
  onConfirmEnableSync: (targetSheetId: string) => void;
  onCreateNewSpreadsheet: () => void;
}

export function SheetsSyncModal({
  isOpen,
  spreadsheetId,
  spreadsheetMeta,
  pendingVideoCount,
  pendingCommentCount,
  isBusy,
  errorMsg,
  onClose,
  onConfirmEnableSync,
  onCreateNewSpreadsheet,
}: SheetsSyncModalProps) {
  const [sheetInput, setSheetInput] = useState(spreadsheetId);

  useEffect(() => {
    setSheetInput(spreadsheetId);
  }, [spreadsheetId, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isBusy, onClose]);

  if (!isOpen) return null;

  const resolvedId = extractSpreadsheetId(sheetInput) || spreadsheetId;

  return (
    <div
      id="sheets-confirm-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) onClose();
      }}
      className="fixed inset-0 z-50 bg-night-surface/85 backdrop-blur-sm flex items-center justify-center p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheets-confirm-title"
    >
      <div className="bg-night-surface-container border border-night-outline rounded-xl max-w-lg w-full overflow-hidden shadow-2xl flex flex-col">
        <div className="px-gutter-lg py-gutter-md border-b border-night-outline bg-night-surface-low/70 flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-night-secondary/15 border border-night-secondary/40 text-night-secondary shrink-0">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                table_view
              </span>
            </span>
            <h3
              id="sheets-confirm-title"
              className="font-title text-title-lg text-night-on-surface truncate"
            >
              Xác nhận lưu vào Google Trang tính
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Đóng hộp thoại"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-night-surface-high text-night-on-surface hover:bg-night-primary hover:text-night-on-primary transition-colors cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="p-gutter-lg flex flex-col gap-gutter-md">
          <p className="font-body text-body-md text-night-on-surface-variant leading-relaxed">
            Ứng dụng sẽ cập nhật dữ liệu trong Google Trang tính của bạn với các thay đổi sau:
          </p>

          <ul className="bg-night-surface-low border border-night-outline rounded-lg p-gutter-md flex flex-col gap-2 font-body text-[13px] text-night-on-surface">
            <li className="flex items-start gap-2">
              <span className="material-symbols-outlined text-[17px] text-night-secondary mt-0.5" aria-hidden="true">
                visibility
              </span>
              <span>
                Cập nhật cột <strong>Lượt xem</strong> và <strong>Lượt thích</strong> trên tab Video
                {pendingVideoCount > 0
                  ? ` (${pendingVideoCount} video đang chờ đồng bộ)`
                  : ' (tự động ghi nhận khi có lượt xem/thích mới)'}
                .
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="material-symbols-outlined text-[17px] text-night-primary-bright mt-0.5" aria-hidden="true">
                chat_bubble
              </span>
              <span>
                Tạo hoặc ghi thêm vào tab <strong>&quot;{spreadsheetMeta?.commentsTabTitle || 'Bình luận'}&quot;</strong> cho{' '}
                {pendingCommentCount > 0
                  ? `${pendingCommentCount} bình luận hiện có và các bình luận mới`
                  : 'tất cả bình luận mới & lượt thích bình luận'}
                .
              </span>
            </li>
          </ul>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="target-sheet-input"
              className="font-label text-label-sm text-night-on-surface-variant uppercase"
            >
              Link hoặc ID Google Trang tính đích
            </label>
            <input
              id="target-sheet-input"
              type="text"
              value={sheetInput}
              onChange={(e) => setSheetInput(e.target.value)}
              disabled={isBusy}
              placeholder="Dán link Google Trang tính hoặc ID..."
              className="w-full px-3 py-2 rounded-lg bg-night-surface border border-night-outline text-night-on-surface font-mono text-[12px] focus:outline-none focus:border-night-secondary focus:ring-1 focus:ring-night-secondary"
            />
            {spreadsheetMeta && spreadsheetMeta.spreadsheetId === resolvedId && (
              <span className="font-body text-[12px] text-night-secondary">
                Bảng tính đang chọn: {spreadsheetMeta.title}
              </span>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-night-primary/15 border border-night-primary-bright text-night-primary-bright font-body text-[13px] flex flex-col gap-2"
            >
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={onCreateNewSpreadsheet}
                disabled={isBusy}
                className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-night-secondary text-night-on-secondary font-label text-label-sm hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  add_box
                </span>
                <span>Tạo Google Trang tính mới trên tài khoản này</span>
              </button>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-night-outline">
            <button
              type="button"
              onClick={onCreateNewSpreadsheet}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-night-outline bg-night-surface-low text-night-on-surface-variant hover:border-night-secondary hover:text-night-secondary font-label text-label-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                add
              </span>
              <span>Tạo Trang tính mới</span>
            </button>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={isBusy}
                className="px-4 py-2 rounded-full border border-night-outline bg-night-surface-low text-night-on-surface hover:bg-night-surface-high font-label text-label-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => onConfirmEnableSync(resolvedId)}
                disabled={isBusy || !resolvedId}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-night-secondary text-night-on-secondary font-label text-label-sm hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  check_circle
                </span>
                <span>{isBusy ? 'Đang kết nối...' : 'Xác nhận bật tự động lưu'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
