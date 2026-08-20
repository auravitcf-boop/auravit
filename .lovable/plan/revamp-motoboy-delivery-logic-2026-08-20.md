# Revamp Motoboy Delivery Logic

Re-implement the Motoboy delivery logic to be strictly based on a registered list of cities. This list acts as the single source of truth for Motoboy availability in the checkout and admin areas.

## User Interface (Admin)

- **Refactor `DeliveryAreasSection.tsx`**: 
    - Rebuild using the **Charcoal Dark** pattern (#15171A BG, #1B1E22 Surfaces).
    - Remove the "Base de Operação" (distance/coordinates) section.
    - Simplify the rule management to focus on "Cities".
    - Each entry will have: City Name, Fee (optional/0 for "Consult"), and Active status.
    - Standardized list view with Add, Edit, Remove, and Toggle.

## Delivery Logic (Checkout & Admin)

- **Availability**: 
    - Motoboy option only appears if the address city exactly matches (case-insensitive, normalized) an active city in the registered list.
- **Fee Calculation**:
    - If a matching rule exists and has a `fee > 0`, display that fee.
    - If a matching rule exists but `fee` is `0`, display "**Consulte o valor da taxa de entrega**".
    - Remove all distance-based (Haversine) calculations and geocoding dependencies for Motoboy.
- **UI (Checkout)**:
    - Update the shipping method selection to clearly show the "Consult" message when the fee is 0.
    - Ensure "Transportadora" remains available as a fallback.

## Technical Details

- **Database**: Continue using `delivery_rules` table. The `region` and `ruleType` fields can be kept for backward compatibility or future use, but the primary filter for availability will be the `city` field.
- **Components to update**:
    - `src/components/admin/DeliveryAreasSection.tsx` (UI overhaul).
    - `src/routes/checkout.tsx` (Logic update).
    - `src/components/admin/OrderForm.tsx` (Logic sync).
- **Style Consistency**: Use existing design tokens:
    - Background: `#15171A`
    - Surface: `#1B1E22`
    - Accent: `#3B82F6` (Primary Blue)
    - Borders: `white/5` or `#282D33`
