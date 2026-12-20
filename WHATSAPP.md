# Central WhatsApp em desenvolvimento

## Acesso por um navegador

Use dados fictícios em homologação. A versão privada exige a API da Vercel. O Vite isolado não serve /api/device. Não há login nem caminho alternativo para o painel local.

1. Se já aplicou as duas primeiras migrações, execute somente 202612120003_device.sql uma vez no SQL Editor. A versão nova desativa as funções de login antigas sem excluir registros.
2. Configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY apenas no servidor da Vercel e em ambiente confiável. Nunca use VITE_ para segredos. Use projeto separado para testes. Não exponha credenciais de produção a previews. Para o webhook, veja a seção abaixo.
3. Abra o endereço HTTPS estável no seu navegador normal. Copie o código de 64 caracteres do seu próprio navegador. Substitua CODIGO abaixo e execute no SQL Editor do projeto correto.

    insert into public.mover_device(fingerprint) values ('CODIGO');

4. Clique em Verificar novamente. Os próximos acessos nesse perfil e endereço abrem diretamente. Confira se outro perfil fica bloqueado. A chave privada fica no IndexedDB e não é exportável pela API. Quem usar seu perfil desbloqueado também acessa os dados. Não compartilhe o perfil.
5. Para revogar, execute no SQL Editor a instrução abaixo. O bloqueio afeta as próximas operações remotas. Não apaga informações já exibidas, backups ou dados locais.

    delete from public.mover_device where singleton;

Ao trocar de endereço, navegador ou perfil ou limpar os dados do site, revogue a chave antiga e autorize o novo código. Evite abas anônimas. Mantenha o relógio sincronizado.

Em Caixa, abra Central WhatsApp. Cole a ficha abaixo, informe um telefone fictício com DDD e a data de entrega. Revise o resumo antes de importar.

    Nome completo: Cliente Teste
    Endereço: Rua Exemplo 1
    Modelo: LEVEZA + SARUEL
    Vestido: rosa
    PP - 3
    Total: 1.020,00 (PAGO PIX)

O saldo inicial é R$ 1.020. Simule um crédito de R$ 510 com referência TESTE1. Confira a liberação em Produção. Simule o restante com TESTE2. Entregar não quita saldo. A proteção contra ficha repetida compara telefone, descrição e total no dia da importação. Para pedidos legítimos idênticos será necessário implementar identificação por mensagem. O formulário isolado importa somente nome, endereço e telefone.

## Recepção em homologação

Em projeto Supabase descartável, aplique as migrações de supabase/migrations em ordem numérica, uma vez cada. Configure somente no servidor de homologação WA_VERIFY_TOKEN, WA_PHONE_ID, META_APP_SECRET, SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY. Nunca use prefixo VITE_ nessas variáveis. Sem configuração, /api/whatsapp retorna 503. Teste a validação GET e os eventos messages e smb_message_echoes com número de teste elegível. Valide celular e Web separadamente. Nenhuma resposta é enviada, salvo com WA_AUTO_ORDERS=1 (seção abaixo).

A tabela restrita recebe textos de fichas e IDs de imagens e PDFs, inclusive de anexos que podem não ser comprovantes. Antes de conectar dados reais, implementar minimização e expiração dos dados, revisão de anexos, conciliação transacional por pagamento e testar a migração com backup por navegador. Não há acesso ao Nubank. O teste de assinatura usa eventos simulados.

Execute npm test, npm run lint e npm run build.

## Migração

Antes da primeira gravação, na origem e no perfil dos dados antigos, use Exportar dados antigos deste navegador. Outra URL não vê o armazenamento da produção. Proteja o JSON. Confira as quantidades antes de importar em uma base vazia. Preserve os originais. A importação não combina backups. O botão Baixar backup exporta o painel atual. A gravação mantém versões integrais para homologação. Defina retenção antes de usar dados reais.

## Teste isolado do banco

Execute a partir da raiz. O teste usa PostgreSQL embarcado, com identidades simuladas, sem acessar um projeto remoto.

    npm install --prefix /tmp/mover-db-test @electric-sql/pglite@0.6.3
    cp scripts/check-db.mjs /tmp/mover-db-test/
    node /tmp/mover-db-test/check-db.mjs

## Pedido automático e confirmação

Desenho em `docs/superpowers/specs/2026-12-20-whatsapp-pedido-automatico-design.md`.

1. Aplique `supabase/migrations/202612200001_wa_auto_orders.sql` uma vez (depois das três anteriores).
2. Na Vercel (Production, só servidor) crie `WA_ACCESS_TOKEN` (token permanente do usuário do sistema da Meta, com permissão `whatsapp_business_messaging`). Teste primeiro em Preview com número de teste.
3. Ligue `WA_AUTO_ORDERS=1`. Para desligar, remova a variável: o webhook volta a só gravar.
4. Fluxo: o cliente envia a ficha; você responde pelo WhatsApp Business com "Modelo:" e "Total:". Com as duas mensagens (em qualquer ordem, até 7 dias) o pedido nasce em Corte, sem pagamento registrado, e o cliente recebe a confirmação com o sinal de 50%.
5. Sem par, ficha repetida, nome diferente, cadastro conflitante ou texto ilegível: nada é criado; as mensagens ficam na Central para importação manual.
6. Um pedido automático cria uma nova revisão. Se a Central estiver aberta com alterações não salvas, o próximo salvamento mostra o aviso de outra gravação: recarregue.
7. A confirmação é reenviada no próximo evento do webhook se o envio falhar.

Os testes do banco rodam com `npm test` (PGlite).

A função do webhook é escrita em `server/whatsapp.ts` e empacotada em `api/whatsapp.js` (a Vercel não resolve imports de `src/` a partir de `api/`). Depois de editar, rode `npm run bundle:api`; o teste falha se o arquivo estiver desatualizado.
