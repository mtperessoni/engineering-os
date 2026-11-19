import { DEFAULT_MAX_LENGTH } from './config.js';

export function normalize(text) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function slugify(title, { maxLength = DEFAULT_MAX_LENGTH } = {}) {
  const slug = normalize(title).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return slug.slice(0, maxLength).replace(/-+$/, '');
}
