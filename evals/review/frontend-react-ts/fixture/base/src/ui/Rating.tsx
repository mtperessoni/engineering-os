interface RatingProps {
  value: number;
  max?: number;
}

export function Rating({ value, max = 5 }: RatingProps) {
  const rounded = Math.round(value);
  const stars = Array.from({ length: max }, (_, i) => i + 1);
  return (
    <span className="rating" role="img" aria-label={`${value.toFixed(1)} / ${max}`}>
      {stars.map((n) => (
        <span key={n} aria-hidden="true" className={n <= rounded ? 'rating__star rating__star--on' : 'rating__star'}>
          {'★'}
        </span>
      ))}
    </span>
  );
}
