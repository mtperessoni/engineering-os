import { getToken } from './session';

const API_BASE = import.meta.env.VITE_API_BASE ?? '/api';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface HttpOptions extends Omit<RequestInit, 'headers'> {
  headers?: Record<string, string>;
}

function resolveUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `${API_BASE}${url}`;
}

export async function http<T>(url: string, options: HttpOptions = {}): Promise<T> {
  const response = await fetch(resolveUrl(url), {
    ...options,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${getToken()}`,
      ...options.headers,
    },
  });
  if (!response.ok) {
    throw new HttpError(response.status, response.statusText);
  }
  return (await response.json()) as T;
}
