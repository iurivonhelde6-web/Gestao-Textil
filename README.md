# MOVER | Gestão Têxtil

O MOVER é um sistema de gestão para acompanhar as principais rotinas de uma empresa têxtil. Ele reúne cadastro de clientes, pedidos, produção, entregas e movimentações financeiras em uma única interface. O painel apresenta indicadores para facilitar o acompanhamento do caixa e do andamento dos pedidos.

## Por que o projeto foi criado

O projeto nasceu da necessidade de organizar em um só lugar informações que fazem parte do dia a dia da empresa: dados dos clientes, pedidos, etapas de produção, entregas, despesas e valores recebidos. Sem uma visão integrada, fica mais difícil saber o que está em produção, o que precisa ser enviado e quanto entrou ou saiu do caixa.

Com o MOVER, consigo acompanhar o fluxo de caixa e a produção da empresa com mais clareza. O sistema centraliza esses registros e ajuda a manter o controle desde a criação do pedido até a conclusão da entrega, incluindo os custos de frete.

## O que o sistema faz

### Painel

O painel inicial resume os dados registrados no sistema. Mostra o valor total dos pedidos, os valores recebidos, as despesas e o saldo calculado entre recebimentos e despesas. Também apresenta a movimentação da semana com base nas datas dos pedidos e das despesas, além da quantidade de clientes, pedidos e despesas cadastrados.

### Clientes

Permite cadastrar, consultar e editar clientes. Cada cadastro contém nome, contato e endereço de entrega. Um cliente que tenha pedidos associados não pode ser excluído pela interface, preservando a referência usada por esses pedidos.

### Caixa

O caixa organiza as movimentações em duas áreas:

* **Entradas:** os pedidos registrados aparecem como entradas. É possível escolher recebimento de 50 por cento como sinal ou pagamento integral. O cadastro guarda o valor total e o valor já recebido. Ao editar um pedido, esses valores podem ser ajustados.
* **Saídas:** permite registrar despesas com data, descrição, valor e categoria. As categorias disponíveis são tecidos, materiais de costura, frete e logística, e despesas diversas.

O histórico permite abrir os detalhes de cada lançamento. Os valores do painel são calculados a partir dos pedidos, dos valores recebidos e das despesas cadastradas.

### Produção

Os pedidos percorrem as etapas de corte e costura. Na tela de produção, cada etapa aparece em uma coluna própria, e uma ação move o pedido para a próxima fase. Ao concluir a costura, o pedido fica pronto para ser encaminhado à logística.

### Logística e entregas

A logística reúne pedidos prontos para envio e o histórico de pedidos entregues. Para cada pedido, permite informar o destino, a modalidade de entrega e o custo do frete. As modalidades disponíveis incluem entrega por moto e serviços de transporte. Um frete com valor maior que zero é registrado como despesa e associado ao pedido; ao atualizar os dados, o lançamento relacionado é atualizado.

Ao finalizar uma entrega, o pedido passa para o estado entregue e o valor que ainda falta receber é considerado quitado no pedido.

### Armazenamento e sincronização

Os dados são salvos no armazenamento local do navegador, usando `localStorage`. Isso permite que os registros permaneçam disponíveis quando o aplicativo é aberto novamente no mesmo navegador. O sistema também acompanha alterações feitas em outra aba do mesmo navegador. A opção de redefinição limpa os registros locais.

O projeto não configura um servidor ou banco de dados remoto. Como os dados ficam no navegador, eles não são compartilhados automaticamente entre dispositivos ou navegadores diferentes.

## Tecnologias utilizadas

### Linguagens

* **TypeScript:** adiciona tipos ao JavaScript e descreve estruturas como clientes, pedidos, despesas e estados da produção. Ajuda a identificar inconsistências durante o desenvolvimento.
* **HTML:** fornece a estrutura base da página, iniciada em `index.html`.
* **CSS:** define a apresentação visual e os ajustes de interface, com estilos globais em `src/index.css` e classes utilitárias do Tailwind CSS.

### Bibliotecas e ferramentas

* **React 19:** biblioteca usada para construir a interface em componentes e atualizar as telas conforme os dados mudam.
* **Vite:** ferramenta de desenvolvimento e compilação. Inicia o servidor local, oferece atualização durante o desenvolvimento e gera a versão de produção.
* **TypeScript:** também é integrado ao processo de verificação do projeto pelo comando `npm run lint`.
* **Tailwind CSS 4:** fornece classes utilitárias para compor o estilo diretamente nos componentes. O plugin do Tailwind integra essa ferramenta ao Vite.
* **Recharts:** cria o gráfico de movimentação semanal do painel.
* **date-fns:** formata datas e calcula o intervalo da semana exibido no painel.
* **Lucide React:** fornece os ícones usados nos menus, botões e indicadores.
* **Motion:** biblioteca disponível para animações da interface.
* **clsx e tailwind-merge:** ajudam a combinar classes condicionais e a resolver conflitos entre classes do Tailwind.
* **@google/genai:** pacote do SDK do Google GenAI incluído nas dependências. A funcionalidade atual do sistema não faz chamadas a esse serviço.
* **dotenv:** auxilia o carregamento de variáveis de ambiente na configuração de desenvolvimento.
* **tsx:** permite executar os testes escritos em TypeScript.

## Requisitos

* Node.js e npm instalados.
* Um navegador moderno.

## Como executar localmente

1. Baixe ou clone o repositório e acesse a pasta do projeto.
2. Instale as dependências:

   ```bash
   npm install
   ```

3. Inicie o ambiente de desenvolvimento:

   ```bash
   npm run dev
   ```

4. Abra no navegador o endereço exibido pelo Vite. Por padrão, o projeto usa a porta 3000.

Não é necessário configurar uma chave de API para utilizar as funções atuais de cadastro, caixa, produção ou logística.

## Comandos disponíveis

* `npm run dev`: inicia o servidor de desenvolvimento na porta 3000.
* `npm run build`: compila a aplicação para produção e grava os arquivos gerados na pasta `dist`.
* `npm run preview`: abre uma prévia local da versão compilada.
* `npm run lint`: verifica os tipos do projeto com o TypeScript.
* `npm test`: executa os testes automatizados existentes.
* `npm run clean`: remove a pasta `dist`.

## Organização do projeto

```text
src/
  components/     Telas de painel, clientes, caixa, produção e logística
  context/        Estado compartilhado e persistência local dos dados
  App.tsx         Navegação entre as seções do sistema
  payment.ts      Regras de cálculo do sinal e pagamento integral
  types.ts        Tipos de clientes, pedidos, despesas e estados
  index.css       Estilos globais da aplicação
tests/            Testes de armazenamento e pagamento
```

## Fluxo de uso recomendado

1. Cadastre os clientes e seus dados de contato e entrega.
2. Registre um pedido na área de entradas do caixa, escolhendo o cliente, os itens, a data e a forma de recebimento.
3. Acompanhe o pedido nas etapas de corte e costura na área de produção.
4. Quando o pedido estiver pronto, informe destino e frete na logística e conclua a entrega.
5. Registre outras despesas na área de saídas do caixa e acompanhe os indicadores no painel.

## Observações sobre os valores

O saldo exibido corresponde ao total recebido nos pedidos menos as despesas registradas. O total dos pedidos representa o valor contratado, não necessariamente o valor já recebido. O painel semanal usa a data do pedido para agrupar entradas e a data da despesa para agrupar saídas. Ao marcar um pedido como entregue, o sistema registra o valor total do pedido como recebido.
