/**
 * Arquivo: src/navigation/icones.js
 * Papel na arquitetura: Mapa centralizado de ícones Ionicons por domínio do Compras Fácil.
 * Reutilizado na barra de abas, cabeçalhos, selos, cartões analíticos e estados vazios
 * para garantir identidade visual consistente em todas as telas.
 * Conceitos demonstrados: Fonte única da verdade (Single Source of Truth), ícones dinâmicos
 * preenchidos/contorno (focused) e organização semântica por domínio.
 */

// CONCEITO: Ícones de abas — cada rota possui versão preenchida (ativa) e contorno (inativa).
export const ICONES_ABAS = {
  Comparar: { ativo: 'pricetag', inativo: 'pricetag-outline' },
  Historico: { ativo: 'receipt', inativo: 'receipt-outline' },
  Escanear: { ativo: 'scan', inativo: 'scan-outline' },
  Registrar: { ativo: 'add-circle', inativo: 'add-circle-outline' },
  Mercados: { ativo: 'storefront', inativo: 'storefront-outline' },
};

// CONCEITO: Mapa de ícones por domínio — evita nomes de ícones espalhados e divergentes.
export const ICONES_DOMINIO = {
  comparar: 'pricetag',
  compararContorno: 'pricetag-outline',
  registrar: 'add-circle',
  registrarContorno: 'add-circle-outline',
  historico: 'receipt',
  historicoContorno: 'receipt-outline',
  mercados: 'storefront',
  mercadosContorno: 'storefront-outline',
  escanear: 'scan',
  escanearContorno: 'scan-outline',
  codigoBarras: 'barcode',
  codigoBarrasContorno: 'barcode-outline',
  melhorPreco: 'trophy',
  melhorPrecoContorno: 'trophy-outline',
  alta: 'trending-up',
  queda: 'trending-down',
  estavel: 'remove-outline',
  orcamento: 'wallet',
  orcamentoContorno: 'wallet-outline',
  alertas: 'notifications',
  alertasContorno: 'notifications-outline',
  alertasVazio: 'notifications-off-outline',
  conta: 'person-circle',
  contaContorno: 'person-circle-outline',
  sair: 'log-out',
  sairContorno: 'log-out-outline',
  calendario: 'calendar-outline',
  estatisticas: 'stats-chart-outline',
  insights: 'bulb-outline',
  compartilhar: 'share-social-outline',
  busca: 'search-outline',
  filtro: 'filter-outline',
  nuvemConectado: 'cloud-done-outline',
  nuvemOffline: 'cloud-offline-outline',
  atualizar: 'refresh-outline',
  editar: 'create-outline',
  excluir: 'trash-outline',
  mapa: 'navigate-outline',
  avancar: 'chevron-forward',
  voltar: 'chevron-back',
  fecharCirculo: 'close-circle',
  confirmado: 'checkmark-done-circle-outline',
  informacao: 'information-circle-outline',
  alertaCirculo: 'alert-circle-outline',
};

/**
 * Resolve o nome do ícone Ionicons para uma aba de navegação considerando o estado ativo.
 */
export function obterIconeAba(nomeRota, ativo = false) {
  const par = ICONES_ABAS[nomeRota] || ICONES_ABAS.Comparar;
  return ativo ? par.ativo : par.inativo;
}
