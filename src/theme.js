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
  erroClaro: '#FDECE9',
  erroBorda: '#F3C2B9',
  sucesso: '#1F7A4D',          // Verde Feira (preço caiu / economia)
  sucessoClaro: '#E5F4EB',
  sucessoBorda: '#B7DEC5',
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
    shadowColor: '#12261C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  flutuante: {
    shadowColor: '#12261C',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 4,
  },
};

// CONCEITO: Acessibilidade mobile — Apple HIG e Material Design exigem área mínima de 44 px para toque confortável.
export const TAMANHO_MINIMO_TOQUE = 44;
