import { t } from './i18n';
export const OPERATOR_NAME = (import.meta.env?.VITE_OPERATOR_NAME as string | undefined)?.trim() || '';
export const CONTACT_EMAIL = (import.meta.env?.VITE_CONTACT_EMAIL as string | undefined)?.trim() || '';

export const TERMS_VERSION = '2026-12-04';
export const TERMS_UPDATED = t('4 December 2026');
export const POLICY_UPDATED = t('4 December 2026');

export const operatorLabel = () => OPERATOR_NAME || t("the person who runs Kasa Finance");
