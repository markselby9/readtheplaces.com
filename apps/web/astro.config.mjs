// @ts-check
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://readtheplaces.com',

  // Static by default. The reader is the only island; every other page ships
  // zero JavaScript, which is what makes the walk pages indexable and fast.
  output: 'static',

  integrations: [
    svelte(),
    // The reader (/book/read/) is the interactive twin of the book page, not
    // separate content: it carries noindex and stays out of the sitemap, so
    // the book page is the one URL search engines are asked to rank.
    sitemap({ filter: (page) => !page.endsWith('/read/') }),
  ],
  build: { inlineStylesheets: 'auto' },
  devToolbar: { enabled: false },
});
