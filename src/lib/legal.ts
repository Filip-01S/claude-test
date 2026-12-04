import { t } from './i18n';
/**
 * Who runs Kasa and how to reach them. Set at build time (GitHub → Settings →
 * Secrets and variables → Actions → Variables): VITE_OPERATOR_NAME and
 * VITE_CONTACT_EMAIL. Kept out of the code so no personal details live in the repo.
 */
export const OPERATOR_NAME = (import.meta.env?.VITE_OPERATOR_NAME as string | undefined)?.trim() || '';
export const CONTACT_EMAIL = (import.meta.env?.VITE_CONTACT_EMAIL as string | undefined)?.trim() || '';

/** Bump when the terms change in a way people should agree to again. */
export const TERMS_VERSION = '2026-12-04';
export const TERMS_UPDATED = t('4 December 2026');
export const POLICY_UPDATED = t('4 December 2026');

export const operatorLabel = () => OPERATOR_NAME || t("the person who runs Kasa");
