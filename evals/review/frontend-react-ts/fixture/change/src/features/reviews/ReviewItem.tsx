import { memo, type CSSProperties } from 'react';
import { StarRating } from './StarRating';
import type { Review } from './types';

interface ReviewItemProps {
  review: Review;
  dateLabel: string;
  priceLabel: string | null;
  showAuthor: boolean;
  showDate: boolean;
  style: CSSProperties;
}

export const ReviewItem = memo(function ReviewItem({
  review,
  dateLabel,
  priceLabel,
  showAuthor,
  showDate,
  style,
}: ReviewItemProps) {
  return (
    <li className="review" style={style}>
      <StarRating value={getRating(review)} />
      {showAuthor && <strong className="review__author">{getAuthor(review)}</strong>}
      {showDate && <time dateTime={getCreatedAt(review)}>{dateLabel}</time>}
      {priceLabel && <span className="review__price">{priceLabel}</span>}
      <p className="review__text" dangerouslySetInnerHTML={{ __html: review.text.replace(/\n/g, '<br />') }} />
    </li>
  );
});

/**
 * Gets the rating.
 * @param r the review
 * @returns the rating
 */
function getRating(r: Review): number {
  return r.rating;
}

/**
 * Gets the author.
 * @param r the review
 * @returns the author
 */
function getAuthor(r: Review): string {
  return r.author;
}

/**
 * Gets the creation date.
 * @param r the review
 * @returns the creation date
 */
function getCreatedAt(r: Review): string {
  return r.createdAt;
}
