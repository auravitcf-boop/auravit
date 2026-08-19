# Plan: Motoboy Delivery Calculation Overhaul

We will implement a precise distance-based delivery calculation system that computes the fee based on the distance from the operation base to the customer's coordinates. The configuration will remain in **Configurações → Áreas de Entrega (Motoboy)**.

## Proposed Changes

### 1. Database Schema Enhancements
- Add `base_fee`, `km_rate`, and `min_fee` to the `delivery_base` table to allow global distance-based pricing (e.g., $10 base + $2 per km).
- Keep the `delivery_rules` table for regional overrides (e.g., specific neighborhoods or cities with fixed prices).

### 2. Frontend: Admin Configuration (`DeliveryAreasSection.tsx`)
- Update the **Base de Operação** section to include inputs for:
    - Base Fee (Taxa Base)
    - Value per KM (Valor por KM)
    - Minimum Fee (Taxa Mínima)
- Add a "Geocodificar" button to the base address to fetch coordinates via Nominatim/OSM if not manually entered.

### 3. Frontend: Checkout Logic (`checkout.tsx`)
- Implement a robust calculation engine:
    1. **Regional Check**: First, check if the address matches a specific `delivery_rule` (e.g., "Rio das Ostras - Costa Azul").
    2. **Distance Calculation**: If no regional rule matches, use the customer's coordinates (fetched via Cep/Address) and calculate the straight-line distance to the `delivery_base`.
    3. **Pricing Formula**: `Fee = max(Base Fee + (Distance * Km Rate), Min Fee)`.
    4. **Fallback**: If coordinates can't be resolved, fallback to a default city-wide fixed fee from `delivery_rules`.

### 4. Logistics Verification
- Ensure the delivery fee is clearly displayed in the checkout summary.
- Pass the calculated fee and delivery method correctly to the `createOrder` function.

## Technical Details

- **Distance Formula**: Haversine formula (already implemented in `checkout.tsx`, will be refined).
- **Geocoding**: Use OpenStreetMap's Nominatim (public API) for address-to-coordinate conversion during checkout when a CEP is entered.
- **Tokens**: No new secrets required; using public geocoding APIs.

## User Review Required
> [!IMPORTANT]
> The straight-line distance (Haversine) is an approximation. Real-world route distance (Google Maps API) would require an API key. For now, we will use straight-line distance with a configurable multiplier (e.g., 1.3x) to account for road winding, which is standard for simple implementations.
