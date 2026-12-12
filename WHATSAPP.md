# Central WhatsApp em desenvolvimento

Use um perfil de navegador isolado e dados fictícios. A Central escreve no mesmo localStorage do Caixa. Não há sincronização com o banco, login ou leitura automática de comprovantes nesta versão.

Em Caixa, abra Central WhatsApp. Cole a ficha abaixo, informe um telefone fictício com DDD e a data de entrega. Revise o resumo antes de importar.

    Nome completo: Cliente Teste
    Endereço: Rua Exemplo 1
    Modelo: LEVEZA + SARUEL
    Vestido: rosa
    PP - 3
    Total: 1.020,00 (PAGO PIX)

O saldo inicial é R$ 1.020. Simule um crédito de R$ 510 com referência TESTE1. Confira a liberação em Produção. Simule o restante com TESTE2. Entregar não quita saldo. A proteção contra ficha repetida compara telefone, descrição e total no dia da importação. Para pedidos legítimos idênticos será necessário implementar identificação por mensagem. O formulário isolado importa somente nome, endereço e telefone.

## Recepção em homologação

Em projeto Supabase descartável, aplique a migração da pasta supabase/migrations. Configure somente no servidor de homologação WA_VERIFY_TOKEN, WA_PHONE_ID, META_APP_SECRET, SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY. Nunca use prefixo VITE_ nessas variáveis. Sem configuração, /api/whatsapp retorna 503. Teste a validação GET e os eventos messages e smb_message_echoes com número de teste elegível. Valide celular e Web separadamente. Nenhuma resposta é enviada às conversas.

A tabela restrita recebe textos de fichas e IDs de imagens e PDFs, inclusive de anexos que podem não ser comprovantes. Antes de conectar dados reais, implementar autenticação, minimização e expiração dos dados, revisão de anexos, processamento da fila, conciliação transacional e migração com backup por navegador. Não há acesso ao Nubank. O teste de assinatura usa eventos simulados.

Execute npm test, npm run lint e npm run build.
