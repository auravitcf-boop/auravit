# Plan: Admin Consistency, Account Navigation, and Shared Profile Data

Refine the administrative console and store catalog to ensure a unified visual identity and functional consistency across the platform.

## Proposed Changes

### 1. Navigation and Identity
- **Navigation Fix**: Update the profile icon in the Catalog header (`src/routes/index.tsx`) to navigate to `/minha-conta` instead of opening a drawer.
- **My Account UI**: Redesign `/minha-conta` using the "Charcoal Dark Premium" theme:
  - Charcoal lead background (`#15171A`).
  - Sophisticated glassmorphism for cards and forms.
  - Consistent typography and buttons.
- **Logistics UI**: Update `/rotas` to use the `admin-shell` theme, ensuring it looks like a native part of the Admin Console.

### 2. Data Consistency (My Account & Checkout)
- **Shared Data Source**: Ensure `/minha-conta` and `/checkout` use the same `Client` structure from `src/services/db.ts` and `src/types/index.ts`.
- **Unified Profile Form**: Expand the profile form in `/minha-conta` to include all fields required for checkout (CEP, Address, CPF, etc.).
- **Automatic Sync**: Changes in `/minha-conta` will persist to the `clients` table, which is already used by `checkout.tsx` via `useMyClient`.

### 3. Visual Redesign
- **Admin Layout Re-use**: Where possible, wrap administrative routes (including `/rotas`) in consistent layout wrappers or apply the same CSS utilities (`admin-shell`, `glass-panel`).
- **Form Standardization**: Use single-page scrollable forms for profile management, matching the new admin standard.

## Technical Details

### Database / Backend
- No schema changes needed (the `clients` table already has the necessary fields from a previous migration).
- Ensure RLS policies allow users to read/update their own client record.

### Components
- **Account Icon**: Wrap `UserRound` in a `Link` or use `useNavigate` with event propagation fixes if needed.
- **ProfileForm**: Extract or expand `ProfileForm` in `src/routes/minha-conta.tsx` to handle the full `Client` type.
- **Rotas Route**: Apply `admin-shell` class to the main container in `src/routes/rotas.tsx` and use the design tokens defined in `src/styles.css`.

### Navigation Architecture
- **Admin Sidebar**: Add "Minha Conta" to the admin sidebar if appropriate, or ensure it's easily accessible from the admin header.
