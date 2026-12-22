import type { Root } from 'hast';
import { visit } from 'unist-util-visit';

/** Links written in content open in a new tab, except in-page jumps and email links. */
export function rehypeNewTab() {
  return (tree: Root) => {
    visit(tree, 'element', (node) => {
      const { href } = node.properties;
      if (node.tagName !== 'a' || typeof href !== 'string' || /^(#|mailto:)/.test(href)) return;
      Object.assign(node.properties, { target: '_blank', rel: ['noopener'] });
    });
  };
}
