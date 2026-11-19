import { excerpt } from './excerpt.js';
import { slugify } from './slug.js';

export function card(post) {
  return { href: `/posts/${slugify(post.title)}`, summary: excerpt(post.body ?? '', 140) };
}
