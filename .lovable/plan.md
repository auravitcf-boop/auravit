# Plan: Reconstruct "Exclusive Area" landing page

Reconstruct the restricted access screen in `src/components/auth/AuthGate.tsx` to exactly match the provided reference image (image-57.png). This screen appears when an unauthenticated user tries to access private routes like the homepage.

## Design Specification (High-Fidelity)

- **Background**: Pure white (`#ffffff`).
- **Logo Container**: 
  - Horizontal layout matching the image (Icon + Text).
  - Logo icon: Circular container with the logo.
  - Logo text: "Auravit" in bold charcoal/black.
- **Title**: "Área Exclusiva" in a medium-bold, dark charcoal font.
- **Description**: "Crie sua conta para acessar o catálogo e fazer pedidos." in a lighter grey, refined font.
- **Action Button**:
  - Label: "Entrar / Criar Conta"
  - Color: Solid professional blue (`#0870C9`).
  - Text: White, bold.

## Technical Tasks

1. **Modify `src/components/auth/AuthGate.tsx`**:
   - Replace the current restricted UI with the new high-fidelity design.
   - Use Tailwind classes for the exact spacing and layout shown in the image.
   - Center all elements.
