# Juventude Maranata · Tesouraria

Paleta aprovada: azul-escuro `#132033` e laranja `#FF6E32`. A interface usa textos operacionais, sem slogans. Administrador previsto: `jonatasrle@gmail.com` (configure em `ADMIN_EMAIL` na Vercel).

Site preparado para **Vercel + Google Sheets API**. Jônatas é o único tesoureiro/administrador. Todas as outras contas autorizadas têm somente visualização dos relatórios agregados, eventos, orçamento e apresentação. Não existe cadastro público.

## O que está incluído

- Dashboard com filtros de período, saldo acumulado, entradas, saídas, resultado, histórico mensal e despesas por categoria.
- Lançamentos de entrada, saída e transferência; confirmação/cancelamento por edição do mesmo registro. Cada parcela é um registro.
- Contas com saldos e datas iniciais, categorias, eventos, orçamentos e pedidos de reembolso.
- Apresentação em seis telas, animações, teclado (setas/espaço/Esc), tela cheia e avanço automático de dez segundos.
- Exportação `.xlsx` dos seis conjuntos de registros e do histórico. Modelo vazio para importação.
- Importação `.xlsx`: recuperação dos IDs ausentes ou inclusão/atualização após prévia com diferenças. Linhas ausentes não excluem registros. Prévia expira após cinco minutos ou se a base mudar.
- Login Google, lista de espectadores, revogação, cookies HttpOnly, estado/nonce/PKCE no login e validação de permissão no servidor.
- Auditoria das gravações feitas pelo site. Alterações manuais diretamente no Google Sheets não passam por essa auditoria; use o histórico de versões do próprio Google nesse caso.

**Estado da entrega:** interface implementada e testada em demonstração; regras financeiras, importação, exportação e autorização verificadas com testes automatizados e repositório simulado. A conta Google e a planilha de produção ainda não foram conectadas e o projeto ainda não foi publicado na Vercel. Não há dados financeiros reais no pacote.

## Experimentar sem configurar nada

Abra `entrega/Demonstracao_Juventude.html` em um navegador moderno. Esse arquivo é independente, contém a logo, o visual e os dados fictícios e não se conecta a uma base real. Em celulares, baixe e abra pelo navegador; o visualizador de arquivos de alguns aplicativos bloqueia JavaScript.

As alterações de demonstração ficam apenas na sessão do navegador. O botão “Reiniciar exemplo” apaga só esses dados fictícios. O botão “Testar visualização” permite conferir o perfil dos espectadores. A demonstração não implementa autenticação real; as APIs de produção continuam protegidas.

## Rodar o projeto

Instale Node.js 24 LTS. Na pasta do projeto:

```bash
npm ci
npm run dev
```

Acesse o endereço informado pelo Vite. Para demonstração, acrescente `/?demo=1`. Sem as variáveis de ambiente, a página principal informa que falta conectar a base; não libera acesso anônimo aos dados reais.

Para testar o login local, copie `.env.example` para `.env`, use `APP_URL=http://localhost:5173` e cadastre o retorno local no Google. As chaves ficam no servidor; nunca use prefixos `VITE_` ou `NEXT_PUBLIC_` para elas.

```bash
npm test
npm run build
npm run demo:build
```

## Ativação na Vercel — um projeto novo

O site existente na Vercel é independente deste. Crie um repositório específico, por exemplo `juventude-tesouraria`, e importe como **novo projeto**. Não substitua o repositório/domínio do site atual.

1. Use o repositório privado `Zagalu/tesouraria-juventude-maranata`. O código inclui `package-lock.json`, `api`, `server`, `src` e `vercel.json`. Não envie `node_modules`, `.env`, chaves ou dados reais.
2. Na Vercel, importe o repositório existente `Zagalu/tesouraria-juventude-maranata`, sem criar outra cópia. Preset: **Vite**. Build: `npm run build`. Output: `dist`. Node: **24.x**.
3. A primeira publicação ainda mostrará a tela de conexão pendente. Anote o domínio estável de produção gerado pela Vercel, por exemplo `https://SEU-PROJETO.vercel.app`.
4. Configure o Google seguindo as seções abaixo. Adicione as variáveis na Vercel para o ambiente **Production**.
5. Faça um **Redeploy** após configurar as variáveis. A URI de retorno precisa usar exatamente o mesmo domínio de `APP_URL`.
6. Entre com a conta indicada em `ADMIN_EMAIL`. No primeiro acesso, clique em **Preparar abas da planilha** se a base ainda estiver vazia. Esse botão cria apenas as abas que faltam; não limpa abas existentes.
7. Cadastre as contas e suas datas/saldos iniciais; em seguida, as categorias. Só depois adicione lançamentos. Autorize espectadores em **Pessoas e acessos**.

Repositório privado: https://github.com/Zagalu/tesouraria-juventude-maranata. O e-mail do tesoureiro já está definido no modelo de configuração. A publicação e o vínculo Git com a Vercel aguardam a conexão da conta Vercel; o login real também depende do cliente OAuth e da planilha privada no Google Cloud. Não compartilhe a chave privada ou o segredo de sessão no chat ou no GitHub.

## Google Cloud: projeto, API e planilha privada

1. No [Google Cloud Console](https://console.cloud.google.com/), crie um projeto para a tesouraria.
2. Ative a **Google Sheets API**. O site usa a API diretamente no servidor; não depende de Apps Script.
3. Em **IAM e administrador → Contas de serviço**, crie uma conta dedicada. Não precisa conceder acesso amplo ao projeto nem delegação do domínio.
4. Crie uma chave JSON dessa conta e guarde o arquivo com cuidado. Use somente os campos `client_email` e `private_key` nas variáveis do servidor.
5. Crie uma planilha **vazia e privada** no Google Sheets. Compartilhe somente essa planilha com o `client_email` da conta de serviço como **Editor**. Mantenha o acesso geral como **Restrito**.
6. Copie o ID da URL da planilha: a parte entre `/d/` e `/edit`. Use em `GOOGLE_SHEET_ID`.

Não use a planilha antiga como banco diretamente. O site cria um esquema próprio, com cabeçalhos técnicos na primeira linha. O Excel exportado pelo novo site tem cabeçalhos amigáveis em português e é o formato aceito no importador. O arquivo antigo com dashboard e cabeçalho na linha 7 exige conversão; não é importado silenciosamente.

Abas de registros: `Contas`, `Categorias`, `Eventos`, `Orcamentos`, `Reembolsos`, `Lancamentos`. Abas internas: `Acessos`, `Historico`. Não renomeie abas/cabeçalhos e não altere IDs manualmente.

## Login Google

1. No projeto Google, configure a **Google Auth Platform** (nome, contato e público). Para contas Gmail, o público é externo. Use somente os escopos de login `openid`, `email` e `profile`.
2. Crie um cliente OAuth do tipo **Aplicativo da Web**.
3. Cadastre a URI de retorno de produção:

   `https://SEU-PROJETO.vercel.app/api/auth/callback`

4. Para desenvolvimento, adicione separadamente:

   `http://localhost:5173/api/auth/callback`

5. Se o aplicativo estiver em modo de teste, inclua seu e-mail e os espectadores como usuários de teste do Google. A lista no site continua necessária. Para disponibilizar fora do modo de teste, conclua a publicação exigida pelo console do Google.
6. Copie o ID e o segredo desse cliente para as variáveis do servidor.

Somente contas **Gmail ou Google Workspace verificadas** são aceitas. Contas Google baseadas em e-mail externo sem domínio Workspace são recusadas, para evitar depender de uma verificação antiga de propriedade do e-mail.

## Variáveis de ambiente

| Variável | Conteúdo |
|---|---|
| `APP_URL` | Origem estável sem barra final, como `https://SEU-PROJETO.vercel.app` |
| `ADMIN_EMAIL` | Seu único e-mail de tesoureiro, Gmail ou Workspace |
| `ADMIN_GOOGLE_SUB` | Opcional. Identificador imutável da sua conta Google, para vinculação adicional |
| `GOOGLE_CLIENT_ID` | ID do cliente OAuth do aplicativo Web |
| `GOOGLE_CLIENT_SECRET` | Segredo do cliente OAuth |
| `GOOGLE_SHEET_ID` | ID da planilha privada |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | `client_email` da conta de serviço |
| `GOOGLE_PRIVATE_KEY` | `private_key` completa, incluindo BEGIN/END; aceita quebras de linha reais ou `\n` literais |
| `SESSION_SECRET` | Segredo aleatório exclusivo com pelo menos 32 caracteres |

Gere o segredo no seu computador:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Armazene segredos somente nas variáveis da Vercel ou no `.env` local ignorado pelo Git. O administrador vem da configuração do servidor, não da planilha importada. A sessão dura oito horas. A permissão de espectador é conferida novamente a cada requisição; revogar bloqueia a próxima consulta ao servidor. Uma pessoa pode conservar informação que já viu ou copiou antes da revogação.

## Operação e regras financeiras

- **Saldo**: soma dos saldos iniciais das contas mais movimentações confirmadas até o fim do filtro. **Resultado**: entradas menos saídas somente no período. Transferências não contam como receita/despesa.
- A data inicial de uma conta marca o começo do controle. Um lançamento confirmado anterior a ela é bloqueado para evitar dupla contagem do saldo inicial.
- Previsto usa vencimento; confirmado usa data de caixa. Para confirmar um previsto, edite o mesmo registro. Cancelados permanecem na base e não alteram o saldo.
- Um reembolso precisa ser aprovado antes de vincular sua saída. Um único lançamento ativo pode apontar para cada pedido, com o mesmo valor. “Pago” é calculado pelo lançamento confirmado, sem segunda despesa.
- Orçamento ativo é único por mês/categoria. Metas de eventos são totais; resultados/progresso mostram o período selecionado, explicitamente identificado.
- Contas, categorias, eventos e orçamentos podem ser arquivados. Não há exclusão física pela interface.
- O espectador recebe apenas o relatório agregado. Não recebe descrições, solicitantes, comprovantes, histórico, lista de acessos ou a base completa.
- O site grava valores brutos no Google Sheets; texto não é executado como fórmula. O Excel de backup preserva texto como texto.

## Importação e recuperação de registros

Baixe um backup completo ou o modelo vazio em **Importar e exportar**. O importador aceita `.xlsx`, até 3 MB e até 5.000 linhas por operação. Os limites foram escolhidos para caber nos corpos de requisição e no tempo das funções; divida bases maiores em lotes mantendo a ordem das dependências.

1. Preserve os cabeçalhos de cada aba e os IDs existentes. Datas: `AAAA-MM-DD`; mês: `AAAA-MM`. Valores numéricos em reais e com até duas casas decimais. Substitua fórmulas por valores.
2. Para restaurar dados perdidos, selecione **Recuperar registros ausentes**. IDs já existentes serão preservados, mesmo se o arquivo tiver valores diferentes.
3. Para corrigir registros, selecione **Adicionar e atualizar existentes**. Abra as linhas da prévia para conferir campo a campo o antes/depois.
4. Todos os relacionamentos e campos são validados antes de gravar. Erros bloqueiam o lote inteiro. IDs vazios recebem novos UUIDs na prévia; para recuperar o mesmo registro, use seu ID original.
5. Confirme a importação. Alterações e auditoria são enviadas juntas em uma operação de atualização em lote ao Google.

A importação recupera registros e relações, não código, credenciais, acessos ou configuração do sistema. A aba Histórico do backup é para consulta e não é reimportada. Exporte uma cópia antes de atualizações em lote.

## Escala e limites conhecidos

Google Sheets não oferece transações com bloqueio entre uma leitura e uma escrita como um banco SQL. O site verifica versões e invalida prévias quando a base mudou, mas isso não garante exclusão mútua de requisições simultâneas em instâncias diferentes. Como há um único administrador, use uma sessão de edição por vez e evite editar a planilha diretamente durante importações. Se no futuro houver vários editores ou volume elevado, migre o repositório para um banco transacional.

A leitura usa intervalos em lote; não há consulta por linha. Não há atualização automática em segundo plano; o botão Atualizar e a mudança de período consultam a base. A conta de serviço compartilha as cotas da API e consultas podem receber limitação temporária. A implementação carrega os registros para calcular agregados; monitore desempenho conforme o histórico crescer.

Links de comprovantes são guardados como URLs HTTPS; o projeto não faz upload de arquivos. Dê as permissões apropriadas ao documento de origem. A apresentação é ao vivo, não um fechamento mensal congelado, nem um arquivo PowerPoint.

O modo de demonstração fica separado e pode ser aberto publicamente: contém apenas exemplos fictícios. Ele não concede sessão Google nem permissão para as APIs reais.

## Verificações realizadas

Testes automatizados cobrem cálculo em centavos, saldo versus fluxo, transferências, previstos/cancelados, reembolsos sem duplicação, relações/IDs de importação, prévia assinada, CSRF, permissões e revogação. O XLSX é gerado e reimportado em teste de ida e volta. A interface foi conferida no navegador, incluindo gravação fictícia e indicadores de apresentação.

O seletor de arquivos e o download no navegador automatizado não puderam ser confirmados nesta sessão; a geração/leitura do XLSX e a recuperação foram verificadas programaticamente.

A autenticação com sua conta Google, gravações na sua planilha e execução na infraestrutura Vercel precisam de um teste final após configurar as variáveis. Não foram simuladas como se estivessem conectadas.

## Referências de configuração

- [Vite na Vercel](https://vercel.com/docs/frameworks/frontend/vite)
- [Fluxo OAuth do Google para servidor Web](https://developers.google.com/identity/protocols/oauth2/web-server)
- [Credenciais e conta de serviço](https://developers.google.com/workspace/guides/create-credentials)
- [Cotas da Google Sheets API](https://developers.google.com/workspace/sheets/api/limits)

## Asset da marca

`src/logo-juventude.png` é o recorte branco transparente gerado a partir da imagem fornecida e conferido sobre azul-escuro no navegador. Foi usada a ferramenta integrada de imagem, com pedido para remover somente fundo/chamas e preservar JVNS/MRNT, oval e CAMPO GRANDE. O arquivo é raster; não é um vetor oficial novo.
