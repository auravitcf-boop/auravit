# Plan - Redesign "Novo Pedido" Modal

Redesign the "Novo Pedido" (New Order) modal in `src/components/admin/OrdersTab.tsx` into a modern, 4-step flux (Cliente, Itens, Entrega, Resumo) following the "Charcoal Dark" aesthetic and SaaS patterns.

## User Review Required

> [!IMPORTANT]
> This redesign changes the layout from a single long form to a stepped process. All existing logic (RLS, validation, WhatsApp generation, calculations) will be preserved.

- **Step 1: Cliente** - Search existing clients, new client registration (via `details`), and "Pedido por Link" toggle.
- **Step 2: Itens** - Product table with improved "Add Product" visibility.
- **Step 3: Entrega** - Logistics info (Status, Date, Delivery Fee).
- **Step 4: Resumo** - Final overview for verification before submission.

## Proposed Changes

### Admin Components

#### [src/components/admin/OrdersTab.tsx](src/components/admin/OrdersTab.tsx)
- Add `StepIndicator` component for visual progress.
- Overhaul `OrderFormDialog` state to include `currentStep` (0-3).
- Implement stepped rendering for the main content area.
- Create a fixed footer with "Cancelar", "Voltar" (if step > 0), and "Próximo / Confirmar".
- Add "Resumo Final" view for the last step.
- Redesign "Itens" table for better contrast and empty state.
- Redesign "Desconto" and "Resumo" as a clean two-column footer in Step 2.

### Visual Polish
- Use `admin-shell-content` and `glass-strong` classes.
- Standardize spacing using Tailwind `gap-6` and `space-y-8`.
- Ensure mobile/tablet responsiveness for all steps.

## Technical Details

- **State Management**: Use local `useState` for `currentStep`.
- **Validation**: Perform step-specific validation before allowing "Próximo".
- **Step 1**: Requires Client Name + Phone.
- **Step 2**: Requires at least 1 item.
- **Step 3**: Optional (Status defaults to Pending).
- **Step 4**: Read-only verification.
- **Persistence**: All logic for Supabase mutations remains identical.
