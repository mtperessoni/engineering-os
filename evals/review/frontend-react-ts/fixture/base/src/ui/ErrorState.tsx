import { t } from '../shared/i18n';
import { Button } from './Button';

interface ErrorStateProps {
  title?: string;
  hint?: string;
  onRetry?: () => void;
}

export function ErrorState({ title = t('common:error.title'), hint = t('common:error.hint'), onRetry }: ErrorStateProps) {
  return (
    <div className="error-state" role="alert">
      <p className="error-state__title">{title}</p>
      <p className="error-state__hint">{hint}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          {t('common:retry')}
        </Button>
      )}
    </div>
  );
}
