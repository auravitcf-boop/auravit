# Google People API Integration Plan

Implement a native, automatic integration between the SaaS and Google Contacts using the Google People API (OAuth 2.0).

## 1. Google OAuth Authentication Flow

- **Settings Integration**: Add a dedicated "Google Integration" section in the admin settings tab.
- **Client Credentials**: Allow admins to securely save their Google Cloud `client_id` and `client_secret`.
- **OAuth Connection**: Implement the OAuth 2.0 flow to obtain a `refresh_token` with `https://www.googleapis.com/auth/contacts` scope.
- **Connection Management**: Display the connected account email and provide "Disconnect" functionality.

## 2. Automatic Synchronization Engine

- **Trigger**: Every time a client is created or updated in the SaaS, trigger the synchronization.
- **Data Pattern**:
    - **Google Contact Name**: `{Client Name} # {Last 4 Digits of Phone}`.
    - **Phone Cleaning**: Remove all non-numeric characters before extracting the last 4 digits.
    - **Original Data**: The SaaS database remains unchanged; only the Google Contact uses the pattern.
- **Duplicate Prevention**:
    - Search Google Contacts by phone/email before creating.
    - Store `google_contact_id` in the `clients` table to link records.
- **Background Processing**: Use a non-blocking server function call during client creation.

## 3. UI and Monitoring

- **Client List Status**: Add visual indicators (badges) in the client list:
    - `Synced`, `Pending`, `Error`, `No Connection`.
- **Manual Retry**: Add a "Sync Now" button for clients with `Error` or `Pending` status.
- **Error Tracking**: Log synchronization failures and display them in the admin interface.

## Technical Details

- **Database Changes**: The `google_contact_id`, `google_sync_status`, `last_google_sync_at`, and `google_sync_error` columns have been added to the `clients` table via migration.
- **Server Functions**:
    - `getGoogleContactsStatus`: Returns current connection state.
    - `saveGoogleCredentials`: Stores OAuth credentials.
    - `startGoogleAuthorization`: Initiates OAuth flow.
    - `syncClientToGoogle`: (New) Handles the logic for individual client syncing.
- **Sanitization**: Phone numbers will be sanitized using a regex `[^\d]` to extract digits accurately.
- **Security**: OAuth tokens are handled exclusively on the server side using the `supabaseAdmin` client for secure storage in `google_contacts_settings`.

## Implementation Tasks

- [ ] Update `src/types/index.ts` and `src/services/db.ts` to include new client fields.
- [ ] Create/Update `src/lib/google-contacts.server.ts` with the new naming pattern and sanitization logic.
- [ ] Implement `syncClientToGoogle` server function in `src/lib/google-contacts.functions.ts`.
- [ ] Redesign the "Google Integration" section in `src/components/admin/SettingsTab.tsx`.
- [ ] Add sync status badges and retry actions to `src/components/admin/ClientsTab.tsx`.
- [ ] Hook the synchronization trigger into `upsertClient` in `src/services/db.ts`.

---
**Required Google Cloud Setup**:
1. Enable **People API** in Google Cloud Console.
2. Create **OAuth 2.0 Client ID** (Web Application).
3. Add Redirect URI: `https://YOUR_DOMAIN/api/public/google-contacts-callback`.
4. Add Scopes: `.../auth/contacts` and `.../auth/userinfo.email`.
