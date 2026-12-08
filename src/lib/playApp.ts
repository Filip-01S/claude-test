// True inside the Google Play (Trusted Web Activity) app. The Play listing opens `?source=twa`, and Chrome
// sets an android-app:// referrer; we remember it because later navigations lose both.
// Google Play doesn't allow selling digital subscriptions through other payment systems in the app,
// so buying Premium and gifts is hidden there. People who already have Premium keep it.
const KEY = 'kasa-play-app';

export const isPlayApp = (() => {
  let on = false;
  try {
    on =
      new URLSearchParams(location.search).get('source') === 'twa' ||
      document.referrer.startsWith('android-app://') ||
      sessionStorage.getItem(KEY) === '1';
    if (on) sessionStorage.setItem(KEY, '1');
  } catch {
  }
  return () => on;
})();
