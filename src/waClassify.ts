import { parseSheet } from './whatsapp.ts';

export type Kind = 'ficha' | 'pedido' | 'revisar';
export type Parsed = { name: string; address: string; model: string; description: string; total: number };

/** Telefone só com dígitos, sem o DDI 55 (mesma regra de importSheet). */
export const waPhone = (s: string) => s.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');

/**
 * Classifica o texto de uma mensagem de ficha.
 * - ficha: enviada pelo cliente, com nome e endereço e sem modelo/total.
 * - pedido: enviada pela equipe, com modelo e total válidos.
 * - revisar: qualquer outro caso; nunca vira pedido automático.
 */
export function classify(body: string, outgoing: boolean): { kind: Kind; parsed: Parsed } {
  const { name, address, model, description, total } = parseSheet(body);
  const parsed = { name, address, model, description, total };
  if (outgoing) return { kind: model && total > 0 ? 'pedido' : 'revisar', parsed };
  return { kind: name && address && !model && !total ? 'ficha' : 'revisar', parsed };
}
