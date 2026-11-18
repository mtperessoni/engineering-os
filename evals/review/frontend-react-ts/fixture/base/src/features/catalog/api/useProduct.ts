import { useEffect, useState } from 'react';
import { http } from '../../../shared/http';

export interface Product {
  id: string;
  name: string;
  priceCents: number;
  updatedAt: string;
  specs: string[];
}

export type ProductState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'success'; product: Product };

/**
 * Loads one product by id and cancels the request when the id changes or the
 * component unmounts.
 */
export function useProduct(productId: string): ProductState {
  const [state, setState] = useState<ProductState>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    http<Product>(`/products/${productId}`, { signal: controller.signal })
      .then((product) => setState({ status: 'success', product }))
      .catch((error: unknown) => {
        if ((error as Error).name !== 'AbortError') setState({ status: 'error' });
      });
    return () => controller.abort();
  }, [productId]);

  return state;
}
