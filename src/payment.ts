export const paymentLabels = {
  sinal: 'Sinal de 50%',
  integral: 'Pagamento integral (100%)',
};

export type PaymentMode = keyof typeof paymentLabels;

export function initialPayment(total: number, mode: PaymentMode) {
  return mode === 'integral' ? total : Math.round(Math.round(total * 100) / 2) / 100;
}
