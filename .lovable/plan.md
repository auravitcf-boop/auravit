# Plan - "Pedido por Link" (Order via Link)

Implement a new administrative feature that allows sellers to create manual orders and share a secure link for customers to complete their registration, verify order details, and choose a payment method.

## User Review Required

> [!IMPORTANT]
> - The secure link will use a new `secure_token` field in the `orders` table.
> - "New customers" will be prompted to create an account during the confirmation process.
> - Existing customers must log in to access the order.

## Proposed Changes

### Database & Types
- **SQL Migration**:
    - Add `secure_token` (UUID) to `public.orders` to allow access without sequential IDs.
    - Add `origin` column to `public.orders` (enum: 'site', 'link', default 'site').
    - Add `status` value `'waiting_client'` to `public.order_status`.
    - Grant anonymous select on `orders` and `order_items` ONLY where `secure_token` matches (secure read-only view).
- **Types**: Update `Order` type in `src/types/index.ts` to include `secureToken`, `origin`, and the new status.

### Backend (Server Functions / Services)
- **src/services/db.ts**:
    - Update `createOrder` to support optional `clientId` and generate `secure_token` for link-based orders.
    - Add `getOrderByToken(token)` to fetch order data anonymously.
    - Add `confirmOrderLink(tokenId, data)` to bind a client (existing or new) to the order and update status to `confirmed`.

### Administrative UI (Admin Panel)
- **Order Creation**:
    - Update `OrderForm.tsx` to allow "New Customer" selection (minimal data: name/phone).
    - Add a "Create Link" option in the Order creation/edit flow.
- **Order Management**:
    - Add "Copy Link" and "Send via WhatsApp" buttons to orders with `origin: 'link'`.
    - Display the `origin` badge in the order lists.

### Customer-Facing UI (The Link)
- **New Route**: `src/routes/pedido.$token.tsx`:
    - Secure landing page for the customer.
    - Summary of items, quantities, and prices.
    - **Step 1: Auth**: Toggle between "Already have an account" (Login) and "I'm new" (Register).
    - **Step 2: Data Confirmation**: Form for address, CPF, and phone.
    - **Step 3: Payment**: Choice of Pix, Credit, or Debit.
    - **Step 4: Confirmation**: Final button to submit and redirect to a success page.

### Security
- RLS updates to allow anonymous retrieval of specific orders via `secure_token`.
- Ensure customers cannot modify order items/prices.

## Technical Details
- **Route**: `/pedido/[token]` (e.g., `/pedido/550e8400-e29b-41d4-a716-446655440000`).
- **Logic**: If a user is not logged in, show the Auth gate within the context of the order.
- **WhatsApp Template**: A specific template for sharing the order link.
