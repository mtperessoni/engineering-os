import { t } from '../../shared/i18n';

interface StarRatingProps {
  value: number;
}

const STARS = [1, 2, 3, 4, 5];

export function StarRating({ value }: StarRatingProps) {
  const rounded = Math.round(value);
  return (
    <span className="star-rating" role="img" aria-label={t('reviews:rating', { value })}>
      {STARS.map((n) => (
        <span key={n} aria-hidden="true" className={n <= rounded ? 'star star--on' : 'star'}>
          {'★'}
        </span>
      ))}
    </span>
  );
}
