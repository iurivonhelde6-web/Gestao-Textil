# Central WhatsApp em desenvolvimento

Use um perfil de navegador isolado e dados fictícios. Sem configuração de nuvem, a Central escreve no mesmo localStorage do Caixa. O modo compartilhado requer login. Nenhum modo confirma pagamentos por imagem.

Em Caixa, abra Central WhatsApp. Cole a ficha abaixo, informe um telefone fictício com DDD e a data de entrega. Revise o resumo antes de importar.

    Nome completo: Cliente Teste
    Endereço: Rua Exemplo 1
    Modelo: LEVEZA + SARUEL
    Vestido: rosa
    PP - 3
    Total: 1.020,00 (PAGO PIX)

O saldo inicial é R$ 1.020. Simule um crédito de R$ 510 com referência TESTE1. Confira a liberação em Produção. Simule o restante com TESTE2. Entregar não quita saldo. A proteção contra ficha repetida compara telefone, descrição e total no dia da importação. Para pedidos legítimos idênticos será necessário implementar identificação por mensagem. O formulário isolado importa somente nome, endereço e telefone.

## Recepção em homologação

Em projeto Supabase descartável, aplique as migrações de supabase/migrations em ordem numérica, uma vez cada. Configure somente no servidor de homologação WA_VERIFY_TOKEN, WA_PHONE_ID, META_APP_SECRET, SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY. Nunca use prefixo VITE_ nessas variáveis. Sem configuração, /api/whatsapp retorna 503. Teste a validação GET e os eventos messages e smb_message_echoes com número de teste elegível. Valide celular e Web separadamente. Nenhuma resposta é enviada às conversas.

A tabela restrita recebe textos de fichas e IDs de imagens e PDFs, inclusive de anexos que podem não ser comprovantes. Antes de conectar dados reais, implementar minimização e expiração dos dados, revisão de anexos, conciliação transacional por pagamento e testar a migração com backup por navegador. Não há acesso ao Nubank. O teste de assinatura usa eventos simulados.

Execute npm test, npm run lint e npm run build.

## Base compartilhada de homologação

Use um projeto por empresa. Desative inscrições públicas e crie os operadores no Supabase Auth por convite. Para cada operador, execute no editor SQL com o UUID correto.

    insert into public.mover_operators(user_id) values ('UUID_DO_OPERADOR');

Todos os autorizados têm o mesmo nível de edição. Para revogar acesso às operações remotas, remova a linha correspondente em mover_operators. O navegador mantém a sessão em memória até sair ou recarregar. Quando o token expirar, exporte pendências e entre novamente. A saída não apaga os dados locais anteriores.

Configure estas variáveis no build de homologação e recompile.

    VITE_MOVER_CLOUD=true
    VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
    VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...

Use o mesmo projeto do webhook. A presença de qualquer uma das duas variáveis do Supabase também ativa a tela de acesso. Não use chaves secretas no frontend.

## Ensaio de migração

1. Antes de ativar a nuvem, exporte pelo botão Baixar backup na versão local, na mesma origem e perfil onde os dados foram criados. Uma URL de preview não enxerga os registros de produção. Proteja o JSON porque contém dados pessoais e financeiros em texto aberto.
2. Compare os arquivos de todos os dispositivos e escolha uma base consolidada. A importação não mescla arquivos. Não apague as cópias originais.
3. Entre no ambiente de teste ainda vazio. Antes de editar registros ou arquivar mensagens, escolha Importar backup, confira as contagens e confirme. Aguarde a versão 1. A importação inicial fica bloqueada após a primeira gravação.
4. Entre em outro navegador e confira clientes, pedidos, caixa e Pix. Use Atualizar dados e mensagens para buscar alterações e até 50 fichas de texto. Em Caixa, abra Central WhatsApp para importar ou arquivar. Os anexos não são exibidos. A operação de revisão e a versão do caixa são salvas juntas.
5. Cada gravação cria uma cópia JSONB integral. Esta estratégia é para homologação com poucos registros. Antes de escalar, definir retenção, separar tabelas por entidade e restringir gravações financeiras por função. Se houver conflito, baixe um backup das alterações pendentes, recarregue e reconcilie manualmente com a versão atual. Nunca confirme um Pix duas vezes.

## Teste isolado do banco

Execute a partir da raiz. O teste usa PostgreSQL embarcado, com identidades simuladas, sem acessar um projeto remoto.

    npm install --prefix /tmp/mover-db-test @electric-sql/pglite@0.6.3
    cp scripts/check-db.mjs /tmp/mover-db-test/
    node /tmp/mover-db-test/check-db.mjs
