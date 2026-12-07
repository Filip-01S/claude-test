/**
 * Like a product's front page before its web app: a first-time visitor who isn't signed in
 * lands on the website (welcome/), which links back with ?app. Everyone else goes straight in:
 * the installed home-screen app, anyone signed in or who has been in before, and any link with
 * a hash or query (sign-in emails, #privacy, Siri shortcuts).
 */
export const leavingForSite = (() => {
  try {
    // An invite link (?ref=CODE): remember who invited this person until they're signed in.
    const ref = new URLSearchParams(location.search).get('ref');
    if (ref && /^[A-Za-z0-9]{6,12}$/.test(ref)) localStorage.setItem('kasa-ref', ref.toUpperCase());
    const nav = navigator as Navigator & { standalone?: boolean };
    if (matchMedia('(display-mode: standalone)').matches || nav.standalone) return false;
    if (new URLSearchParams(location.search).has('app')) {
      localStorage.setItem('seen-site', '1');
      return false;
    }
    if (location.hash || location.search) return false;
    if (localStorage.getItem('seen-site') || localStorage.getItem('pocket-ledger-auth')) return false;
    location.replace(`${import.meta.env.BASE_URL}welcome/`);
    return true;
  } catch {
    return false;
  }
})();
