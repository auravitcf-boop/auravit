# Plan — Fix Order Creation Failure

Investigate and resolve the issue where clicking "Confirmar e criar pedido" fails to create an order in the admin interface.

## User Review Required

> [!IMPORTANT]
> The admin interface currently has a syntax error in `src/components/admin/OrdersTab.tsx` (a missing closing brace from a previous edit) which is causing a `PARSE_ERROR` and preventing the tab from loading. I will fix this first.

## Proposed Changes

### 1. Fix Syntax Error in Admin Interface
- Restore the missing closing brace in `src/components/admin/OrdersTab.tsx`.
- Ensure the file is valid and correctly exports all components.

### 2. Hardened Order Creation Logic
- **Validation Feedback**: Add explicit toast notifications for validation failures (e.g., "Add a product", "Select a client").
- **UI State**: Disable the "Confirmar e criar pedido" button while the request is in progress to prevent duplicate orders.
- **Success Handling**: Close the dialog and reset the form state immediately after successful creation to provide clear feedback.

### 3. Service Layer Refinement
- **Error Handling**: Enhance `createOrder` in `src/services/db.ts` to log specific database errors to the console, aiding in debugging.
- **Client Association**: Ensure that when a new client is created during order creation, it correctly returns the ID and associates it with the order.

### 4. End-to-End Validation
- Run a targeted Playwright test to verify:
  - Creating an order without discount.
  - Creating an order with BRL discount.
  - Creating an order with percentage discount.
  - Verifying the order persists after a page refresh.

## Technical Details

- **Affected Files**:
  - `src/components/admin/OrdersTab.tsx`: Fix syntax, add loading states, and handle success feedback.
  - `src/services/db.ts`: Improve error logging and check client insertion logic.
  - `src/hooks/useDb.ts`: Ensure mutations correctly invalidate the order list.
- **Design Consistency**: All admin UI changes will strictly follow the **Charcoal Dark** (#15171A) theme tokens.
