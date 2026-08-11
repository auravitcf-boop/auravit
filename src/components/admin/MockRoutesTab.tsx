import { MapPin, MessageCircle, Info, CalendarDays, Truck } from "lucide-react";
import { brl } from "@/utils/format";
import { useState } from "react";

const MOCK_PEDIDOS = [
  { id: "DEMO-001", client: "Mariana Costa", phone: "(11) 98888-1001", address: "Av. Paulista, 1000, Bela Vista, São Paulo - SP, 01310-100", total: 1900, status: "Pronto para entrega", products: "Botox Dysport 500UI × 2" },
  { id: "DEMO-002", client: "Ricardo Almeida", phone: "(11) 97777-1002", address: "Rua Haddock Lobo, 450, Cerqueira César, São Paulo - SP", total: 690, status: "A caminho", products: "GHK-CU Biogenesis 100mg × 1" },
  { id: "DEMO-003", client: "Fernanda Martins", phone: "(11) 96666-1003", address: "Rua Oscar Freire, 820, Pinheiros, São Paulo - SP", total: 3280, status: "Pendente", products: "Botox Dysport 500UI × 1, GHK-CU Alluvi × 2" },
  { id: "DEMO-004", client: "Lucas Ferreira", phone: "(11) 95555-1004", address: "Rua dos Pinheiros, 720, Pinheiros, São Paulo - SP", total: 1380, status: "Entregue", products: "GHK-CU Biogenesis 100mg × 2" },
  { id: "DEMO-005", client: "Camila Rodrigues", phone: "(11) 94444-1005", address: "Alameda Santos, 1500, Jardins, São Paulo - SP", total: 2850, status: "Pronto para entrega", products: "Botox Dysport 500UI × 3" },
  { id: "DEMO-006", client: "Bruno Santos", phone: "(11) 93333-1006", address: "Rua Bela Cintra, 320, Consolação, São Paulo - SP", total: 1190, status: "Em rota", products: "GHK-CU Alluvi × 1" },
  { id: "DEMO-007", client: "Juliana Mendes", phone: "(11) 92222-1007", address: "Rua Vergueiro, 900, Vila Mariana, São Paulo - SP", total: 950, status: "Pendente", products: "Botox Dysport 500UI × 1" },
];

export function MockRoutesTab() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Rotas</h2>
          <p className="text-sm text-white/50">Organize pedidos, acompanhe entregas e mantenha sua operação em movimento.</p>
        </div>
        <span className="rounded-full bg-amber-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-amber-500 border border-amber-500/20">Dados de Teste (DEMO)</span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[ { label: "Total", val: 7 }, { label: "Em rota", val: 5 }, { label: "Entregue", val: 1 }, { label: "Pendente", val: 1 } ].map(k => (
          <div key={k.label} className="surface rounded-2xl p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">{k.label}</p>
            <p className="font-display text-2xl font-bold text-white mt-1">{k.val}</p>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-[1fr_350px] gap-6">
        <div className="surface rounded-3xl p-4 min-h-[400px] flex items-center justify-center border-dashed border-white/10">
          <p className="text-white/30 flex items-center gap-2"><MapPin className="h-4 w-4" /> Mapa de demonstração indisponível</p>
        </div>
        <div className="space-y-4">
          {MOCK_PEDIDOS.map(p => (
            <div key={p.id} className="surface-hover p-4 rounded-2xl cursor-pointer">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-bold text-white">{p.id}</p>
                  <p className="text-sm text-white/80">{p.client}</p>
                  <p className="text-xs text-white/40">{p.address}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-white">{brl(p.total)}</p>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${p.status === 'Entregue' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-primary/20 text-primary'}`}>{p.status}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
