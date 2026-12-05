# Compras Fácil — Documentação Didática, Arquitetura e Funcionalidades

> **Projeto Integrador — Curso de Programação (SENAC)**  
> **Aplicativo:** Compras Fácil (React Native + Expo + AsyncStorage + Supabase Auth & PostgreSQL)

---

## 1. Qual problema o app resolve?

No supermercado, embalagens com pesos e volumes diferentes dificultam saber o que realmente sai mais barato.

```text
Exemplo prático no corredor do mercado:

  Mercado A (Nordestão)           Mercado B (Atacadão)
  Café Pilão 500 g                Café Pilão 250 g
  Preço: R$ 18,00                 Preço: R$ 10,50
  --------------------------      --------------------------
  Preço base: R$ 36,00 / kg  <--  Preço base: R$ 42,00 / kg
  [ 🏆 MELHOR PREÇO ]             (R$ 6,00/kg mais caro!)
```

O **Compras Fácil** registra o que você pagou, converte automaticamente todas as embalagens para a **unidade base** (`kg`, `L` ou `un`), agrupa os produtos iguais, destaca o **Melhor preço**, alerta quando um item sobe de preço, acompanha o **orçamento mensal** e mantém tudo **sincronizado com segurança por usuário no Supabase** (funcionando também offline com `AsyncStorage`).

---

## 2. Ilustrações Didáticas da Arquitetura

### 2.1 Arquitetura em Camadas e Fluxo de Dados

As telas **nunca** acessam o `AsyncStorage` nem montam SQL diretamente. Todo dado segue um fluxo organizado em camadas:

```mermaid
flowchart TD
    UI["Telas (src/screens)<br/>Login, Cadastro, Comparar, Registrar,<br/>Historico, DetalheProduto, Mercados, LeitorCodigo"]
    COMP["Componentes Reutilizaveis (src/components)<br/>CampoTexto, EstadoVazio, CartaoProduto, ResumoOrcamento"]
    CTX_AUTH["AuthContext (src/context/AuthContext.js)<br/>Sessao JWT, login, cadastro, refresh e logout"]
    CTX_COMP["ComprasContext (src/context/ComprasContext.js)<br/>Estado global, agrupamento com useMemo e sincronizacao"]
    UTILS["Regras de Negocio Puras (src/utils)<br/>preco.js e alertasOrcamento.js"]
    REPO["Repositorio Local UNICO (src/storage/comprasRepository.js)<br/>Chaves versionadas isoladas por usuario"]
    AS[("AsyncStorage<br/>Cache offline no celular")]
    SVC_AUTH["supabaseAuthService.js<br/>GoTrue REST API (/auth/v1)"]
    SVC_DB["supabaseService.js<br/>Data API REST (/rest/v1)"]
    SVC_OFF["openFoodFacts.js<br/>API Publica Open Food Facts"]
    SUPA[("Supabase Cloud<br/>Auth + PostgreSQL com RLS")]

    UI --> COMP
    UI --> CTX_AUTH
    UI --> CTX_COMP
    UI --> SVC_OFF
    CTX_COMP --> CTX_AUTH
    CTX_COMP --> UTILS
    CTX_AUTH --> REPO
    CTX_COMP --> REPO
    REPO --> AS
    CTX_AUTH --> SVC_AUTH
    CTX_COMP --> SVC_DB
    SVC_AUTH --> SUPA
    SVC_DB --> SUPA
```

---

### 2.2 Mapa de Navegação e Rotas Protegidas

A navegação combina **Stack Navigator** (pilha de telas) + **Bottom Tabs** (abas inferiores), protegidos pelo estado de autenticação (`estaAutenticado`):

```mermaid
flowchart TD
    APP["App.js<br/>SafeAreaProvider -> AuthProvider -> ComprasProvider"]
    GUARD{"AppNavigator<br/>Usuario autenticado?"}

    LOAD["Tela de Carregamento<br/>ActivityIndicator (hidratando sessao)"]

    PUB["Rotas Publicas (Stack Auth)"]
    LOGIN["LoginScreen<br/>E-mail e senha"]
    CAD["CadastroScreen<br/>Nome, e-mail e senha"]

    PROT["Rotas Protegidas (Stack Principal)"]
    TABS["Bottom Tabs (AbasPrincipais)<br/>+ Botao Sair no cabecalho"]
    T1["Aba Comparar<br/>Orcamento + CartaoProduto"]
    T2["Aba Registrar<br/>Formulario + Scanner + API"]
    T3["Aba Historico<br/>Todas as compras + Excluir"]
    T4["Aba Mercados<br/>Natal/RN + Filtro + Mapa"]

    DET["DetalheProdutoScreen<br/>Recebe so chaveProduto via route.params"]
    SCAN["LeitorCodigoScreen<br/>expo-camera (EAN-13, EAN-8, UPC-A)"]

    APP --> GUARD
    GUARD -- "Verificando sessao" --> LOAD
    GUARD -- "Nao (sem login)" --> PUB
    PUB --> LOGIN
    LOGIN <--> CAD

    GUARD -- "Sim (JWT valido)" --> PROT
    PROT --> TABS
    TABS --> T1
    TABS --> T2
    TABS --> T3
    TABS --> T4

    T1 -- "Toque no cartao" --> DET
    T2 -- "Ler com camera" --> SCAN
    SCAN -- "Devolve codigo via route.params" --> T2
    T4 -- "Usar no registro" --> T2
```

---

### 2.3 Fluxo Offline-First e Proteção por RLS (Sequência)

Veja como o app funciona mesmo sem internet no corredor do supermercado e sincroniza assim que a conexão volta:

```mermaid
sequenceDiagram
    actor Usuario
    participant App as App (ComprasContext)
    participant Local as AsyncStorage (comprasRepository)
    participant Auth as Supabase Auth (/auth/v1)
    participant DB as Supabase Postgres (/rest/v1 + RLS)

    Usuario->>App: Faz login com e-mail e senha
    App->>Auth: POST /auth/v1/token?grant_type=password
    Auth-->>App: Retorna JWT (access_token) + refresh_token
    App->>Local: Salva sessao (@comprasfacil:sessao:v1)

    Usuario->>App: Registra nova compra (ex.: Cafe 500 g)
    App->>Local: Salva imediatamente no cache do usuario
    App->>DB: POST /rest/v1/compras (Header Bearer JWT)
    Note over DB: RLS valida (select auth.uid()) = user_id
    alt Com internet
        DB-->>App: 201 Created (Sincronizado)
    else Sem internet
        App-->>Usuario: Mantem salvo no aparelho (envia ao puxar para atualizar)
    end
```

---

### 2.4 Modelagem do Banco de Dados no Supabase (ER)

Cada usuário autenticado (`auth.users`) possui suas próprias compras e seu próprio orçamento mensal, isolados por **Row Level Security (RLS)** no PostgreSQL. A tabela `mercados` é um catálogo compartilhado somente leitura para usuários autenticados.

```mermaid
erDiagram
    AUTH_USERS ||--o{ PUBLIC_COMPRAS : "possui (user_id)"
    AUTH_USERS ||--o| PUBLIC_ORCAMENTOS : "define (user_id)"

    AUTH_USERS {
        uuid id PK
        text email
        jsonb raw_user_meta_data
    }

    PUBLIC_COMPRAS {
        text id PK
        uuid user_id FK
        text nome
        text marca
        text mercado
        numeric preco
        numeric conteudo
        text unidade
        text codigo_barras
        date data
        timestamptz criado_em
    }

    PUBLIC_ORCAMENTOS {
        uuid user_id PK
        numeric valor
        timestamptz atualizado_em
    }

    PUBLIC_MERCADOS {
        text id PK
        text nome
        text rede
        text bairro
        text endereco
        text horario
        float8 latitude
        float8 longitude
    }
```

---

## 3. Toda a Base Tecnológica Utilizada

Todas as bibliotecas do projeto foram escolhidas de forma enxuta (sem dependências desnecessárias) e instaladas com `npx expo install` para compatibilidade total com o **Expo SDK 58**.

### 3.1 Núcleo Mobile (Frontend)

| Tecnologia / Pacote | Versão | Papel no aplicativo |
| :--- | :--- | :--- |
| **JavaScript (ES6+)** | Padrão | Linguagem única do projeto (sem TypeScript), facilitando a leitura e explicação em sala. |
| **React** | `19.3.0` | Biblioteca de interface baseada em componentes funcionais e Hooks (`useState`, `useEffect`, `useMemo`, `useCallback`, `useRef`, `useContext`). |
| **React Native** | `0.88.1` | Framework mobile multiplataforma (Android e iOS) que renderiza componentes nativos (`View`, `Text`, `FlatList`, `TextInput`, `Pressable`, `Alert`, `Linking`, `KeyboardAvoidingView`). |
| **Expo** | `~58.1.0` | Plataforma e conjunto de ferramentas que permite testar direto no celular físico com **Expo Go** e gerenciar permissões/plugins em `app.json`. |
| **expo-status-bar** | `~58.0.5` | Controla a aparência da barra de status (ícones claros sobre o cabeçalho verde). |

### 3.2 Navegação e Área Segura

| Pacote | Versão | Papel no aplicativo |
| :--- | :--- | :--- |
| **@react-navigation/native** | `^7.5.2` | Container raiz de navegação (`NavigationContainer`). |
| **@react-navigation/bottom-tabs** | `^7.22.0` | Barra inferior com as abas **Comparar**, **Registrar**, **Histórico** e **Mercados**. |
| **@react-navigation/native-stack** | `^7.21.1` | Pilha nativa de telas para o fluxo público (`Login`, `Cadastro`) e telas sobrepostas (`DetalheProduto`, `LeitorCodigo`). |
| **react-native-screens** | `~4.30.1` | Otimização nativa de memória e transições das telas no Android e no iOS. |
| **react-native-safe-area-context** | `~5.11.1` | `SafeAreaProvider` e `SafeAreaView` para respeitar notch, ilha dinâmica e barra de gestos. |
| **@expo/vector-icons** | `^15.0.2` | Pacote de ícones `Ionicons` (versão cheia quando a aba está ativa e contorno `-outline` quando inativa). |

### 3.3 Persistência Local, Câmera, Banco na Nuvem e APIs Externas

| Tecnologia / Pacote | Versão / Tipo | Papel no aplicativo |
| :--- | :--- | :--- |
| **@react-native-async-storage/async-storage** | `2.2.0` | Armazenamento chave-valor local no aparelho. **Isolado exclusivamente** em `src/storage/comprasRepository.js`, funcionando como cache offline e persistência de sessão. |
| **expo-camera** | `~58.0.14` | Leitor de código de barras nativo (`CameraView` e `useCameraPermissions`) com suporte a `ean13`, `ean8` e `upc_a`. |
| **Supabase Auth (GoTrue REST)** | API HTTP via `fetch` | Cadastro, login, validação de usuário (`/auth/v1/user`), renovação automática de JWT (`refresh_token`) e logout — **sem precisar instalar SDK adicional**. |
| **Supabase PostgreSQL + PostgREST** | Banco na nuvem via `fetch` | Persistência em nuvem das tabelas `compras`, `orcamentos` e `mercados`, protegida por **Row Level Security (RLS)** e chave publicável (`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). |
| **Open Food Facts API v2** | API Pública REST via `fetch` | Consulta gratuita por código de barras para preencher **nome** e **marca** automaticamente, com `AbortController` (timeout de 10 s) e tratamento amigável offline. |
| **React Native Linking** | API Nativa | Abre o aplicativo de mapas nativo (`maps:` no iOS, `geo:` no Android ou Google Maps web como fallback) pelo botão **Como chegar**. |

---

## 4. Estrutura Completa de Pastas e Arquivos

```text
compras-facil/
├── App.js                              # Ponto de entrada enxuto (SafeArea + Auth + Compras + Navegacao)
├── app.json                            # Configuracoes Expo e permissoes de camera (Android e iOS)
├── .env.example                        # Modelo seguro das variaveis EXPO_PUBLIC_* (vai para o Git)
├── .env                                # Chaves reais locais (IGNORADO pelo .gitignore)
├── .gitignore                          # Protege node_modules, .expo e .env contra envio ao GitHub
├── COMO_RODAR_E_TESTAR.md              # Roteiro pratico passo a passo para rodar e testar no Expo Go
├── DOCUMENTACAO_ARQUITETURA.md         # Este documento didatico
├── supabase/
│   └── schema.sql                      # Tabelas PostgreSQL, indices, carga inicial e politicas RLS
└── src/
    ├── theme.js                        # Cores, espacamentos, bordas, tipografia e toque minimo (44 px)
    ├── components/
    │   ├── CampoTexto.js               # Input reutilizavel com rotulo, senha, dica e validacao visual
    │   ├── EstadoVazio.js              # Tela vazia padronizada para ListEmptyComponent das FlatLists
    │   ├── CartaoProduto.js            # Card de comparacao com selo "Melhor preco" e alerta de alta
    │   └── ResumoOrcamento.js          # Card de orcamento mensal com barra de progresso e edicao inline
    ├── context/
    │   ├── AuthContext.js              # Estado global de autenticacao, sessao JWT e renovacao de token
    │   └── ComprasContext.js           # Estado global de compras, orcamento, mercados e sync offline-first
    ├── data/
    │   └── mercadosNatal.js            # Lista local de mercados de exemplo de Natal/RN (fallback offline)
    ├── navigation/
    │   └── AppNavigator.js             # Rotas protegidas (Auth vs App), Bottom Tabs e Stack Navigator
    ├── screens/
    │   ├── LoginScreen.js              # Tela publica de entrada com e-mail e senha
    │   ├── CadastroScreen.js           # Tela publica de criacao de conta no Supabase Auth
    │   ├── CompararScreen.js           # Vitrine de produtos agrupados, barra de sync e pull-to-refresh
    │   ├── RegistrarScreen.js          # Formulario de compra, chips de unidade, scanner e Open Food Facts
    │   ├── HistoricoScreen.js          # Lista cronologica de todas as compras com exclusao via Alert
    │   ├── DetalheProdutoScreen.js     # Historico individual de um produto recebido por chave serializavel
    │   ├── LeitorCodigoScreen.js       # Camera para leitura de codigo de barras e pedido de permissao
    │   └── MercadosScreen.js           # Lista de mercados com filtro por bairro, mapa e atalho de registro
    ├── services/
    │   ├── supabaseAuthService.js      # Chamadas HTTP para /auth/v1/* (login, signup, refresh, user, logout)
    │   ├── supabaseService.js          # Chamadas HTTP autenticadas para /rest/v1/* (compras, orcamentos, mercados)
    │   └── openFoodFacts.js            # Consulta de nome e marca por codigo de barras na API publica
    ├── storage/
    │   └── comprasRepository.js        # UNICO arquivo que importa AsyncStorage (Padrao Repositorio)
    └── utils/
        ├── preco.js                    # Conversao de unidades, precoBase, agrupamento, Reais e datas locais
        └── alertasOrcamento.js         # Calculo de variacao de preco (%) e status do orcamento mensal
```

---

## 5. Detalhamento de Todas as Funcionalidades

### 5.1 Autenticação, Rotas Protegidas e Segurança (Supabase)
- **Rotas protegidas no `AppNavigator.js`:** enquanto o usuário não estiver autenticado (`estaAutenticado === false`), apenas as telas `Login` e `Cadastro` existem na árvore de navegação — nenhuma tela interna do app pode ser aberta sem sessão válida.
- **Persistência e validação de sessão:** ao reabrir o app, `AuthContext` lê a sessão salva, renova o `access_token` automaticamente via `refresh_token` se estiver perto de vencer e valida o usuário no servidor (`/auth/v1/user`).
- **Isolamento duplo por usuário:**
  - **Na nuvem (PostgreSQL RLS):** todas as políticas exigem `TO authenticated` e filtram por `(select auth.uid()) = user_id`. Um usuário nunca consegue ler, editar ou apagar compras de outra conta.
  - **No celular (AsyncStorage):** as chaves locais incluem o `userId` (`@comprasfacil:compras:<userId>:v1`), evitando vazamento de cache ao trocar de conta no mesmo aparelho.
- **Proteção de segredos:** o app usa apenas a chave **publishable** (`sb_publishable_...`) via `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` no arquivo `.env`, que é bloqueado pelo `.gitignore`.

---

### 5.2 Regras de Negócio e Cálculo de Preço Base (`src/utils/preco.js`)

A fórmula central do aplicativo normaliza embalagens diferentes para uma base justa de comparação:

$$\text{precoBase} = \frac{\text{preco}}{\text{conteudo} \times \text{fator}}$$

| Unidade digitada | Fator de conversão | Unidade Base resultante | Exemplo prático |
| :---: | :---: | :---: | :--- |
| `g` | `0.001` | `kg` | `500 g` por `R$ 8,00` -> `R$ 16,00 / kg` |
| `kg` | `1` | `kg` | `1 kg` por `R$ 15,00` -> `R$ 15,00 / kg` |
| `ml` | `0.001` | `L` | `500 ml` por `R$ 5,00` -> `R$ 10,00 / L` |
| `L` | `1` | `L` | `1 L` por `R$ 8,50` -> `R$ 8,50 / L` |
| `un` | `1` | `un` | `1 un` por `R$ 3,00` -> `R$ 3,00 / un` |
| `dz` | `12` | `un` | `1 dz` por `R$ 12,00` -> `R$ 1,00 / un` |
| `pct` | `1` | `pct` | `1 pct` por `R$ 6,50` -> `R$ 6,50 / pct` |
| `cx` | `1` | `cx` | `1 cx` por `R$ 14,00` -> `R$ 14,00 / cx` |

Outros cuidados implementados em `src/utils/preco.js`:
- **Vírgula decimal (`converterNumeroDecimal`):** converte `"7,50"` para `7.5` e `"1.250,50"` para `1250.5`.
- **Formatação manual em reais (`formatarReais`):** formata `"R$ 1.234,50"` sem usar `Intl`, evitando diferenças entre motores JavaScript do Android e do iOS.
- **Data local (`hojeISO`):** gera `AAAA-MM-DD` usando o fuso horário local do aparelho (evitando o bug de `toISOString()` virar o dia após as 21h no Brasil).
- **Agrupamento inteligente (`agruparPorProduto`):** agrupa por **código de barras** (se informado) ou por **`nome + marca` em minúsculas**, identifica a `melhorCompra` (menor `precoBase`) e ordena os registros do mais recente para o mais antigo.

---

### 5.3 Funcionalidades do MVP
1. **Comparar (`CompararScreen.js`):**
   - `FlatList` de produtos agrupados usando `CartaoProduto`, com selo verde **Melhor preço**, preço base em destaque, mercado vencedor e contagem de registros/mercados.
   - Barra de status da sincronização com o Supabase e suporte a **pull-to-refresh** (puxar para baixo para atualizar).
   - Ao tocar em um cartão, navega para `DetalheProduto` enviando **somente `{ chaveProduto }`** em `route.params`.
2. **Registrar (`RegistrarScreen.js`):**
   - Formulário com `CampoTexto` validando nome, mercado, preço > 0 e conteúdo > 0.
   - Seletor de unidade em chips com área de toque >= 44 px e **prévia em tempo real** do preço base calculado.
   - Botão **Salvar compra** desabilitado durante o salvamento (`ActivityIndicator`), `Alert` de confirmação (incluindo aviso de alta ou economia), limpeza automática dos campos e redirecionamento para **Comparar**.
3. **Histórico (`HistoricoScreen.js`):**
   - `FlatList` cronológica (mais recente primeiro) com todas as compras registradas.
   - Exclusão com confirmação destrutiva via `Alert.alert`, sincronizada no cache local e no Supabase.
4. **Detalhe do Produto (`DetalheProdutoScreen.js`):**
   - Recebe `chaveProduto` via `route.params`, busca o grupo atualizado no `ComprasContext` e lista todas as compras daquele item (mais recente primeiro), destacando o menor preço base com borda verde e selo **Melhor preço**.

---

### 5.4 Funcionalidades da Sprint 2 (Extensões)
1. **Leitor de Código de Barras (`LeitorCodigoScreen.js`):**
   - Usa `CameraView` e `useCameraPermissions` do `expo-camera`, configurado para `ean13`, `ean8` e `upc_a`.
   - Tela amigável explicando por que a câmera é necessária (com botão para pedir permissão ou abrir configurações do aparelho se negada permanentemente).
   - Trava síncrona com `useRef` (`jaLeuRef`) para impedir leituras repetidas em múltiplos frames por segundo.
   - Retorna o código lido para a aba **Registrar** via `route.params`.
2. **Consulta à API Open Food Facts (`openFoodFacts.js` + `RegistrarScreen.js`):**
   - Disparada via `useEffect` assim que um código é lido ou pesquisado manualmente na lupa.
   - Exibe `ActivityIndicator` durante a busca, preenche **Produto** e **Marca** automaticamente e mostra mensagem amigável se o aparelho estiver sem internet ou se o código não existir na base pública.
3. **Aba Mercados de Natal/RN (`MercadosScreen.js` + `mercadosNatal.js`):**
   - Carrega mercados da tabela `public.mercados` no Supabase (com fallback local para `src/data/mercadosNatal.js`), sempre deixando claro que são **dados de exemplo**.
   - Filtro dinâmico por bairro em chips horizontais (novos bairros adicionados no Supabase aparecem automaticamente).
   - Botão **Como chegar** via `Linking.openURL` adaptado por `Platform.OS` (Apple Maps no iOS, Google Maps no Android, com fallback para navegador) e botão **Usar no registro** que já preenche o mercado no formulário.
4. **Alerta de Variação de Preço e Orçamento Mensal (`alertasOrcamento.js` + `ResumoOrcamento.js`):**
   - Compara o preço base da compra mais recente com a compra anterior do mesmo produto: sinaliza **alta** (>= +5%) ou **queda/economia** (<= -5%) no `Alert`, no `CartaoProduto` e em `DetalheProduto`.
   - Cartão **Orçamento do mês** no topo da aba **Comparar** com barra de progresso dinâmica: verde (< 80%), amarela de atenção (80% a 100%) e vermelha (excedido), sincronizado no Supabase e salvo localmente.

---

## 6. Padrões Multiplataforma (Android e iOS) e Acessibilidade

- **Área segura:** `SafeAreaProvider` em `App.js` e `SafeAreaView` nas telas.
- **Teclado sem sobreposição:** `KeyboardAvoidingView` com `behavior={Platform.OS === 'ios' ? 'padding' : undefined}` (evitando espaço duplicado no Android) e `ScrollView` com `keyboardShouldPersistTaps="handled"`.
- **Teclados adequados:** `keyboardType="decimal-pad"` para preços/conteúdo/orçamento, `number-pad` para código de barras e `email-address` para e-mail.
- **Acessibilidade:** todos os botões e chips respeitam altura/largura mínima de **44 px** (`TAMANHO_MINIMO_TOQUE`) e possuem `accessibilityRole` e `accessibilityLabel`.
- **Tema centralizado:** todas as cores, margens, raios de borda e tamanhos de texto vivem em `src/theme.js`.

---

## 7. Glossário de Conceitos para Citar na Apresentação (`// CONCEITO:`)

| Conceito | Onde apontar no código | Como explicar em 1 frase na apresentação |
| :--- | :--- | :--- |
| **Props e Componentização** | `CampoTexto.js`, `EstadoVazio.js`, `CartaoProduto.js` | *"Criamos blocos visuais reutilizáveis que recebem dados e ações por props sem duplicar código."* |
| **Estado (`useState`)** | `RegistrarScreen.js`, `ComprasContext.js`, `AuthContext.js` | *"Guarda valores que mudam com a interação do usuário e atualizam a tela automaticamente."* |
| **Efeito (`useEffect`)** | `AuthContext.js`, `ComprasContext.js`, `RegistrarScreen.js` | *"Executa tarefas assíncronas fora da renderização, como ler o AsyncStorage, validar sessão e chamar a API Open Food Facts."* |
| **Context API** | `AuthContext.js`, `ComprasContext.js` | *"Compartilha autenticação, compras e orçamento entre todas as telas sem passar props manualmente nível por nível."* |
| **Performance (`useMemo` / `useCallback`)** | `ComprasContext.js`, `CompararScreen.js`, `MercadosScreen.js` | *"Evita recalcular agrupamentos e filtros a cada renderização quando os dados não mudaram."* |
| **Referência (`useRef`)** | `LeitorCodigoScreen.js`, `ComprasContext.js` | *"Guarda um valor síncrono sem re-renderizar a tela — essencial para travar leituras duplicadas da câmera."* |
| **FlatList** | `CompararScreen.js`, `HistoricoScreen.js`, `DetalheProdutoScreen.js`, `MercadosScreen.js` | *"Renderiza apenas os itens visíveis na tela para manter rolagem fluida, com `keyExtractor` e `ListEmptyComponent`."* |
| **Navegação Combinada e Rotas Protegidas** | `AppNavigator.js` | *"Combina Bottom Tabs com Stack Navigator e só monta as telas internas quando o usuário está autenticado."* |
| **Parâmetro Serializável (`route.params`)** | `CompararScreen.js` -> `DetalheProdutoScreen.js` | *"Passamos só a chave do produto e buscamos o estado vivo no Contexto para nunca exibir dados desatualizados."* |
| **Padrão Repositório + Offline-First** | `comprasRepository.js` + `supabaseService.js` | *"Isolamos o AsyncStorage em um único arquivo para cache offline e sincronizamos com o PostgreSQL na nuvem."* |
| **JWT e RLS (`auth.uid()`)** | `supabaseAuthService.js`, `supabase/schema.sql` | *"O token JWT do login identifica o usuário no banco e o RLS garante que cada conta só acesse seus próprios registros."* |
