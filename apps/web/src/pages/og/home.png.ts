import type { APIRoute } from 'astro';
import { siteCardResponse } from '../../lib/hub-card';

/** The homepage is the most-shared link of all; it previews as the atlas, not one novel. */

export const GET: APIRoute = () => siteCardResponse('home');
