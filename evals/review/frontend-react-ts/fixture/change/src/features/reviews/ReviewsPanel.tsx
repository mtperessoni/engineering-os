import { useState } from 'react';
import { t } from '../../shared/i18n';
import { EmptyState } from '../../ui/EmptyState';
import { RatingSummary } from '../../ui/RatingSummary';
import { formatPrice } from '../catalog/internal/priceUtils';
import { useProductReviews } from './api/useProductReviews';
import { formatDate } from './format';
import { ReviewItem } from './ReviewItem';
import type { Review, ReviewSort } from './types';

interface ReviewsPanelProps {
  productId: string;
  showAuthor?: boolean;
  showDate?: boolean;
  showPrice?: boolean;
  showSummary?: boolean;
  allowSort?: boolean;
  compact?: boolean;
}

export function ReviewsPanel({
  productId,
  showAuthor = true,
  showDate = true,
  showPrice = false,
  showSummary = true,
  allowSort = true,
  compact = false,
}: ReviewsPanelProps) {
  const state = useProductReviews(productId);
  const [sort, setSort] = useState<ReviewSort>('newest');

  if (state.status === 'loading') {
    return <p role="status">{t('common:loading')}</p>;
  }

  // Now we map the reviews
  const reviews: Review[] = state.reviews.map((r) => ({
    id: r.id,
    author: r.author_name,
    rating: r.stars,
    text: r.body,
    createdAt: r.created_at,
    pricePaidCents: r.price_paid_cents,
  }));

  // Sort the reviews
  const sorted = [...reviews].sort((a, b) =>
    sort === 'newest' ? b.createdAt.localeCompare(a.createdAt) : b.rating - a.rating,
  );

  if (sorted.length === 0) {
    return <EmptyState title={t('reviews:empty.title')} hint={t('reviews:empty.hint')} />;
  }

  const average = sorted.reduce((sum, review) => sum + review.rating, 0) / sorted.length;

  return (
    <section aria-labelledby="reviews-heading">
      <h2 id="reviews-heading">{t('reviews:title')}</h2>
      {showSummary && <RatingSummary average={average} count={sorted.length} />}
      {allowSort && (
        <div className="reviews-sort" onClick={() => setSort(sort === 'newest' ? 'highest' : 'newest')}>
          {t('reviews:sort.label')}: {t(`reviews:sort.${sort}`)}
        </div>
      )}
      <ul>
        {sorted.map((review) => (
          <ReviewItem
            key={review.id}
            review={review}
            dateLabel={formatDate(review.createdAt)}
            priceLabel={showPrice && review.pricePaidCents !== null ? formatPrice(review.pricePaidCents) : null}
            showAuthor={showAuthor}
            showDate={showDate}
            style={{ marginBottom: compact ? 4 : 12 }}
          />
        ))}
      </ul>
    </section>
  );
}
