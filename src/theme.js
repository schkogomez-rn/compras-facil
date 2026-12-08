/**
 * Arquivo: src/theme.js
 * Papel na arquitetura: Sistema de design centralizado (identidade visual Cestinha / Compras Fácil).
 * Paleta oficial:
 * - Verde Feira (#1F7A4D): cor primária e ações principais
 * - Amarelo Oferta (#FFC83D): destaque de "mais barato" e ofertas
 * - Verde Noite (#12261C): tipografia principal de alta nitidez e contrastes escuros
 * - Creme Papel (#FBF7EE): fundo quente confortável à leitura
 * - Tomate (#D6452F): alertas de alta de preço e ações destrutivas
 * - Hortelã (#CFE8D8): realces suaves, selos e superfícies secundárias
 * Conceitos demonstrados: Design tokens, contraste acessível (WCAG AA/AAA) e consistência visual.
 */

export const cores = {
  // Identidade principal (Cestinha)
  primaria: '#1F7A4D',         // Verde Feira
  primariaClara: '#E7F4EC',    // Realce Hortelã suave
  hortela: '#CFE8D8',          // Hortelã (selos e realces)
  primariaEscura: '#145234',   // Verde Feira profundo (alto contraste sobre Hortelã)
  verdeNoite: '#12261C',       // Verde Noite (texto principal e elementos escuros)

  // Destaques de oferta ("mais barato")
  amareloOferta: '#FFC83D',    // Amarelo Oferta
  amareloOfertaClaro: '#FFF5D6',
  destaque: '#B46900',         // Âmbar de alto contraste para ícones/texto sobre claro
  destaqueClaro: '#FFF3CC',

  // Superfícies e bordas quentes
  fundo: '#FBF7EE',            // Creme Papel
  superficie: '#FFFFFF',       // Cartões nítidos sobre Creme Papel
  superficieQuente: '#F5F0E3', // Linhas secundárias e campos suaves
  borda: '#E3DBCC',            // Borda quente harmonizada
  bordaSuave: '#EFE9DC',       // Divisórias sutis

  // Tipografia
  texto: '#12261C',            // Verde Noite (máxima nitidez)
  textoSecundario: '#4B5E54',  // Verde acinzentado legível
  textoClaro: '#FFFFFF',
  inativo: '#7E9086',

  // Estados semânticos
  erro: '#D6452F',             // Tomate (preço subiu / alerta)
  erroEscuro: '#9E2A1A',       // Tomate escuro (contraste WCAG AA sobre fundo claro)
  erroClaro: '#FDECE9',
  erroBorda: '#F3C2B9',
  sucesso: '#1F7A4D',          // Verde Feira (preço caiu / economia)
  sucessoClaro: '#E5F4EB',
  sucessoBorda: '#B7DEC5',
  sucessoSuperficieSuave: '#F7FCFA',
  sucessoBordaSuave: '#C5E6D8',
  amareloTextoContraste: '#6B3D00',
  amareloBorda: '#F2C94C',

  // Superfícies translúcidas e divisórias sutis
  bordaEscuraSuave: 'rgba(18, 38, 28, 0.14)',
  superficieTranslucida: 'rgba(255, 255, 255, 0.62)',

  // Estados de carregamento (skeleton)
  esqueletoBase: '#EAE2D2',
  esqueletoBrilho: '#F5F0E3',

  // Sobreposições da câmera (LeitorCodigo)
  cameraFundo: '#000000',
  cameraTextoInativo: '#E2E8F0',
  cameraSobreposicao: 'rgba(18, 38, 28, 0.84)',
  cameraSobreposicaoMedia: 'rgba(18, 38, 28, 0.86)',
  cameraSobreposicaoForte: 'rgba(18, 38, 28, 0.88)',
  cameraSuperficieClara: 'rgba(255, 255, 255, 0.08)',
  cameraBotaoUtilidade: 'rgba(255, 255, 255, 0.1)',
  cameraCartaoAviso: 'rgba(255, 255, 255, 0.97)',
  cameraBordaSuave: 'rgba(207, 232, 216, 0.16)',
  cameraBordaMedia: 'rgba(207, 232, 216, 0.2)',
  cameraBordaForte: 'rgba(207, 232, 216, 0.25)',
  cameraBordaOferta: 'rgba(255, 200, 61, 0.4)',
  cameraBordaQuadro: 'rgba(255, 200, 61, 0.45)',
  cameraLaserOferta: 'rgba(255, 200, 61, 0.9)',
};

// CONCEITO: Tokens semânticos de status — cada variante garante contraste WCAG AA (>= 4.5:1)
// entre texto e fundo, mantendo leitura confortável em selos, banners e cartões de análise.
export const status = {
  melhorPreco: {
    fundo: cores.amareloOfertaClaro,
    borda: cores.amareloBorda,
    texto: cores.amareloTextoContraste,
    fundoDestaque: cores.amareloOferta,
    textoDestaque: cores.verdeNoite,
  },
  economia: {
    fundo: cores.sucessoClaro,
    borda: cores.sucessoBorda,
    texto: cores.primariaEscura,
    fundoDestaque: cores.sucesso,
    textoDestaque: cores.textoClaro,
  },
  alta: {
    fundo: cores.erroClaro,
    borda: cores.erroBorda,
    texto: cores.erroEscuro,
    fundoDestaque: cores.erro,
    textoDestaque: cores.textoClaro,
  },
  neutro: {
    fundo: cores.superficieQuente,
    borda: cores.borda,
    texto: cores.textoSecundario,
    fundoDestaque: cores.verdeNoite,
    textoDestaque: cores.textoClaro,
  },
};

export const espacamentos = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

export const bordas = {
  pequena: 10,
  media: 14,
  grande: 20,
  extraGrande: 24,
  pilula: 999,
};

export const tipografia = {
  display: 28,
  titulo: 22,
  subtitulo: 17,
  corpo: 15,
  pequeno: 13,
  micro: 12,
};

export const estilosTipografia = {
  display: {
    fontWeight: '800',
    letterSpacing: -0.5,
    color: cores.texto,
  },
  titulo: {
    fontWeight: '800',
    letterSpacing: -0.3,
    color: cores.texto,
  },
  preco: {
    fontWeight: '800',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
};

export const sombras = {
  cartao: {
    shadowColor: cores.verdeNoite,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  flutuante: {
    shadowColor: cores.verdeNoite,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 4,
  },
  destaqueBotao: {
    shadowColor: cores.verdeNoite,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 6,
  },
  brilhoOferta: {
    shadowColor: cores.amareloOferta,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 4,
  },
};

export const tamanhosIcone = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
};

// CONCEITO: Consistência de navegação — mesma especificação visual de cabeçalho
// compartilhada entre Bottom Tabs e Native Stack no AppNavigator.
export const opcoesCabecalhoPadrao = {
  headerStyle: { backgroundColor: cores.primaria },
  headerShadowVisible: false,
  headerTintColor: cores.textoClaro,
  headerTitleStyle: {
    fontWeight: '800',
    fontSize: 18,
    letterSpacing: -0.3,
  },
};

// CONCEITO: Acessibilidade mobile — Apple HIG e Material Design exigem área mínima de 44 px para toque confortável.
export const TAMANHO_MINIMO_TOQUE = 44;
