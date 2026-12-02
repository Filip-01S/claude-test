import { plApp } from './pl-app';
import { plLegal } from './pl-legal';
import { plPages } from './pl-pages';

/** Polish translations: English text → Polish (plural entries hold [one, few, many]). */
export const pl: Record<string, string | string[]> = { ...plApp, ...plPages, ...plLegal };
