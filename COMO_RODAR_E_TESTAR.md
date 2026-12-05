# Compras Fácil — Guia Passo a Passo para Rodar e Testar

Este guia reúne tudo o que você precisa para executar o aplicativo **Compras Fácil** no **Expo Go** (Android e iOS) e testar todas as funcionalidades do **MVP** e da **Sprint 2** antes da apresentação em sala.

---

## 1. Pré-requisitos

- **Node.js** (versão LTS 20 ou 22) instalado no computador.
- **Celular físico Android ou iOS** com o aplicativo **Expo Go** instalado (Google Play ou App Store).
  > *Dica:* o leitor de código de barras (`expo-camera`) precisa de um celular físico para funcionar de verdade.
- Computador e celular conectados na **mesma rede Wi-Fi** (se o Wi-Fi da escola bloquear a conexão entre dispositivos, use o modo `--tunnel` no Passo 3).

---

## 2. Abrir o projeto e instalar dependências

Abra o terminal (PowerShell ou Prompt de Comando) e entre na pasta do projeto:

```powershell
cd "C:\Users\a92417447\Desktop\Projetos Senac\UC13 Codificar aplicações\Conectando_app-main\compras-facil"
```

Se as dependências ainda não estiverem instaladas (ou se você copiou o projeto para outro computador), execute:

```powershell
npm install
```

Para conferir se todas as versões estão compatíveis com o Expo SDK atual:

```powershell
npx expo install --fix
```

---

## 3. Rodar o aplicativo no Expo Go

No terminal, dentro da pasta `compras-facil`, execute:

```powershell
npx expo start
```

> **Se o Wi-Fi da escola/SENAC bloquear a conexão local:** use o túnel via ngrok (sem precisar logar no Expo):
> ```powershell
> npx expo start --tunnel ngrok
> ```
> Ou faça login na sua conta Expo gratuita uma vez e use o túnel padrão:
> ```powershell
> npx expo login
> npx expo start --tunnel
> ```
> **Se aparecer erro de cache antigo do Metro:** limpe o cache ao iniciar:
> ```powershell
> npx expo start -c
> ```

### Como abrir no celular
- **Android:** abra o app **Expo Go** -> toque em **Scan QR code** -> aponte para o QR Code exibido no terminal.
- **iOS (iPhone):** abra o app **Câmera** do iPhone -> aponte para o QR Code -> toque na notificação **Abrir no Expo Go**.

---

## 4. Alternar entre MVP (3 abas) e Versão Final (MVP + Sprint 2)

Por padrão, o app abre na **versão completa** (com a 4ª aba **Mercados**).

Se precisar demonstrar **apenas o MVP de 3 abas** (`Comparar`, `Registrar`, `Histórico`):
1. Abra `src/navigation/AppNavigator.js`.
2. Altere a linha:
   ```javascript
   const ATIVAR_ABA_MERCADOS_SPRINT_2 = false;
   ```
3. Salve o arquivo. O Expo Go atualizará a barra inferior automaticamente.

---

## 5. Roteiro completo de testes no Expo Go

Execute os testes abaixo em ordem para validar todos os requisitos do enunciado.

### Teste 1 — Estado vazio e navegação por abas
1. Com o app recém-aberto (sem compras salvas), verifique a aba **Comparar**.
   - **Esperado:** aparece o componente `EstadoVazio` com ícone, explicação e botão **Registrar primeira compra**.
2. Alterne entre as abas inferiores (**Comparar**, **Registrar**, **Histórico**, **Mercados**).
   - **Esperado:** o ícone da aba ativa fica **preenchido** e os demais ficam em **contorno** (`Ionicons`).

### Teste 2 — Validação de formulário e vírgula decimal
1. Vá para a aba **Registrar**.
2. Toque em **Salvar compra** sem preencher nada.
   - **Esperado:** os campos obrigatórios (`Produto`, `Supermercado`, `Preço pago`, `Conteúdo`) exibem borda vermelha e mensagem de erro.
3. Digite `0` no preço e toque em **Salvar compra**.
   - **Esperado:** mensagem exigindo valor maior que zero.
4. Toque nos campos **Preço pago** e **Conteúdo**.
   - **Esperado:** abre o teclado numérico decimal (`decimal-pad`) no Android e no iOS, e a tela rola sem o teclado cobrir o botão de salvar.

### Teste 3 — Cálculo de preço por unidade base (`g -> kg` e `ml -> L`)
1. Cadastre a **Compra 1**:
   - **Produto:** `Café torrado`
   - **Marca:** `Pilão`
   - **Supermercado:** `Nordestão Tirol`
   - **Preço pago:** `18,00` (com vírgula!)
   - **Conteúdo:** `500`
   - **Unidade:** toque no chip `g`
   - **Esperado antes de salvar:** a prévia mostra **`R$ 36,00 / kg`**.
   - Toque em **Salvar compra** -> aparece `Alert` de sucesso, o formulário limpa e o app navega para **Comparar**.
2. Cadastre a **Compra 2** (embalagem diferente do mesmo produto):
   - **Produto:** `café torrado` (em minúsculas mesmo, para provar o agrupamento)
   - **Marca:** `pilão`
   - **Supermercado:** `Atacadão Lagoa Nova`
   - **Preço pago:** `10,50`
   - **Conteúdo:** `250`
   - **Unidade:** `g`
   - **Esperado:**
     - Prévia mostra **`R$ 42,00 / kg`**.
     - O `Alert` de confirmação exibe o **alerta de variação** (+17% mais caro que a compra anterior).
     - Na aba **Comparar**, existe **apenas 1 cartão** de `Café torrado` com o selo **Melhor preço** destacando **`R$ 36,00 / kg`** no **Nordestão Tirol** e o aviso de alta.
3. Teste também líquidos (`ml -> L`):
   - Cadastre `Leite integral`, `1000 ml` por `5,50` -> prévia deve mostrar **`R$ 5,50 / L`**.

### Teste 4 — Tela de detalhe (`DetalheProduto` via Stack + `route.params`)
1. Na aba **Comparar**, toque no cartão de **Café torrado**.
2. **Esperado:**
   - Abre a tela **Detalhe do produto** por cima das abas, com botão de voltar no topo.
   - Mostra o resumo do melhor preço no topo e o alerta de variação.
   - A lista de histórico mostra o registro **mais recente primeiro** (`Atacadão Lagoa Nova`), enquanto o de menor preço base (`Nordestão Tirol`) fica destacado com **borda verde e selo "Melhor preço"**.

### Teste 5 — Prova de persistência (fechar e reabrir o app)
1. Com as compras já cadastradas, **feche completamente o Expo Go** (abra a multitarefa do celular e deslize o Expo Go para encerrá-lo).
2. Abra o **Expo Go** novamente e entre no projeto **Compras Fácil**.
3. **Esperado:** todas as compras continuam salvas nas abas **Comparar** e **Histórico** (persistência via `AsyncStorage` na chave `@comprasfacil:compras:v1`).

### Teste 6 — Exclusão com confirmação no Histórico
1. Vá para a aba **Histórico**.
2. Toque no botão de lixeira de uma compra e escolha **Cancelar**.
   - **Esperado:** nada é excluído.
3. Toque na lixeira novamente e confirme em **Excluir**.
   - **Esperado:** o registro some da aba **Histórico** e atualiza imediatamente a aba **Comparar** (e continua removido ao reabrir o app).

### Teste 7 — Orçamento mensal (Sprint 2)
1. No topo da aba **Comparar**, toque em **Definir** no cartão **Orçamento do mês**.
2. Digite `30,00` e toque em **Salvar orçamento**.
3. **Esperado:**
   - A barra de progresso exibe o percentual utilizado do mês atual.
   - Entre 80% e 100%, a barra fica **amarela (Atenção)**; acima de 100%, fica **vermelha (Orçamento excedido)**.
   - Feche e reabra o Expo Go para confirmar que o valor do orçamento também permanece salvo.

### Teste 8 — Leitor de código de barras + API Open Food Facts (Sprint 2)
1. Na aba **Registrar**, toque em **Ler com câmera**.
2. **Permissão:** na primeira vez, aparece a tela explicativa com o botão **Permitir câmera**. Conceda a permissão.
3. Aponte a câmera para o código de barras (`EAN-13`, `EAN-8` ou `UPC-A`) de qualquer produto industrializado.
   - **Esperado:** volta automaticamente para **Registrar** com o código preenchido, exibe `ActivityIndicator` (*"Consultando Open Food Facts..."*) e preenche **Produto** e **Marca** se o código existir na base pública.
4. **Teste sem câmera (digitando o código):** digite `7891000100103` no campo de código de barras e toque no botão da lupa.
5. **Teste sem internet (tratamento de erro):** ative o **Modo Avião** no celular, toque na lupa novamente e confirme que aparece uma mensagem amigável de erro sem travar o app, permitindo digitar manualmente.

### Teste 9 — Aba Mercados de Natal/RN (Sprint 2)
1. Abra a aba **Mercados**.
2. Verifique o banner no topo indicando claramente **"Dados de exemplo"**.
3. Toque nos chips de bairro (ex.: `Tirol`, `Ponta Negra`, `Lagoa Nova`) e confirme a filtragem da `FlatList`.
4. Toque em **Como chegar** em qualquer mercado.
   - **Esperado:** abre o aplicativo de mapas (Google Maps no Android / Apple Maps no iOS, ou navegador como fallback).
5. Toque em **Usar no registro**.
   - **Esperado:** leva para a aba **Registrar** já com o campo **Supermercado** preenchido.

### Teste 10 — Autenticação (Supabase Auth), Rotas Protegidas e RLS por usuário
1. O banco PostgreSQL (`public.compras`, `public.orcamentos` e `public.mercados` com RLS ativo por `auth.uid()`) já foi criado no projeto Supabase (`trgcicowlvyaqyrkuphr`) e o arquivo local `.env` já está configurado com a URL e a chave publicável (`sb_publishable_...`).
   > *Segurança:* o arquivo `.env` está no `.gitignore` e nunca vai para o GitHub. Nunca use chaves `secret` ou `service_role` no app mobile.
2. Reinicie o Expo limpando cache para ler o `.env`:
   ```powershell
   npx expo start -c
   ```
   *(ou `npx expo start -c --tunnel ngrok` na rede da escola).*
3. **Verifique as rotas protegidas no Expo Go:**
   - Ao abrir o app sem sessão ativa, apenas as telas públicas **Login** e **Criar conta** ficam acessíveis.
   - Toque em **Criar conta**, preencha nome, e-mail e senha (mínimo 6 caracteres) e crie o usuário.
     > *Dica para apresentação em sala:* se o Supabase pedir confirmação por e-mail, você pode confirmar no link enviado ou desativar **Confirm email** em `Authentication -> Providers -> Email` no painel do Supabase para entrar na hora.
   - Após o login, as rotas protegidas (**Comparar**, **Registrar**, **Histórico**, **Mercados**, **DetalheProduto** e **LeitorCodigo**) são liberadas automaticamente.
4. **Verifique o isolamento por usuário (RLS) e sincronização:**
   - Cadastre uma compra no app e confira em **Table Editor -> compras** no painel do Supabase: a linha aparece com o `user_id` da sua conta.
   - Toque no ícone de **Sair** (canto superior direito) -> o app volta para a tela de **Login** e limpa os dados da memória.
   - Entre com uma **segunda conta**: ela começa vazia, provando que o RLS impede um usuário de ver os dados de outro!
   - Feche completamente o Expo Go e abra novamente enquanto logado: a sessão persiste e o app reabre direto nas rotas protegidas.

---

## 6. Checklist rápido de problemas comuns ao rodar

| Sintoma | Solução rápida |
| :--- | :--- |
| QR Code não carrega no celular | Use `npx expo start --tunnel ngrok` (ou faça `npx expo login` e rode `npx expo start --tunnel`) e confira se o Expo Go está atualizado na loja do aparelho. |
| Erro `Couldn't create a signed tunnel URL` | No Expo SDK 58+, `--tunnel` exige login no Expo. Rode `npx expo start --tunnel ngrok` ou faça `npx expo login` antes. |
| Erro `Unable to resolve module` | Pare o servidor (`Ctrl + C`), rode `npx expo install --fix` e depois `npx expo start -c`. |
| Câmera não funciona no emulador | Teste em um **celular físico** com Expo Go; emuladores não leem códigos de barras reais. |
| Permissão de câmera negada antes | Na tela do leitor, toque em **Abrir configurações** e ative a permissão de Câmera para o Expo Go. |
| Open Food Facts demora ou falha na escola | O app tem timeout de 10 segundos e exibe aviso amigável; basta preencher nome e marca manualmente. |
