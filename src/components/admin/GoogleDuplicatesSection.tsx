import { useState } from "react";
import { Loader2, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useConfirmTap } from "@/components/admin/ConfirmDeleteButton";

type Contact = { resourceName: string; name: string; phone: string };
type Group = { key: string; client: { id: string; name: string; contact: string | null } | null; contacts: Contact[] };

// Lista contatos do Google com o mesmo telefone. Mantém o ligado ao cliente (ou o primeiro) e apaga os outros só após confirmação.
export function GoogleDuplicatesSection() {
  const [busy, setBusy] = useState(false);
  const [groups, setGroups] = useState<Group[] | null>(null);
  // Apagar em dois toques: o primeiro arma o botão, o segundo apaga.
  const confirmTap = useConfirmTap();

  const scan = async () => {
    setBusy(true);
    setGroups(null);
    try {
      const { data: started, error } = await supabase.rpc("google_duplicates_scan_start" as never);
      if (error) throw error;
      if (!started) throw new Error("A conexão com o Google ainda está sendo renovada. Tente de novo em 1 minuto.");
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const { data, error: e2 } = await supabase.rpc("google_duplicates_scan_result" as never);
        if (e2) throw e2;
        const res = data as unknown as { state: string; groups?: Group[]; error?: string };
        if (res.state === "done") return setGroups(res.groups ?? []);
        if (res.state === "error") throw new Error("O Google não respondeu. Tente de novo.");
      }
      throw new Error("A busca demorou demais. Tente de novo.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao procurar");
    } finally {
      setBusy(false);
    }
  };

  const keepOf = (g: Group) =>
    g.client?.contact && g.contacts.some((c) => c.resourceName === g.client!.contact) ? g.client.contact : g.contacts[0]?.resourceName;
  const extras = (groups ?? []).flatMap((g) => g.contacts.filter((c) => c.resourceName !== keepOf(g)).map((c) => c.resourceName));

  const remove = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("google_duplicates_delete" as never, { _resource_names: extras } as never);
    setBusy(false);
    if (error) return toast.error("Não foi possível apagar");
    toast.success(`${data} contato(s) serão apagados em instantes`);
    setGroups([]);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Novos clientes já são ligados ao contato existente com o mesmo telefone. Aqui você limpa os repetidos antigos.
      </p>
      <Button onClick={scan} disabled={busy} className="w-full">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Procurar repetidos
      </Button>
      {groups && groups.length === 0 && <p className="text-sm text-muted-foreground">Nenhum contato repetido.</p>}
      {groups && groups.length > 0 && (
        <>
          <ul className="space-y-2">
            {groups.map((g) => (
              <li key={g.key} className="rounded-xl border border-border p-3 text-sm">
                <p className="font-semibold">{g.client?.name ?? g.contacts[0]?.name ?? "Sem nome"}</p>
                {g.contacts.map((c) => (
                  <p key={c.resourceName} className="flex min-w-0 justify-between gap-2 text-muted-foreground">
                    <span className="truncate">{c.name || "Sem nome"} · {c.phone}</span>
                    <span className={c.resourceName === keepOf(g) ? "text-primary" : "text-destructive"}>
                      {c.resourceName === keepOf(g) ? "Manter" : "Apagar"}
                    </span>
                  </p>
                ))}
              </li>
            ))}
          </ul>
          <Button variant="destructive" onClick={() => confirmTap.tap("all", remove)} disabled={busy} className="w-full">
            <Trash2 className="h-4 w-4" />{" "}
            {confirmTap.armed("all")
              ? `Toque de novo para apagar ${extras.length} do Google`
              : `Apagar ${extras.length} repetido(s)`}
          </Button>
        </>
      )}
    </div>
  );
}
