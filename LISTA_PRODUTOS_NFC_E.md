# Lista de produtos da NFC-e

Estrutura preparada para conferência e futura importação no Supabase a partir do documento fiscal fornecido.

## Origem e resumo

- **Emitente/mercado indicado no cupom:** J L de Medeiros & Araujo Ltda.
- **Data da compra:** 03/12/2026 (`2026-12-03`).
- **Linhas de produto transcritas:** 60.
- **Subtotal dos itens:** R$ 702,70.
- **Descontos de itens:** R$ 18,92.
- **Total pago:** R$ 683,78.
- **Fonte:** documento auxiliar da NFC-e anexado pelo usuário.

Os códigos abaixo são os códigos internos de item impressos pelo estabelecimento. Não são EAN/GTIN confirmados e não devem ser gravados em `codigo_barras`. As descrições foram mantidas próximas ao cupom; abreviações e grafia devem ser conferidas contra a nota antes da carga definitiva.

## Itens transcritos

`conteudo_total` e `unidade` representam a quantidade total comprada na linha. Para produtos pesados, correspondem ao peso registrado no cupom. Para produtos embalados com tamanho identificável, correspondem à soma do conteúdo das embalagens. Quando o cupom não informa o tamanho da embalagem, foi usada a quantidade de unidades compradas.

`preco_pago` é o total líquido da linha após desconto. `preco_unitario_cupom` é o preço unitário impresso antes do desconto. Valores são numéricos em reais, com ponto decimal, para facilitar posterior conversão para JSON/SQL.

| Nº | Código item loja | Descrição no cupom | Qtd. | Conteúdo total | Unid. | Preço unitário cupom (R$) | Desconto (R$) | Preço pago (R$) |
|---:|---:|---|---:|---:|:---:|---:|---:|---:|
| 1 | 201952 | Asa frango Bom Todo kg resf. | 1.000 | 1.676 | kg | 20.98 | 0.00 | 35.16 |
| 2 | 160148 | Carne bovina kg costela mindinha especial | 1.000 | 0.986 | kg | 34.90 | 0.00 | 34.41 |
| 3 | 200963 | Sobrecoxa frango Bom Todo kg resf. | 1.000 | 1.074 | kg | 15.99 | 0.00 | 17.17 |
| 4 | 160743 | Carne de sol kg patinho | 1.000 | 0.634 | kg | 53.90 | 0.00 | 34.17 |
| 5 | 032925 | Carne charque Friboi kg ponta agulha | 1.000 | 0.314 | kg | 55.90 | 0.00 | 17.55 |
| 6 | 059560 | Sorvete Slup 1,5 L Impacto | 1.000 | 1.500 | L | 34.89 | 0.00 | 34.89 |
| 7 | 075673 | Filé tilápia Lar 700 g cong. | 1.000 | 700.000 | g | 47.49 | 8.59 | 38.90 |
| 8 | 160192 | Pudim de leite kg | 1.000 | 0.276 | kg | 54.90 | 0.00 | 15.15 |
| 9 | 210498 | Mortadela Bom Todo kg frango peça inteira | 1.000 | 0.544 | kg | 12.89 | 0.00 | 7.01 |
| 10 | 160092 | Goiaba kg | 1.000 | 0.675 | kg | 8.98 | 0.00 | 6.06 |
| 11 | 160050 | Cebola branca kg | 1.000 | 0.635 | kg | 10.99 | 0.00 | 6.98 |
| 12 | 160057 | Chuchu kg | 1.000 | 0.565 | kg | 7.99 | 0.17 | 4.34 |
| 13 | 012288 | Coentro Sempre Verde un hidropônico | 1.000 | 1.000 | un | 4.69 | 0.00 | 4.69 |
| 14 | 012257 | Cebolinha Sempre Verde un | 1.000 | 1.000 | un | 3.99 | 0.00 | 3.99 |
| 15 | 210558 | Mousse kg cappuccino | 1.000 | 0.122 | kg | 33.90 | 0.00 | 4.14 |
| 16 | 162016 | Sobremesa kg mousse maracujá | 1.000 | 0.150 | kg | 39.90 | 0.00 | 5.98 |
| 17 | 160090 | Banana pacovan kg | 1.000 | 1.465 | kg | 5.29 | 3.66 | 4.09 |
| 18 | 160027 | Batata inglesa kg | 1.000 | 0.550 | kg | 9.99 | 0.00 | 5.49 |
| 19 | 021502 | Coalhada Leite Cem 240 g desnatado c/ adoçante | 2.000 | 480.000 | g | 3.49 | 0.00 | 6.98 |
| 20 | 076911 | Milho verde Marcelo Frazão SUN bdj. | 1.000 | 1.000 | un | 9.98 | 0.00 | 9.98 |
| 21 | 160065 | Pimenta de cheiro kg | 1.000 | 0.196 | kg | 28.98 | 0.00 | 5.68 |
| 22 | 202202 | Refrigerante Coca-Cola 250 ml PET | 4.000 | 1000.000 | ml | 2.59 | 0.00 | 10.36 |
| 23 | 056780 | Dueto Fugini 170 g sachet | 1.000 | 170.000 | g | 3.99 | 0.00 | 3.99 |
| 24 | 086136 | Pão queijada kg | 1.000 | 0.246 | kg | 15.99 | 0.00 | 3.93 |
| 25 | 191961 | Óleo Soya 900 ml soja | 1.000 | 900.000 | ml | 9.49 | 0.00 | 9.49 |
| 26 | 179603 | Puro alho Sadio 200 g s/ sal | 1.000 | 200.000 | g | 8.79 | 0.00 | 8.79 |
| 27 | 190546 | Flocão milho Vitamilho 500 g | 2.000 | 1000.000 | g | 1.69 | 0.00 | 3.38 |
| 28 | 187488 | Café Santa Clara 250 g almofada Classic | 2.000 | 500.000 | g | 14.99 | 0.00 | 29.98 |
| 29 | 016547 | Bolacha Jucurutu 250 g amanteigada | 1.000 | 250.000 | g | 5.79 | 0.00 | 5.79 |
| 30 | 209919 | Ovos Granja do Ovo 15 un vermelho | 1.000 | 15.000 | un | 14.89 | 0.00 | 14.89 |
| 31 | 035745 | Leite UHT Ninho 1 L integral c/ tampa | 3.000 | 3000.000 | ml | 10.99 | 0.00 | 32.97 |
| 32 | 053385 | Creme culinário Mococa 200 g TP | 2.000 | 400.000 | g | 2.19 | 0.80 | 3.58 |
| 33 | 046579 | Arroz São Joaquim 1 kg branco TP1 | 2.000 | 2000.000 | g | 5.99 | 0.00 | 11.98 |
| 34 | 055894 | Doce Potengi 250 g goiabada | 1.000 | 250.000 | g | 4.59 | 0.00 | 4.59 |
| 35 | 012335 | Açúcar Ecocúcar 1 kg triturado | 2.000 | 2000.000 | g | 3.89 | 0.00 | 7.78 |
| 36 | 192744 | Feijão Kero Kero 1 kg carioca | 2.000 | 2000.000 | g | 10.29 | 0.00 | 20.58 |
| 37 | 205399 | Feijão Dubom 1 kg preto TP1 | 1.000 | 1000.000 | g | 7.49 | 0.00 | 7.49 |
| 38 | 166969 | Macarrão instantâneo Nissin 85 g galinha caipira | 1.000 | 85.000 | g | 3.19 | 0.00 | 3.19 |
| 39 | 073890 | Canjica Dona Clara 400 g mungunzá amarela | 1.000 | 400.000 | g | 3.59 | 0.00 | 3.59 |
| 40 | 160528 | Farinha rosca kg | 1.000 | 0.396 | kg | 16.90 | 0.00 | 6.69 |
| 41 | 060559 | Macarrão Bonsabor 400 g espaguete | 2.000 | 800.000 | g | 2.39 | 0.00 | 4.78 |
| 42 | 165336 | Esponja EsfreBom LV4PG3 multiuso | 1.000 | 4.000 | un | 6.69 | 0.00 | 6.69 |
| 43 | 077123 | Papel higiênico Neve Ultracomfort neutro c/ 12 | 1.000 | 12.000 | un | 31.69 | 0.00 | 31.69 |
| 44 | 074664 | Kit shampoo Seda 300 ml preço especial Luminous UV | 1.000 | 300.000 | ml | 18.99 | 0.00 | 18.99 |
| 45 | 015915 | Limpador Veja 750 ml multiuso Original | 2.000 | 1500.000 | ml | 10.19 | 2.40 | 17.98 |
| 46 | 187062 | Limpador Veja 500 ml perf. Flores do Mediterrâneo | 1.000 | 500.000 | ml | 7.99 | 1.50 | 6.49 |
| 47 | 189484 | Água sanitária Dragão 1 L | 1.000 | 1000.000 | ml | 2.79 | 0.40 | 2.39 |
| 48 | 019361 | Limpa-alumínio Tanlux 500 ml | 1.000 | 500.000 | ml | 3.79 | 0.00 | 3.79 |
| 49 | 019909 | Detergente Tanlux 500 ml limão | 1.000 | 500.000 | ml | 1.69 | 0.00 | 1.69 |
| 50 | 014649 | Saco de lixo Brilhus rolo c/ 30 30 L | 1.000 | 1.000 | un | 17.99 | 0.00 | 17.99 |
| 51 | 082560 | Biscoito cookies Piraquê 80 g Malt Caramel To | 1.000 | 80.000 | g | 5.39 | 0.00 | 5.39 |
| 52 | 060162 | Biscoito wafer Vitarella 80 g morango | 1.000 | 80.000 | g | 1.89 | 0.00 | 1.89 |
| 53 | 168261 | Corda para varal Bettanin Stenda 10 m ref. 32 | 1.000 | 1.000 | un | 10.29 | 0.00 | 10.29 |
| 54 | 168261 | Corda para varal Bettanin Stenda 10 m ref. 32 | 1.000 | 1.000 | un | 10.29 | 0.00 | 10.29 |
| 55 | 168261 | Corda para varal Bettanin Stenda 10 m ref. 32 | 1.000 | 1.000 | un | 10.29 | 0.00 | 10.29 |
| 56 | 079064 | Pote plástico Plasútil DS Clic - 240 | 4.000 | 4.000 | un | 4.49 | 0.00 | 17.96 |
| 57 | 025868 | Sabonete Lux 85 g Botanicals Rosas Francesas | 1.000 | 85.000 | g | 2.89 | 0.00 | 2.89 |
| 58 | 019304 | Sabonete Lux 125 g Botanicals Buquê de Jasmim | 2.000 | 250.000 | g | 3.89 | 0.00 | 7.78 |
| 59 | 189257 | Água mineral Ster Bom 200 ml copo | 1.000 | 200.000 | ml | 1.09 | 0.00 | 1.09 |
| 60 | 048956 | Chocolate barra Snickers 45 g Original | 2.000 | 90.000 | g | 4.49 | 1.40 | 7.58 |

## Mapeamento sugerido para `public.compras`

| Campo Supabase | Valor/fonte sugerida | Observação |
|---|---|---|
| `id` | Gerar na importação | O app usa um identificador único por registro. |
| `user_id` | ID do usuário autenticado | Obrigatório; não está impresso na nota. |
| `nome` | Descrição normalizada do produto | Preservar marca/variante no nome até validar uma separação confiável. |
| `marca` | Em branco inicialmente ou marca validada | A nota mistura marca e descrição; não separar automaticamente sem revisão. |
| `mercado` | `J L de Medeiros & Araujo Ltda.` | Emitente impresso no documento. |
| `preco` | `preco_pago` | Total líquido desta linha, já com eventual desconto. |
| `conteudo` | `conteudo_total` | Decimal positivo; respeitar limites/precisão da coluna. |
| `unidade` | `unidade` | Usar unidades aceitas pelo app: `un`, `kg`, `g`, `L`, `ml`, entre outras. |
| `codigo_barras` | String vazia (`''`) até obter EAN/GTIN real | Não usar `Código item loja` como código de barras. |
| `data` | `2026-12-03` | Formato ISO `AAAA-MM-DD`. |

### Regras de conversão adotadas

- Peso vendido por kg: `preco` recebe o total da linha; `conteudo` recebe o peso da linha em kg. Isso preserva o preço por kg calculado pelo aplicativo.
- Produto embalado com peso ou volume explícito: `conteudo` recebe o conteúdo somado das embalagens compradas, convertido para g ou ml; `preco` recebe o total da linha.
- Produto vendido em unidades sem tamanho conhecido: `conteudo` recebe a quantidade comprada e `unidade = 'un'`.
- Descontos do cupom permanecem separados nesta lista para auditoria; para o campo `preco` do app foi sugerido o valor líquido da linha.
- Linhas repetidas do mesmo item (código `168261`) foram mantidas separadas porque aparecem como três lançamentos distintos no cupom. Podem ser consolidadas após a conferência/importação, se desejado.

## Conferência necessária antes da importação

1. Confirmar a transcrição das abreviações e nomes, especialmente os itens `Milho verde Marcelo Frazão SUN bdj.`, `Biscoito cookies Piraquê ... Malt Caramel To`, `Saco de lixo Brilhus ... c/ 30 30 L` e `Pote plástico Plasútil DS Clic - 240`.
2. Revisar os conteúdos inferidos dos produtos embalados contra as embalagens quando o tamanho estiver abreviado ou ambíguo. Nesses casos, a sugestão usa `un` para não inventar peso/volume.
3. Associar o `user_id` correto e o identificador válido do mercado no modelo do app, se o banco exigir referência a um mercado cadastrado.
4. Buscar EAN/GTIN por leitura da embalagem, se a identificação por código de barras for necessária. O número do item da loja não substitui esse dado.
5. Conferir se o esquema/tabela de destino continua igual ao `public.compras` descrito em `supabase/schema.sql` antes de executar uma carga.

## Totais de controle

| Verificação | Valor |
|---|---:|
| Soma bruta das linhas | R$ 702,70 |
| Soma dos descontos | R$ 18,92 |
| Soma líquida a importar | R$ 683,78 |

