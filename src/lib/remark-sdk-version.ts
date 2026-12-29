import { DEFAULT_DOC_TRACK, DOC_VERSIONS } from '../config/docs-versions';

/**
 * Placeholder for the SDK release of the default documentation track. MDX pages write it
 * instead of the version number, so a new release only changes `docs-versions.ts`.
 * It does not work in frontmatter or in `{...}` expressions.
 */
export const SDK_VERSION_PLACEHOLDER = '%SDK_VERSION%';

interface MdxNode {
  value?: unknown;
  url?: unknown;
  attributes?: { value?: unknown }[];
  children?: MdxNode[];
}

export function replaceSdkVersion(text: string): string {
  return text.replaceAll(SDK_VERSION_PLACEHOLDER, DOC_VERSIONS[DEFAULT_DOC_TRACK].sdkVersion);
}

function visit(node: MdxNode): void {
  if (typeof node.value === 'string') node.value = replaceSdkVersion(node.value);
  if (typeof node.url === 'string') node.url = replaceSdkVersion(node.url);
  for (const attribute of node.attributes ?? []) {
    if (typeof attribute.value === 'string') attribute.value = replaceSdkVersion(attribute.value);
  }
  node.children?.forEach(visit);
}

/** Remark plugin that resolves the placeholder in text, code, links and JSX attributes. */
export function remarkSdkVersion() {
  return (tree: unknown): void => visit(tree as MdxNode);
}
