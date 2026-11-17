// Customer invoice page: the payment history list and the Pay button.
export function renderPaymentHistory(payments, { locale = 'pt-BR', currency = 'BRL' } = {}) {
  if (payments.length === 0) return '<p class="empty">Nenhum pagamento</p>';
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency });
  const items = payments.map((p) => `<li>${money.format(p.amountCents / 100)} · ${p.method} · ${p.paidAt}</li>`);
  return `<ul class="payments">${items.join('')}</ul>`;
}

export function bindPayButton(button, { invoiceId, amountCents, method = 'card', fetchImpl = fetch, onPaid, onError }) {
  button.addEventListener('click', async () => {
    const res = await fetchImpl(`/invoices/${invoiceId}/pay`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ method, amountCents }),
    });
    if (res.ok) onPaid?.(await res.json());
    else onError?.(await res.json());
  });
}
