/**
 * Arquivo: src/data/mercadosNatal.js
 * Papel na arquitetura: Ponto único de exportação da base local de supermercados de Natal/RN,
 * centralizando os 15 mercados da Zona Oeste definidos em src/data/mercadosZonaOesteNatal.js.
 * Conceitos demonstrados: Reaproveitamento de módulos (single source of truth) e compatibilidade.
 */

import {
  AVISO_DADOS_ZONA_OESTE,
  BAIRROS_ZONA_OESTE,
  MERCADOS_ZONA_OESTE,
} from './mercadosZonaOesteNatal';

export const AVISO_DADOS_EXEMPLO = AVISO_DADOS_ZONA_OESTE;
export const MERCADOS_NATAL = MERCADOS_ZONA_OESTE;
export const BAIRROS_NATAL = BAIRROS_ZONA_OESTE;
