/**
 * Optional backend features that require database migrations / edge functions.
 *
 * The production Supabase project has not had the notifications migration or
 * the admin edge function deployed yet. Calling those endpoints produces 404 /
 * CORS errors on every page load, so they are disabled here until the backend
 * is ready. Set VITE_NOTIFICATIONS_ENABLED=true in the deployment environment
 * after applying `supabase/migrations/20261125010000_in_app_notifications.sql`
 * (and the later RBAC migration) to turn notifications back on.
 */
export const NOTIFICATIONS_ENABLED = import.meta.env.VITE_NOTIFICATIONS_ENABLED === 'true';

/**
 * The admin-user-management edge function is not deployed in production yet,
 * so the Supabase gateway returns 404 to the browser's CORS preflight.
 * Set VITE_ADMIN_FUNCTION_ENABLED=true after deploying the function with
 * `supabase functions deploy admin-user-management --no-verify-jwt`.
 */
export const ADMIN_FUNCTION_ENABLED = import.meta.env.VITE_ADMIN_FUNCTION_ENABLED === 'true';

/**
 * Stock tables come from the stock module migration. Until it is applied in
 * production, skip those queries so the app does not show a schema error.
 * Set VITE_STOCK_ENABLED=true after applying
 * `supabase/migrations/20261125020000_stock_module.sql`.
 */
export const STOCK_ENABLED = import.meta.env.VITE_STOCK_ENABLED === 'true';
