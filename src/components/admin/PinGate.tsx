import { useState } from "react";
import { toast } from "sonner";
import { KeyRound, ShieldCheck } from "lucide-react";

import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { storage } from "@/services/storage";

export function PinGate({ onUnlock }: { onUnlock: () => void }) {
  const existing = storage.getPin();
  const [step] = useState<"create" | "enter">(existing ? "enter" : "create");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === "create") {
      if (pin.length < 4) return toast.error("PIN deve ter ao menos 4 dígitos");
      if (pin !== confirm) return toast.error("PINs não coincidem");
      storage.setPin(pin);
      toast.success("PIN criado com sucesso");
      onUnlock();
    } else {
      if (pin === existing) {
        toast.success("Bem-vindo(a)");
        onUnlock();
      } else {
        toast.error("PIN incorreto");
        setPin("");
      }
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form
        onSubmit={submit}
        className="glass-strong w-full max-w-sm rounded-3xl p-8 animate-fade-in"
      >
        <div className="mb-6 flex flex-col items-center gap-3">
          <Logo size={44} />
          <div className="mt-2 flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-[11px] font-medium text-primary">
            <ShieldCheck className="h-3 w-3" /> Área administrativa
          </div>
        </div>
        <h1 className="font-display text-2xl">
          {step === "create" ? "Criar PIN de acesso" : "Digite seu PIN"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {step === "create"
            ? "Defina um PIN local para proteger o painel."
            : "Insira o PIN para acessar o painel Auravit."}
        </p>

        <div className="mt-6 space-y-4">
          <div>
            <Label htmlFor="pin">PIN</Label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="pin"
                type="password"
                inputMode="numeric"
                autoFocus
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
                className="pl-9 font-mono tracking-[0.4em]"
                placeholder="••••"
              />
            </div>
          </div>
          {step === "create" && (
            <div>
              <Label htmlFor="confirm">Confirmar PIN</Label>
              <Input
                id="confirm"
                type="password"
                inputMode="numeric"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value.replace(/\D/g, "").slice(0, 8))}
                className="font-mono tracking-[0.4em]"
                placeholder="••••"
              />
            </div>
          )}
          <Button type="submit" className="w-full gradient-brand text-primary-foreground">
            {step === "create" ? "Criar PIN e entrar" : "Entrar"}
          </Button>
        </div>
      </form>
    </div>
  );
}
