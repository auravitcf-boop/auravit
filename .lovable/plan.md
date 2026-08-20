# Plano de Reconstrução Estética Auravit

Resetamos a camada visual para um estado neutro e profissional. Agora, reconstruiremos a interface do zero seguindo um padrão minimalista e de alta qualidade, focando em consistência e clareza.

## 1. Design System Centralizado
Toda a estética será baseada em variáveis semânticas no `src/styles.css`, permitindo atualizações globais e garantindo que cada componente (botões, cards, inputs) tenha o mesmo comportamento visual em toda a aplicação.

- **Cores principais**: Azul profissional para ações primárias, cinzas neutros para superfícies e estados secundários.
- **Tipografia**: Montserrat para títulos (font-display) e Poppins/Inter para corpo de texto.
- **Formas**: Arredondamento unificado em 8px (`--radius: 0.5rem`) para um visual moderno e limpo.
- **Componentes**: Remoção definitiva de degradês e glassmorphism excessivo, priorizando superfícies sólidas ou com elevações sutis (sombras).

## 2. Áreas de Atuação

### Administrativo (`/admin` e `/rotas`)
- Reintroduzir o tema **Charcoal Dark** de forma robusta e oficial através de tokens CSS.
- **Sidebar**: Visual minimalista com ícones claros e estados ativos bem definidos.
- **Tabelas e Listas**: Layouts espaçosos, bordas finas e tipografia legível.
- **Formulários e Modais**: Reconstrução dos "wizards" para manter o fluxo funcional, mas com estética integrada ao novo sistema.

### Loja e Checkout (`/`, `/checkout`, `/minha-conta`)
- Manter o **Tema Claro** profissional.
- **Catálogo**: Cards de produtos limpos com destaque para imagem e preço.
- **Checkout**: Fluxo linear com seções bem separadas e legibilidade máxima.
- **Minha Conta**: Dashboard de usuário organizado por tabs neutras.

## Detalhes Técnicos
- Atualização do `src/styles.css` com as definições de cores reais (fundo `#0D0F12` para admin, branco para loja).
- Padronização de classes utilitárias no Tailwind para evitar hardcoding de cores em componentes.
- Revisão de todos os componentes em `src/components/ui/` para refletir as novas variáveis de tema.
- Implementação de escopo CSS (ex: `.admin-shell`) para garantir que o tema dark não vaze para a loja.
