import { Rating } from './Rating';

interface RatingSummaryProps {
  average: number;
  count: number;
}

export function RatingSummary({ average, count }: RatingSummaryProps) {
  return (
    <div className="rating-summary">
      <Rating value={average} />
      <span className="rating-summary__average">{average.toFixed(1)}</span>
      <span className="rating-summary__count">({count})</span>
    </div>
  );
}
