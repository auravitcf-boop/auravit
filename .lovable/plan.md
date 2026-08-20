# Plan: Motoboy Delivery Calculation Revamp

Rebuild the delivery fee logic to ensure accuracy, transparency, and a better user experience across the checkout and admin interfaces.

## User Experience
- **Checkout**: As users enter their address, the system will dynamically show the correct motoboy fee or disable the option if unavailable.
- **Admin**: Admins can configure global distance-based pricing (Base Fee + KM Rate) and add specific regional overrides for fixed prices.
- **Accuracy**: Using a 1.3x multiplier on straight-line distance to better approximate real road travel.

## Technical Details
- **Geocoding**: Use OpenStreetMap's Nominatim (free) to convert customer addresses into coordinates.
- **Prioritization**:
  1.  **Regional Override**: Check for a match in `delivery_rules` (City + Region/Bairro).
  2.  **Distance-based**: Calculate distance from base (configured in `delivery_base`) using Haversine formula.
  3.  **City Fallback**: Use a city-wide fixed fee if configured.
- **Formula**: `max(Base Fee + (Estimated Distance * KM Rate), Minimum Fee)`.

## Implementation Steps
1.  **Refine Checkout Calculation**: Overhaul the `motoboyFee` logic in `src/routes/checkout.tsx` to handle async geocoding state correctly.
2.  **Enhance Admin Wizard**: Add a "Calculate Distance" button in the Order Form wizard to allow manual override/verification.
3.  **Logic Synchronization**: Ensure the same prioritization logic is shared between frontend and admin.
4.  **Error Handling**: Provide clear messages when geocoding fails or no rules apply.
