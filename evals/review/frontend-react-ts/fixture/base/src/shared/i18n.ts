type Bundle = Record<string, unknown>;

const modules = import.meta.glob<Bundle>('../locales/en/*.json', { eager: true, import: 'default' });

const bundles: Record<string, Bundle> = {};
for (const [path, bundle] of Object.entries(modules)) {
  const ns = path.split('/').pop()!.replace('.json', '');
  bundles[ns] = bundle;
}

export function t(key: string, params: Record<string, string | number> = {}): string {
  const [ns, path] = key.split(':');
  let value: unknown = bundles[ns];
  for (const part of (path ?? '').split('.')) {
    value = (value as Bundle | undefined)?.[part];
  }
  if (typeof value !== 'string') {
    return key;
  }
  return value.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''));
}
