import { t } from './i18n';
import { deviceUnlock } from './lock';

/** The name of this device's unlock, for buttons and settings ("Face ID", "Windows Hello PIN"…). */
export function unlockName(): string {
  switch (deviceUnlock()) {
    case 'faceid':
      return t('Face ID');
    case 'touchid':
      return t('Touch ID');
    case 'ios':
      return t('Face ID or Touch ID');
    case 'mac':
      return t('Touch ID or your Mac password');
    case 'windows':
      return t('Windows Hello PIN');
    case 'android':
      return t('fingerprint or screen lock');
    default:
      return t("your device's screen lock");
  }
}
