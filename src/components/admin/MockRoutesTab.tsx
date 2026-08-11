import { MapPin, MessageCircle, Info, CalendarDays, Truck, UserRound, ArrowLeft } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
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
  const [selected, setSelected] = useState<string | null>(null);
  const selectedOrder = MOCK_PEDIDOS.find(p => p.id === selected);
  const isRotasPath = typeof window !== "undefined" && window.location.pathname === "/rotas";

  return (
    <div className={`min-h-screen ${isRotasPath ? 'bg-[#15171A]' : ''}`}>
      {isRotasPath && (
        <header className="border-b border-white/5 bg-[#111316]/80 backdrop-blur-xl sticky top-0 z-30">
          <div className="container mx-auto flex items-center justify-between px-4 py-4">
            <div className="flex items-center gap-4">
              <Logo tagline={false} />
              <span className="h-4 w-[1px] bg-white/10 hidden sm:block" />
              <span className="text-[10px] font-bold text-amber-500/60 uppercase tracking-widest bg-amber-500/5 px-2 py-0.5 rounded-lg border border-amber-500/10 hidden sm:block">Demo</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex flex-col items-end">
                <span className="text-[10px] font-bold text-white/20 uppercase tracking-widest">Entregador Demo</span>
                <span className="text-xs font-medium text-white/80">Carlos Oliveira</span>
              </div>
              <div className="h-9 w-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                <UserRound className="h-4 w-4" />
              </div>
            </div>
          </div>
        </header>
      )}

      <div className={`space-y-6 animate-fade-in ${isRotasPath ? 'container mx-auto px-4 py-8' : ''}`}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Rotas</h2>
            <p className="text-sm text-white/50">Organize pedidos, acompanhe entregas e mantenha sua operação em movimento.</p>
          </div>
          <span className="rounded-full bg-amber-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-amber-500 border border-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.1)]">
            [ DADOS DE TESTE ]
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[ 
            { label: "Total", val: 7, color: "text-white" }, 
            { label: "Em rota", val: 5, color: "text-blue-400" }, 
            { label: "Entregue", val: 1, color: "text-emerald-400" }, 
            { label: "Pendente", val: 1, color: "text-amber-400" } 
          ].map(k => (
            <div key={k.label} className="surface rounded-2xl p-4 border border-white/[0.03]">
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">{k.label}</p>
              <p className={`font-display text-2xl font-bold mt-1 ${k.color}`}>{k.val}</p>
            </div>
          ))}
        </div>

        <div className="surface rounded-3xl p-6 border border-white/[0.05]">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <div className="space-y-2">
              <h2 className="font-display text-xl font-bold text-white flex items-center gap-3">
                Rota de Teste E2E 
                <span className="text-[10px] font-bold text-amber-500/60 uppercase tracking-widest bg-amber-500/5 px-2 py-1 rounded-lg border border-amber-500/10">Demo</span>
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-xs text-white/40">
                <span className="inline-flex items-center gap-1.5"><Truck className="h-3.5 w-3.5" /> Carlos Oliveira — DEMO</span>
                <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> {new Date().toLocaleDateString("pt-BR")}</span>
                <span className="inline-flex items-center gap-1.5 font-bold text-primary uppercase tracking-widest">Van Branca • DEMO</span>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold text-white/20 uppercase tracking-widest mb-1">Total da Rota</p>
              <div className="font-display text-2xl font-bold tabular-nums text-white">{brl(12240)}</div>
            </div>
          </div>

          <div className="grid lg:grid-cols-[1fr_380px] gap-8">
            <div className="relative surface rounded-3xl min-h-[500px] overflow-hidden border border-white/[0.05] bg-[#0d0d0f] flex flex-col items-center justify-center group">
              {/* Mock do Mapa */}
              <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(#ffffff_1px,transparent_1px)] [background-size:40px_40px]" />
              <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#0d0d0f]/50 to-[#0d0d0f]" />
              
              {MOCK_PEDIDOS.map((p, i) => {
                const x = 20 + (i * 12) % 60;
                const y = 20 + (i * 15) % 60;
                const isSelected = selected === p.id;
                
                let color = "bg-neutral-500";
                if (p.status === "Pronto para entrega") color = "bg-blue-500";
                if (p.status === "Em rota" || p.status === "A caminho") color = "bg-amber-500";
                if (p.status === "Entregue") color = "bg-emerald-500";

                return (
                  <div 
                    key={p.id}
                    onClick={() => setSelected(p.id)}
                    className={`absolute cursor-pointer transition-all duration-300 transform ${isSelected ? 'scale-150 z-10' : 'hover:scale-125'}`}
                    style={{ left: `${x}%`, top: `${y}%` }}
                  >
                    <div className={`h-4 w-4 rounded-full border-2 border-white/20 shadow-[0_0_15px_rgba(0,0,0,0.5)] ${color}`} />
                    {isSelected && (
                      <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-white text-[#0d0d0f] text-[10px] font-bold px-2 py-1 rounded whitespace-nowrap shadow-xl animate-bounce">
                        {p.client}
                      </div>
                    )}
                  </div>
                );
              })}
              
              <div className="relative z-10 text-center space-y-4 max-w-xs p-8">
                <div className="h-16 w-16 bg-white/[0.03] rounded-2xl flex items-center justify-center mx-auto border border-white/5">
                  <MapPin className="h-8 w-8 text-white/20" />
                </div>
                <h3 className="font-display text-lg font-bold text-white/40">Visualização de Mapa</h3>
                <p className="text-xs text-white/20 leading-relaxed">
                  Integração com mapas em modo de demonstração. Os pontos representam a localização aproximada de cada parada.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-white/30">Lista de Paradas</h3>
              <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                {MOCK_PEDIDOS.map(p => {
                  const isSelected = selected === p.id;
                  return (
                    <div 
                      key={p.id} 
                      onClick={() => setSelected(p.id)}
                      className={`surface p-4 rounded-2xl cursor-pointer transition-all border ${isSelected ? 'border-primary/50 bg-primary/5 shadow-[0_8px_20px_-8px_rgba(22,131,247,0.2)]' : 'border-white/[0.03] hover:bg-white/[0.02] hover:border-white/[0.08]'}`}
                    >
                      <div className="flex justify-between items-start gap-4">
                        <div className="min-w-0">
                          <p className="font-mono text-[10px] text-white/20 mb-1">#{p.id}</p>
                          <p className="font-bold text-white truncate">{p.client}</p>
                          <p className="text-[11px] text-white/40 truncate mt-0.5">{p.address.split(',')[0]}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-display text-sm font-bold text-white tabular-nums">{brl(p.total)}</p>
                          <span className={`mt-1.5 inline-block text-[9px] font-bold px-2 py-0.5 rounded-lg uppercase tracking-wider ${
                            p.status === 'Entregue' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 
                            p.status === 'Pendente' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                            'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                          }`}>{p.status}</span>
                        </div>
                      </div>

                      {isSelected && (
                        <div className="mt-4 pt-4 border-t border-white/5 animate-slide-down">
                          <div className="space-y-3">
                            <div className="space-y-1">
                              <p className="text-[9px] font-bold text-white/20 uppercase tracking-widest">Itens</p>
                              <p className="text-xs text-white/80">{p.products}</p>
                            </div>
                            <div className="flex gap-2">
                              <button className="flex-1 bg-primary px-3 py-2 rounded-xl text-[11px] font-bold text-white shadow-lg shadow-primary/20 hover:scale-[1.02] transition-transform">
                                Ver pedido
                              </button>
                              <button className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.05] border border-white/10 hover:bg-white/10">
                                <MessageCircle className="h-4 w-4 text-emerald-400" />
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
