/**
 * Signing in with an account. Until accounts launch the app is used on the device only: the
 * sign-in screen offers Google sign-in as "coming soon" and email sign-up is not shown.
 *
 * Turned on with VITE_ACCOUNTS=on at build time (for the build that ships with the server), or
 * in a browser with localStorage "applycator.accounts" = "on" (development and the end-to-end
 * tests). The server address is never asked: it is the site itself, or VITE_API_URL in the
 * phone apps.
 */
export function accountsEnabled(): boolean {
  if ((import.meta.env?.VITE_ACCOUNTS as string | undefined) === 'on') return true;
  try {
    return localStorage.getItem('applycator.accounts') === 'on';
  } catch {
    return false;
  }
}
