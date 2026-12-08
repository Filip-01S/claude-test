import { plApp } from './pl-app';
import { plLegal } from './pl-legal';
import { plPages } from './pl-pages';
import { plPremium } from './pl-premium';
import { plInvoices } from './pl-invoices';
import { plE2E } from './pl-e2e';
import { plMore } from './pl-more';
import { plPlans } from './pl-plans';
import { plExtras } from './pl-extras';
import { plTools } from './pl-tools';
import { plToolkit } from './pl-toolkit';

export const pl: Record<string, string | string[]> = { ...plApp, ...plPages, ...plLegal, ...plPremium, ...plInvoices, ...plE2E, ...plMore, ...plPlans, ...plExtras, ...plTools, ...plToolkit };
