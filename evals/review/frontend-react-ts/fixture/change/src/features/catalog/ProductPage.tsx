import { useState } from 'react';
import { t } from '../../shared/i18n';
import { Button } from '../../ui/Button';
import { ErrorState } from '../../ui/ErrorState';
import { ReviewsPanel } from '../reviews';
import { useProduct } from './api/useProduct';
import { formatDate } from './format';
import { formatPrice } from './internal/priceUtils';

interface ProductPageProps {
  productId: string;
}

export function ProductPage({ productId }: ProductPageProps) {
  const state = useProduct(productId);
  const [specQuery, setSpecQuery] = useState('');

  if (state.status === 'loading') {
    return <p role="status">{t('common:loading')}</p>;
  }
  if (state.status === 'error') {
    return <ErrorState />;
  }

  const { product } = state;
  const specs = product.specs.filter((spec) => spec.toLowerCase().includes(specQuery.toLowerCase()));

  return (
    <article>
      <h1>{product.name}</h1>
      <p>{formatPrice(product.priceCents)}</p>
      <p>
        <time dateTime={product.updatedAt}>{formatDate(product.updatedAt)}</time>
      </p>
      <Button>{t('catalog:addToCart')}</Button>
      <section aria-labelledby="specs-heading">
        <h2 id="specs-heading">{t('catalog:specs.title')}</h2>
        <input
          type="search"
          aria-label={t('catalog:specs.search')}
          value={specQuery}
          onChange={(event) => setSpecQuery(event.target.value)}
        />
        <ul>
          {specs.map((spec) => (
            <li key={spec}>{spec}</li>
          ))}
        </ul>
      </section>
      <ReviewsPanel productId={product.id} showPrice />
    </article>
  );
}
