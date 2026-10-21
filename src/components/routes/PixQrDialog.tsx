import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Copy } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { brl } from "@/utils/format";
import { buildPixPayload } from "@/utils/pix";

export function PixQrDialog({ open, onClose, amount, clientName, pixKey, pixName, pixCity }: {
  open: boolean; onClose: () => void; amount: number; clientName: string;
  pixKey: string; pixName: string; pixCity: string;
}) {
  const payload = useMemo(
    () => buildPixPayload({ key: pixKey, name: pixName, city: pixCity, amount }),
    [pixKey, pixName, pixCity, amount],
  );
  const [src, setSrc] = useState<string>("");
  useEffect(() => {
    if (!open) return;
    QRCode.toDataURL(payload, { width: 320, margin: 1 }).then(setSrc).catch(() => setSrc(""));
  }, [open, payload]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Pix · {clientName}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3">
          <div className="num font-display text-3xl font-bold text-foreground">{brl(amount)}</div>
          <div className="rounded-xl bg-white p-3">
            {src ? <img src={src} alt="QR Code Pix" className="h-64 w-64" /> : <div className="h-64 w-64" />}
          </div>
          <p className="text-center text-xs text-muted-foreground">Recebedor: {pixName}</p>
          <Button className="w-full" onClick={async () => {
            try { await navigator.clipboard.writeText(payload); toast.success("Código Pix copiado!"); }
            catch { toast.error("Falha ao copiar"); }
          }}>
            <Copy className="mr-2 h-4 w-4" /> Copiar código Pix
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
