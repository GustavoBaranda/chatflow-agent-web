import { defineCollections, defineDocs, defineConfig, frontmatterSchema } from 'fumadocs-mdx/config';
import { z } from 'zod';
import { remarkSdkVersion } from './src/lib/remark-sdk-version';

const translationTrackingSchema = frontmatterSchema.extend({
  sourceRevision: z.string().optional(),
  sourceHash: z.string().optional(),
});

export const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    schema: translationTrackingSchema,
  },
});

/**
 * Release history rendered at /[locale]/changelog.
 * One MDX file per locale: content/changelog/<locale>/index.mdx.
 */
export const changelog = defineCollections({
  type: 'doc',
  dir: 'content/changelog',
  schema: translationTrackingSchema.extend({
    description: z.string().min(1),
  }),
});

export default defineConfig({
  mdxOptions: {
    // First, so headings, the search index and code highlighting see the real version.
    remarkPlugins: (defaults) => [remarkSdkVersion, ...defaults],
  },
});
