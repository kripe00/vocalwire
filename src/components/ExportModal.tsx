import React from 'react';
import { CheckCircle2, Download, Film, Share2, X } from 'lucide-react';
import {
  ExportProgress,
  ExportResult,
  canShareVideoFile,
  shareVideoFile,
  triggerBlobDownload,
} from '../export/Mp4Exporter';

interface ExportModalProps {
  isOpen: boolean;
  isExporting: boolean;
  progress: ExportProgress | null;
  result: ExportResult | null;
  error: string | null;
  onCancel: () => void;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  isExporting,
  progress,
  result,
  error,
  onCancel,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      id="export-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div className="studio-surface w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl p-5 flex flex-col gap-4 border border-[#5b9bd5]/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Film className="w-5 h-5 text-[#8ec0ea]" />
            <h3 className="text-base font-bold text-[#eef5ff]">
              Offline Deterministic Video Render
            </h3>
          </div>
          {!isExporting && (
            <button
              id="btn-close-export-modal"
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-[#7f8fa8] hover:text-[#eef5ff] hover:bg-white/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {error && (
          <div
            id="export-error-message"
            className="rounded-lg p-3 bg-[#c4687a]/15 border border-[#c4687a]/35 text-xs font-mono text-[#e6a0ae]"
          >
            {error}
          </div>
        )}

        {isExporting && progress && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-[#8ec0ea] uppercase">{progress.phase}...</span>
              <span id="export-frame-counter" className="text-[#eef5ff]">
                {progress.frame} / {progress.totalFrames} frames ({progress.percent}%)
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full bg-[#05070a] overflow-hidden border border-white/10">
              <div
                className="h-full bg-[#5b9bd5] transition-all duration-100"
                style={{ width: `${progress.percent}%` }}
              />
            </div>

            <div className="text-[11px] font-mono text-[#7f8fa8]">
              {progress.width ?? 1920}×{progress.height ?? 1080} · {progress.fps ?? 60} FPS ·{' '}
              {progress.samplesPerFrame ?? 800} samples/frame · {progress.codecLabel}
            </div>

            <div className="flex justify-end">
              <button
                id="btn-cancel-export"
                type="button"
                onClick={onCancel}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#c4687a]/18 hover:bg-[#c4687a]/28 text-[#e6a0ae] border border-[#c4687a]/40 cursor-pointer"
              >
                Cancel Render
              </button>
            </div>
          </div>
        )}

        {!isExporting && result && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 text-sm text-[#88cfb2] font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Render complete ({result.totalFrames} synchronized frames)
            </div>

            <div className="studio-inset rounded-lg p-3 text-xs font-mono text-[#9fb1ca] space-y-1">
              <div>FILE: {result.filename}</div>
              <div>CODEC: {result.codecLabel}</div>
              <div>SIZE: {(result.blob.size / (1024 * 1024)).toFixed(2)} MB</div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {canShareVideoFile(result.blob, result.filename, result.mimeType) && (
                <button
                  id="btn-share-export"
                  type="button"
                  onClick={() => {
                    void shareVideoFile(result.blob, result.filename, result.mimeType).catch(() => {});
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-semibold bg-[#5ea88a]/20 hover:bg-[#5ea88a]/30 text-[#88cfb2] border border-[#5ea88a]/40 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share / Save
                </button>
              )}
              <button
                id="btn-download-export-again"
                type="button"
                onClick={() => triggerBlobDownload(result.blob, result.filename)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-semibold bg-[#3b76ad] hover:bg-[#4987c2] text-[#f4f8fc] border border-[#6ea8d9]/50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Video
              </button>
              <button
                id="btn-done-export"
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-medium bg-[#111824] text-[#d6e4f7] border border-white/10 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {!isExporting && error && (
          <div className="flex justify-end">
            <button
              id="btn-dismiss-export-error"
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#111824] text-[#d6e4f7] border border-white/10 cursor-pointer"
            >
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
