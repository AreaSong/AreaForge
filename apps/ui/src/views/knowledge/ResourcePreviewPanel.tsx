import { Eye, FileText, Image as ImageIcon, Paperclip, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { parseAttachmentMeta } from "../../bridge/transport-parity";
import { Badge, Button, Card } from "../../components/common/Primitives";

interface AttachmentPreviewModalProps {
  rawRef: string | null;
  serverBaseUrl?: string;
  token?: string;
  onClose: () => void;
}

export function AttachmentPreviewModal({
  rawRef,
  serverBaseUrl,
  token,
  onClose,
}: AttachmentPreviewModalProps) {
  const [state, setState] = useState<{ blobUrl: string; mimeType: string; fileName: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!rawRef) return;
    let active = true;
    let createdUrl = "";
    setState(null);
    setErr(null);
    forgeApi
      .loadAttachmentPreview(rawRef, serverBaseUrl, token)
      .then((res) => {
        if (!active) {
          URL.revokeObjectURL(res.blobUrl);
          return;
        }
        createdUrl = res.blobUrl;
        setState(res);
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : "无法加载附件预览");
      });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [rawRef, serverBaseUrl, token]);

  if (!rawRef) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <Card
        className="w-full max-w-4xl max-h-[88vh] flex flex-col gap-3 border-teal-400/30 bg-[#0b1015] p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-zinc-200 min-w-0">
            <Paperclip className="size-3.5 text-teal-300 shrink-0" />
            <span className="truncate font-semibold">{state?.fileName ?? parseAttachmentMeta(rawRef).fileName}</span>
            {state ? <Badge tone="sky">{state.mimeType}</Badge> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 min-h-[360px] rounded-xl border border-white/10 bg-black/40 overflow-hidden flex items-center justify-center">
          {err ? (
            <p className="text-xs text-rose-300 p-4">{err}</p>
          ) : !state ? (
            <p className="text-xs text-zinc-500">正在通过私有鉴权通道加载附件...</p>
          ) : state.mimeType === "application/pdf" ? (
            <iframe title={state.fileName} src={state.blobUrl} className="h-[72vh] w-full bg-white" />
          ) : (
            <img
              src={state.blobUrl}
              alt={state.fileName}
              className="max-h-[72vh] max-w-full object-contain"
            />
          )}
        </div>
      </Card>
    </div>
  );
}

interface AttachmentListBarProps {
  attachments: string[];
  onPreview: (rawRef: string) => void;
  onRemove?: (rawRef: string) => void;
}

export function AttachmentListBar({ attachments, onPreview, onRemove }: AttachmentListBarProps) {
  if (attachments.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {attachments.map((att) => {
        const meta = parseAttachmentMeta(att);
        const isPdf = meta.mimeType === "application/pdf";
        return (
          <div
            key={att}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-zinc-200"
          >
            {isPdf ? (
              <FileText className="size-3 text-rose-300 shrink-0" />
            ) : (
              <ImageIcon className="size-3 text-sky-300 shrink-0" />
            )}
            <span className="max-w-[160px] truncate">{meta.fileName}</span>
            <Button variant="ghost" size="sm" className="!h-5 !px-1" onClick={() => onPreview(att)}>
              <Eye className="size-3 text-teal-300" />
            </Button>
            {onRemove ? (
              <Button variant="ghost" size="sm" className="!h-5 !px-1" onClick={() => onRemove(att)}>
                <Trash2 className="size-3 text-zinc-500" />
              </Button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
