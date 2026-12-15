"use client";

import React, { useMemo } from "react";
import { FileText, ImageOff, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatFileSize } from "@/lib/utils/format";

/**
 * Preview of a file that has been chosen but not uploaded yet.
 *
 * A browser `File` has no URL. For PDFs and images the dialog renders it from a
 * small local object-URL child: that component is mounted only while such a
 * file is open, so creating the URL in its effect is a genuine external
 * subscription and the URL is revoked when it unmounts — no blob leak, and no
 * setState inside an effect.
 */
type PreviewKind = "pdf" | "image" | "other";

function kindOf(file: File): PreviewKind {
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    return "pdf";
  }
  if (file.type.startsWith("image/")) return "image";
  return "other";
}

function BlobPreview({ file, kind }: { file: File; kind: "pdf" | "image" }) {
  const url = useMemo(() => URL.createObjectURL(file), [file]);

  // Revoke when the file changes or the preview unmounts. Kept in a ref-free
  // effect that only touches the browser object URL, never React state.
  React.useEffect(() => {
    return () => URL.revokeObjectURL(url);
  }, [url]);

  if (kind === "pdf") {
    return <iframe src={url} className="h-full w-full" title={file.name} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={file.name}
      className="max-h-full max-w-full object-contain"
    />
  );
}

export interface PendingPreviewProps {
  /** The file to preview; null closes the dialog. */
  file: File | null;
  onOpenChange: (open: boolean) => void;
  onRemove?: () => void;
}

export function PendingFilePreview({
  file,
  onOpenChange,
  onRemove,
}: PendingPreviewProps) {
  const kind = file ? kindOf(file) : "other";

  return (
    <Dialog open={Boolean(file)} onOpenChange={onOpenChange}>
      <DialogContent className="bg-white sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 truncate">
            <FileText className="h-4 w-4 shrink-0 text-[#0066FF]" />
            {file?.name ?? "Aperçu"}
          </DialogTitle>
          <DialogDescription>
            {file ? formatFileSize(file.size) : ""}
            {file ? ` · ${file.type || "type inconnu"}` : ""} · Aperçu local, le
            fichier n&apos;est pas encore importé.
          </DialogDescription>
        </DialogHeader>

        <div className="flex h-[65vh] w-full items-center justify-center overflow-hidden rounded-md border border-[#E2E8F0] bg-[#F8FAFC]">
          {file && (kind === "pdf" || kind === "image") ? (
            <BlobPreview file={file} kind={kind} />
          ) : (
            <div className="px-6 text-center">
              <ImageOff className="mx-auto mb-3 h-10 w-10 text-[#64748B]/50" />
              <p className="text-sm font-medium text-[#0F172A]">
                Aperçu direct non disponible pour ce format.
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                PDF et images s&apos;affichent ici. Ce fichier sera tout de même
                importé correctement.
              </p>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2">
          {onRemove ? (
            <Button
              type="button"
              variant="outline"
              className="border-[#EF4444]/30 text-[#EF4444]"
              onClick={() => {
                onRemove();
                onOpenChange(false);
              }}
            >
              <X className="mr-1.5 h-4 w-4" />
              Retirer le fichier
            </Button>
          ) : null}
          <Button type="button" onClick={() => onOpenChange(false)}>
            Fermer
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
