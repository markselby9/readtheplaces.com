import type { APIRoute } from 'astro';
import { siteCardResponse } from '../../lib/hub-card';

/** The /contribute/ page is a share surface too; its link should preview as a card, not bare text. */

export const GET: APIRoute = () => siteCardResponse('contribute');
