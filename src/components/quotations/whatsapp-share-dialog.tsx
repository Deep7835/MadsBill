"use client";

import { useEffect, useMemo, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Download01Icon, Comment01Icon, Share08Icon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { buildQuotationPdf, pdfFileName } from "@/lib/pdf/quotation-pdf";
import { logCommunication } from "@/lib/queries";
import { buildWhatsappMessage, normalizeMobile } from "@/lib/whatsapp";
import type { QuotationFull, Settings } from "@/lib/types/database";

interface WhatsappShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quotation: QuotationFull;
  settings: Settings | null;
  /** Shown above the message, e.g. right after the document was created. */
  intro?: string;
}

/** Whether this browser can hand a PDF file to the share sheet (phones, Safari, recent Chrome). */
function canShareFile(file: File): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  );
}

export function WhatsappShareDialog({
  open,
  onOpenChange,
  quotation,
  settings,
  intro,
}: WhatsappShareDialogProps) {
  const [message, setMessage] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [preparing, setPreparing] = useState(false);

  const defaultMessage = useMemo(
    () => buildWhatsappMessage({ quotation, settings }),
    [quotation, settings],
  );

  useEffect(() => {
    if (open) setMessage(defaultMessage);
  }, [open, defaultMessage]);

  // Build the PDF as soon as the dialog opens. The share sheet must be opened
  // straight from the click, so the file has to be ready before it.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setPreparing(true);
    setPdfFile(null);
    buildQuotationPdf({ quotation, settings })
      .then((doc) => {
        if (cancelled) return;
        const blob = doc.output("blob");
        setPdfFile(new File([blob], pdfFileName(quotation), { type: "application/pdf" }));
      })
      .catch((err) => {
        if (!cancelled)
          toast.error("Could not generate the PDF", {
            description: err instanceof Error ? err.message : undefined,
          });
      })
      .finally(() => {
        if (!cancelled) setPreparing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, quotation, settings]);

  const mobile = normalizeMobile(quotation.customer?.mobile);
  const fileShareable = pdfFile ? canShareFile(pdfFile) : false;
  const docLabel = quotation.status === "invoice" ? "invoice" : "quotation";

  function log() {
    if (!quotation.customer_id) return;
    void logCommunication({
      customer_id: quotation.customer_id,
      quotation_id: quotation.id,
      channel: "whatsapp",
      type: docLabel,
      recipient: quotation.customer?.mobile || mobile || "",
      message,
      status: "sent",
    }).catch(() => {
      // The log is a nice-to-have; never block sending on it.
    });
  }

  function downloadPdf() {
    if (!pdfFile) return;
    const url = URL.createObjectURL(pdfFile);
    const a = document.createElement("a");
    a.href = url;
    a.download = pdfFile.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  /** Phone / supported browser: one tap sends the PDF and the message together. */
  async function handleSharePdf() {
    if (!pdfFile) return;
    try {
      await navigator.share({ files: [pdfFile], text: message, title: pdfFile.name });
      log();
      onOpenChange(false);
    } catch (err) {
      // Closing the share sheet is not an error worth showing.
      if (err instanceof DOMException && err.name === "AbortError") return;
      toast.error("Could not open the share sheet", {
        description: "Use Open WhatsApp instead — the PDF will download for you to attach.",
      });
    }
  }

  /** Desktop: opens the customer's chat with the message and downloads the PDF to attach. */
  function handleOpenWhatsapp() {
    const text = encodeURIComponent(message);
    const url = mobile ? `https://wa.me/${mobile}?text=${text}` : `https://wa.me/?text=${text}`;
    // Open the chat first, inside the click, so pop-up blockers allow it.
    window.open(url, "_blank", "noopener,noreferrer");
    if (pdfFile) {
      downloadPdf();
      toast.success("PDF downloaded — drag it into the WhatsApp chat to attach");
    }
    log();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Send {docLabel} {quotation.quote_number} on WhatsApp</DialogTitle>
          <DialogDescription>
            {intro ? <>{intro} </> : null}
            {mobile
              ? `Sends to ${quotation.customer?.business_name ?? "the customer"} (+${mobile}).`
              : "This customer has no mobile number saved — WhatsApp will ask you to pick a chat."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="wa-message">Message</Label>
          <Textarea
            id="wa-message"
            rows={8}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            {preparing
              ? "Preparing the PDF…"
              : fileShareable
                ? "Send PDF opens your share sheet — pick WhatsApp, then the customer. The PDF and message go together."
                : "Open WhatsApp opens the customer's chat with this message and downloads the PDF for you to attach."}
          </p>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={downloadPdf}
            disabled={!pdfFile}
          >
            <HugeiconsIcon icon={Download01Icon} />
            PDF only
          </Button>
          <Button
            type="button"
            variant={fileShareable ? "outline" : "default"}
            onClick={handleOpenWhatsapp}
            loading={preparing && !fileShareable}
          >
            <HugeiconsIcon icon={Comment01Icon} />
            Open WhatsApp
          </Button>
          {fileShareable ? (
            <Button type="button" onClick={handleSharePdf}>
              <HugeiconsIcon icon={Share08Icon} />
              Send PDF
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
