export interface ApiReview {
  id: string;
  author_name: string;
  stars: number;
  body: string;
  created_at: string;
  price_paid_cents: number | null;
}

export interface Review {
  id: string;
  author: string;
  rating: number;
  text: string;
  createdAt: string;
  pricePaidCents: number | null;
}

export type ReviewSort = 'newest' | 'highest';
