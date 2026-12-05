# Relatório de produtos cadastrados

**Aplicativo:** Compras Fácil  
**Data de elaboração:** 04/12/2026

## Resultado da consulta

O código do aplicativo não inclui uma lista estática de compras ou produtos de exemplo. Os registros do aplicativo são específicos de cada usuário e ficam no armazenamento local do aparelho e, quando a sincronização está configurada e a pessoa está autenticada, no Supabase. A relação de 60 itens da NFC-e fornecida posteriormente foi estruturada em um arquivo complementar: [Lista de produtos da NFC-e](LISTA_PRODUTOS_NFC_E.md).

Não há neste workspace uma exportação do histórico da conta nem uma sessão autenticada que permita consultar os registros do Supabase. Os nomes e valores do arquivo complementar vêm exclusivamente do cupom fiscal e ainda devem ser conferidos antes da importação.

## Detalhes registrados pelo aplicativo

Cada registro de compra pode conter:

| Campo | Descrição |
|---|---|
| Produto | Nome informado no cadastro |
| Marca | Marca informada, quando disponível |
| Mercado | Estabelecimento onde foi registrado o preço |
| Preço | Valor pago em reais |
| Conteúdo | Quantidade ou tamanho da embalagem |
| Unidade | Unidade do conteúdo, como un, kg, g, L, ml, pct, cx ou dz |
| Código de barras | Código EAN, quando informado ou lido |
| Data | Data da compra |

O aplicativo também agrupa registros para comparar produtos. Para itens com código de barras, esse código identifica o produto; sem código, o agrupamento usa nome e marca. A comparação calcula o preço por unidade base quando possível (por exemplo, preço por kg para itens informados em gramas).

## Como obter a relação nominal

Para completar este relatório com os produtos e valores reais, é necessário exportar o histórico de compras do aplicativo ou fornecer uma exportação autorizada da conta Supabase. Os dados locais não são acessíveis a partir dos arquivos-fonte deste projeto.

## Fonte técnica

- `src/context/ComprasContext.js`: cadastro, agrupamento e sincronização dos registros.
- `src/storage/comprasRepository.js`: armazenamento local por usuário.
- `src/services/supabaseService.js`: campos e consulta dos registros remotos.
- `src/utils/preco.js`: identificação e cálculo de preço por unidade base.
