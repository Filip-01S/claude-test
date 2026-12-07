export const leavingForSite = (() => {
  try {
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
