# Pedido automático a partir do WhatsApp — design curto

## Objetivo
Quando o cliente envia a ficha ("Nome completo: …") e a equipe responde pelo WhatsApp Business com "Modelo:" e "Total:", o pedido é gravado sozinho no banco e o cliente recebe uma confirmação. Hoje a mensagem só entra em `whatsapp_inbox` e alguém clica em "Importar ficha" na Central.

## Não objetivos
- Não registra pagamento. O Pix continua conferido pelo operador (50% libera a produção).
- Não interpreta texto livre fora do formato de ficha.
- Não cria pedido quando houver dúvida: nesses casos a Central manual continua valendo.

## Abordagens consideradas
- **A. Pareamento no banco (escolhida):** o webhook classifica e grava; um RPC com o mesmo lock da gravação do navegador (`pg_advisory_xact_lock(8347227)`) pareia e acrescenta ao último snapshot de `mover_versions`, numa só transação.
- B. Pareamento em TypeScript gravando via `mover_save`: leitura-modificação-gravação fora do lock; descartada.
- C. Fila e worker: pesado demais para um operador.

## Desenho
1. `api/whatsapp.ts` valida a assinatura e classifica cada mensagem (`src/waClassify.ts`, usando `parseSheet`): `ficha` (cliente, só cadastro), `pedido` (equipe, com modelo e total válidos) ou `revisar` (qualquer outra mensagem de ficha). Grava `phone`, `kind` e `parsed` em `whatsapp_inbox`.
2. Se `WA_AUTO_ORDERS=1`, chama `mover_wa_match(phone)` para cada número novo.
3. O RPC considera só mensagens não processadas dos últimos 7 dias do número:
   - 1 ficha + 1 pedido, nomes coerentes, nenhum `revisar` → cria cliente (ou reaproveita pelo telefone) e pedido `corte`, `paidAmount 0`, `sheetKey` igual ao da importação manual; nova versão em `mover_versions`; marca as duas mensagens como processadas; grava a confirmação em `whatsapp_outbox`. Tudo na mesma transação.
   - só ficha ou só pedido → `waiting`, nada acontece. Chegando a outra, o pareamento roda de novo.
   - mais de uma ficha ou pedido, nomes diferentes, cadastro conflitante, ficha repetida do dia, `revisar` → `ambiguous`/`conflict`: nada é criado; as mensagens seguem na Central.
   - sem base ainda (nenhuma versão) → `no_base`, para não impedir a migração dos dados antigos.
4. O webhook envia as linhas pendentes de `whatsapp_outbox` pela Cloud API (`WA_ACCESS_TOKEN`) e marca `sent_at`. Falha de envio não desfaz o pedido; a linha fica pendente e é reenviada no próximo evento.
5. Confirmação: modelo, total e sinal de 50%. Não afirma recebimento de pagamento.

## Decisões minhas (a conferir)
- Janela de pareamento de 7 dias; mensagens mais antigas só pela Central.
- `WA_AUTO_ORDERS` desliga a criação automática sem reimplantar o código.
- Telefones: remove DDI 55; não normaliza o nono dígito.
- Um pedido automático invalida a revisão aberta no navegador (409 "outra gravação"); o operador recarrega.
- Nome da ficha e do pedido da equipe são comparados sem maiúsculas; o nome e o endereço gravados são os da ficha do cliente.

## Variáveis (Vercel, só servidor)
`WA_VERIFY_TOKEN`, `WA_PHONE_ID`, `META_APP_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (já existem) e novas: `WA_ACCESS_TOKEN`, `WA_AUTO_ORDERS`.
