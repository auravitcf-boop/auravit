import { createFileRoute } from '@tanstack/react-router'
import { CheckCircle2, ShieldCheck, Zap } from 'lucide-react'

export const Route = createFileRoute('/api/public/test-route')({
  component: TestRouteComponent,
})

function TestRouteComponent() {
  return (
    <div className="min-h-screen bg-[#050505] text-white flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-3xl border border-white/10 bg-white/[0.03] p-8 backdrop-blur-xl shadow-2xl relative overflow-hidden">
        <div className="absolute -top-24 -right-24 h-48 w-48 bg-blue-500/10 blur-[100px]" />
        
        <div className="relative space-y-6 text-center">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-blue-500/20 border border-blue-500/20 flex items-center justify-center">
            <Zap className="w-8 h-8 text-blue-400" />
          </div>
          
          <div className="space-y-2">
            <h1 className="text-2xl font-display font-bold tracking-tight">Rota de Teste Ativa</h1>
            <p className="text-white/50 text-sm">
              Esta é uma rota pública temporária para validar o funcionamento do sistema de roteamento e renderização.
            </p>
          </div>

          <div className="grid gap-3 pt-4">
            <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/[0.05] border border-white/5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <span className="text-sm font-medium">Renderização SSR/Client OK</span>
            </div>
            <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/[0.05] border border-white/5">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <span className="text-sm font-medium">Acesso Público Validado</span>
            </div>
          </div>

          <a 
            href="/"
            className="inline-block w-full py-3 rounded-xl bg-white text-black font-semibold hover:bg-white/90 transition-colors"
          >
            Voltar para o Início
          </a>
        </div>
      </div>
    </div>
  )
}
