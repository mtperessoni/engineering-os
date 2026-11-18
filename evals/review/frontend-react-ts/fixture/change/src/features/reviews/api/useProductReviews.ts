import { useEffect, useState } from 'react';
import { http } from '../../../shared/http';
import type { ApiReview } from '../types';

export type ReviewsState =
  | { status: 'loading'; reviews: ApiReview[] }
  | { status: 'success'; reviews: ApiReview[] }
  | { status: 'error'; reviews: ApiReview[] };

/**
 * Loads the customer reviews of a product.
 * Returns the raw API records with the request status; the list is empty
 * while loading and when the request fails.
 */
export function useProductReviews(productId: string): ReviewsState {
  const [state, setState] = useState<ReviewsState>({ status: 'loading', reviews: [] });

  useEffect(() => {
    setState({ status: 'loading', reviews: [] });
    http<ApiReview[]>(`/products/${productId}/reviews`)
      .then((reviews) => {
        console.log('reviews response', reviews);
        setState({ status: 'success', reviews });
      })
      .catch(() => setState({ status: 'error', reviews: [] }));
  }, [productId]);

  return state;
}
