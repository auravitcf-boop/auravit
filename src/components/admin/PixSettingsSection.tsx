import { friendlyError } from "@/utils/validation";
import { useEffect, useState } from "react";
import { QrCode, Save, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAppSettings, useSettingsMutations } from "@/hooks/useDb";
import { CollapsibleSection } from "@/components/admin/CollapsibleSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PixSettingsSection() {
  const { data } = useAppSettings();
  const { update } = useSettingsMutations();
  const [f, setF] = useState({ pixKey: "", pixName: "", pixCity: "" });
  useEffect(() => { if (data) setF({ pixKey: data.pixKey, pixName: data.pixName, pixCity: data.pixCity }); }, [data]);

  const save = () => {
    if (!f.pixKey.trim() || !f.pixName.trim() || !f.pixCity.trim()) return toast.error("Preencha chave, nome e cidade");
    update.mutate(f, { onSuccess: () => toast.success("Chave Pix salva!"), onError: (e: any) => toast.error(friendlyError(e, "Falha ao salvar")) });
  };

  return (
    <CollapsibleSection
      icon={<QrCode className="h-5 w-5 text-muted-foreground" />}
      title="Chave Pix"
      description="Usada para gerar o QR Code Pix com o valor da entrega em Rotas."
    >
      <div className="grid gap-4">
        <div className="space-y-2">
          <Label>Chave Pix</Label>
          <Input value={f.pixKey} onChange={(e) => setF({ ...f, pixKey: e.target.value })} placeholder="CPF/CNPJ, e-mail, +5521999999999 ou chave aleatória" />
          <p className="text-xs text-muted-foreground">Se a chave for telefone, use o formato +55 com DDD (ex.: +5521999999999).</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Nome do recebedor</Label>
            <Input value={f.pixName} maxLength={25} onChange={(e) => setF({ ...f, pixName: e.target.value })} placeholder="Auravit" />
          </div>
          <div className="space-y-2">
            <Label>Cidade</Label>
            <Input value={f.pixCity} maxLength={15} onChange={(e) => setF({ ...f, pixCity: e.target.value })} placeholder="Rio de Janeiro" />
          </div>
        </div>
        <div className="flex justify-end">
          <Button onClick={save} disabled={update.isPending}>
            {update.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Salvar chave Pix
          </Button>
        </div>
      </div>
    </CollapsibleSection>
  );
}
