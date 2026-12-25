import type { APIRoute } from 'astro';
import { siteCardResponse } from '../../lib/hub-card';

/** The /browse/ page is a share surface too; its link should preview as a card, not bare text. */

export const GET: APIRoute = () => siteCardResponse('browse');
