/**
 * Execute esta instrucao no projeto: Apague somente a camada de interface/UI existente.
 *
 * Ou seja, quero remover completamente tudo que atualmente define como a interface é visualmente apresentada.
 *
 * Isso inclui a implementação visual existente de:
 *
 * Cores
 * Fundo
 * Tipografia
 * Hierarquia visual
 * Espaçamentos
 * Bordas
 * Contraste
 * Ícones
 * Botões
 * Inputs
 * Selects
 * Dropdowns
 * Menus
 * Popovers
 * Modais
 * Cards
 * Tabelas
 * Formulários
 * Calendários
 * Alertas
 * Badges
 * Hover
 * Focus
 * Active
 * Disabled
 * Loading
 * Empty states
 * Confirmações
 * Navegação visual
 * Componentes visuais internos
 * Classes de estilo antigas
 * Tokens de design antigos
 * Variáveis de cores antigas
 * Padrões visuais antigos
 * Componentes reutilizáveis responsáveis pela aparência antiga
 * Estilos específicos de páginas que fazem parte do design antigo
 *
 * Tudo relacionado à APARÊNCIA deve ser reconstruído.
 *
 * O QUE DEVE PERMANECER
 *
 * Mantenha integralmente:
 *
 * Todas as páginas existentes
 * Todas as rotas existentes
 * Todas as informações existentes
 * Todos os textos existentes
 * Todos os campos existentes
 * Todas as opções existentes
 * Todos os menus existentes em termos de conteúdo
 * Todos os filtros existentes
 * Todas as tabelas e seus dados
 * Todos os formulários e seus campos
 * Todos os fluxos
 * Todas as ações
 * Todas as funcionalidades
 * Toda a lógica de negócio
 * Todas as integrações
 * Todos os dados
 * Todas as permissões
 * Toda a estrutura funcional
 *
 * Nada disso deve ser removido ou alterado.
 */
import { createFileRoute } from "@tanstack/react-router";
import { Logo } from "@/components/brand/Logo";
import { useEffect, useState } from "react";
import { LgpdBanner } from "@/components/lgpd/LgpdBanner";
import { CartDrawer } from "@/components/catalog/CartDrawer";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    title: "Auravit | Em Manutenção",
    meta: [
      {
        name: "description",
        content: "Nossa interface está sendo reconstruída.",
      },
    ],
  }),
});

function Index() {
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    const handler = () => setIsCartOpen(true);
    window.addEventListener("auravit:open-cart", handler);
    return () => window.removeEventListener("auravit:open-cart", handler);
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 text-center">
      <div className="space-y-6 max-w-md">
        <Logo size={64} />
        <h1 className="text-4xl font-display font-bold text-foreground tracking-tight">Em Manutenção</h1>
        <p className="text-muted-foreground leading-relaxed">
          Nossa interface está sendo reconstruída do zero para garantir a melhor experiência.
        </p>
      </div>
      <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
      <LgpdBanner />
    </div>
  );
}
