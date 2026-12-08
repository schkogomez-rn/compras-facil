/**
 * Arquivo: src/components/GraficoBarras.js
 * Papel na arquitetura: Gráfico de barras mensal em SVG (react-native-svg) exibindo
 * o gasto total por mês no ano selecionado. Permite tocar em um mês para inspecionar
 * ou abrir diretamente o Histórico filtrado pelo mês.
 * Conceitos demonstrados: Visualização com SVG (Rect, Line, Text), normalização de alturas,
 * seletor de ano acessível e navegação contextual para o Histórico mensal.
 */

import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { ICONES_DOMINIO } from '../navigation/icones';
import {
  bordas,
  cores,
  espacamentos,
  estilosTipografia,
  sombras,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';
import { formatarReais } from '../utils/preco';
import { CabecalhoSecao } from './CabecalhoSecao';

const ALTURA_SVG = 160;
const MARGEM = { topo: 18, direita: 8, base: 26, esquerda: 8 };

export function GraficoBarras({
  ano,
  barras = [],
  maiorValor = 0,
  totalAno = 0,
  prefixoMesAtual = '',
  aoMudarAno,
  aoSelecionarMes,
}) {
  const [larguraContainer, setLarguraContainer] = useState(300);
  const [mesFocado, setMesFocado] = useState(null);

  const barraAtiva = useMemo(() => {
    if (!Array.isArray(barras) || barras.length === 0) {
      return null;
    }
    if (mesFocado) {
      return barras.find((b) => b.prefixoMes === mesFocado) || null;
    }
    return (
      barras.find((b) => b.prefixoMes === prefixoMesAtual) ||
      barras.find((b) => b.ehMaior) ||
      null
    );
  }, [barras, mesFocado, prefixoMesAtual]);

  const temGastosNoAno = totalAno > 0;

  const medidas = useMemo(() => {
    const larguraUtil = Math.max(160, larguraContainer - MARGEM.esquerda - MARGEM.direita);
    const alturaUtil = ALTURA_SVG - MARGEM.topo - MARGEM.base;
    const totalColunas = Math.max(1, barras.length);
    const passo = larguraUtil / totalColunas;
    const larguraBarra = Math.max(10, Math.min(20, passo * 0.62));
    const escalaMax = maiorValor > 0 ? maiorValor : 1;

    return barras.map((barra, indice) => {
      const alturaProporcional =
        barra.valor > 0 ? Math.max(8, (barra.valor / escalaMax) * alturaUtil) : 3;
      const x = MARGEM.esquerda + indice * passo + (passo - larguraBarra) / 2;
      const y = MARGEM.topo + alturaUtil - alturaProporcional;

      return {
        ...barra,
        x,
        y,
        larguraBarra,
        alturaBarra: alturaProporcional,
        centroX: x + larguraBarra / 2,
      };
    });
  }, [barras, larguraContainer, maiorValor]);

  return (
    <View style={styles.cartao}>
      <CabecalhoSecao
        titulo={`Gasto mensal em ${ano}`}
        subtitulo={
          temGastosNoAno
            ? `Total do ano: ${formatarReais(totalAno)} · toque em um mês para detalhar`
            : `Nenhuma compra registrada em ${ano}`
        }
        icone={ICONES_DOMINIO.estatisticas}
        acaoDireita={
          aoMudarAno ? (
            <View style={styles.seletorAno}>
              <Pressable
                onPress={() => aoMudarAno(ano - 1)}
                accessibilityRole="button"
                accessibilityLabel={`Ver gastos de ${ano - 1}`}
                style={({ pressed }) => [styles.botaoAno, pressed && styles.pressionado]}
              >
                <Ionicons name={ICONES_DOMINIO.voltar} size={15} color={cores.primaria} />
              </Pressable>
              <Text style={styles.textoAno}>{ano}</Text>
              <Pressable
                onPress={() => aoMudarAno(ano + 1)}
                accessibilityRole="button"
                accessibilityLabel={`Ver gastos de ${ano + 1}`}
                style={({ pressed }) => [styles.botaoAno, pressed && styles.pressionado]}
              >
                <Ionicons name={ICONES_DOMINIO.avancar} size={15} color={cores.primaria} />
              </Pressable>
            </View>
          ) : null
        }
      />

      {!temGastosNoAno ? (
        <View style={styles.caixaVazia}>
          <Ionicons name={ICONES_DOMINIO.calendario} size={20} color={cores.inativo} />
          <Text style={styles.textoVazio}>
            Suas compras de {ano} aparecerão distribuídas mês a mês neste gráfico.
          </Text>
        </View>
      ) : (
        <>
          <View
            style={styles.areaSvg}
            onLayout={(evento) => {
              const larguraMedida = Math.floor(evento.nativeEvent.layout.width);
              if (larguraMedida > 0 && Math.abs(larguraMedida - larguraContainer) > 4) {
                setLarguraContainer(larguraMedida);
              }
            }}
          >
            <Svg width={larguraContainer} height={ALTURA_SVG}>
              <Line
                x1={MARGEM.esquerda}
                y1={ALTURA_SVG - MARGEM.base}
                x2={larguraContainer - MARGEM.direita}
                y2={ALTURA_SVG - MARGEM.base}
                stroke={cores.borda}
                strokeWidth={1}
              />

              {medidas.map((barra) => {
                const selecionada = barraAtiva && barraAtiva.prefixoMes === barra.prefixoMes;
                const ehMesCorrente = barra.prefixoMes === prefixoMesAtual;

                const corBarra =
                  barra.valor <= 0
                    ? cores.bordaSuave
                    : barra.ehMaior
                    ? cores.amareloOferta
                    : selecionada || ehMesCorrente
                    ? cores.primaria
                    : cores.hortela;

                return (
                  <React.Fragment key={barra.id}>
                    <Rect
                      x={barra.x}
                      y={barra.y}
                      width={barra.larguraBarra}
                      height={barra.alturaBarra}
                      rx={5}
                      fill={corBarra}
                      stroke={selecionada ? cores.verdeNoite : 'transparent'}
                      strokeWidth={selecionada ? 1.5 : 0}
                      onPress={() => setMesFocado(barra.prefixoMes)}
                    />

                    {/* Área de toque generosa cobrindo toda a coluna do mês */}
                    <Rect
                      x={barra.centroX - 14}
                      y={0}
                      width={28}
                      height={ALTURA_SVG}
                      fill="transparent"
                      onPress={() => setMesFocado(barra.prefixoMes)}
                    />

                    <SvgText
                      x={barra.centroX}
                      y={ALTURA_SVG - 8}
                      fontSize={9.5}
                      fontWeight={selecionada || ehMesCorrente ? '800' : '600'}
                      fill={
                        selecionada || ehMesCorrente
                          ? cores.primariaEscura
                          : cores.textoSecundario
                      }
                      textAnchor="middle"
                    >
                      {barra.rotulo}
                    </SvgText>
                  </React.Fragment>
                );
              })}
            </Svg>
          </View>

          {barraAtiva ? (
            <Pressable
              onPress={() => aoSelecionarMes && aoSelecionarMes(barraAtiva.prefixoMes)}
              disabled={!aoSelecionarMes}
              accessibilityRole={aoSelecionarMes ? 'button' : 'text'}
              accessibilityLabel={`Abrir histórico de ${barraAtiva.nomeCompleto} de ${ano}, total ${formatarReais(barraAtiva.valor)}`}
              style={({ pressed }) => [
                styles.rodapeMesAtivo,
                aoSelecionarMes && pressed && styles.pressionado,
              ]}
            >
              <View style={styles.colunaMesAtivo}>
                <Text style={styles.nomeMesAtivo}>
                  {barraAtiva.nomeCompleto}/{ano}
                  {barraAtiva.ehMaior ? ' · Maior gasto' : ''}
                </Text>
                <Text style={styles.qtdMesAtivo}>
                  {barraAtiva.quantidadeCompras}{' '}
                  {barraAtiva.quantidadeCompras === 1 ? 'compra registrada' : 'compras registradas'}
                </Text>
              </View>

              <View style={styles.direitaMesAtivo}>
                <Text style={styles.valorMesAtivo}>{formatarReais(barraAtiva.valor)}</Text>
                {aoSelecionarMes ? (
                  <View style={styles.linkAbrir}>
                    <Text style={styles.textoLinkAbrir}>Ver mês</Text>
                    <Ionicons name={ICONES_DOMINIO.avancar} size={14} color={cores.primaria} />
                  </View>
                ) : null}
              </View>
            </Pressable>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cartao: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    borderWidth: 1,
    borderColor: cores.borda,
    padding: espacamentos.md,
    gap: espacamentos.sm,
    ...sombras.cartao,
  },
  seletorAno: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.fundo,
    borderRadius: bordas.pilula,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  botaoAno: {
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoAno: {
    fontSize: tipografia.micro,
    fontWeight: '800',
    color: cores.texto,
    paddingHorizontal: 4,
    fontVariant: ['tabular-nums'],
  },
  areaSvg: {
    width: '100%',
    alignItems: 'center',
  },
  caixaVazia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.sm,
    backgroundColor: cores.fundo,
    borderRadius: bordas.media,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    padding: espacamentos.md,
  },
  textoVazio: {
    flex: 1,
    fontSize: tipografia.pequeno,
    color: cores.textoSecundario,
    lineHeight: 18,
  },
  rodapeMesAtivo: {
    minHeight: TAMANHO_MINIMO_TOQUE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.sm,
    backgroundColor: cores.fundo,
    borderRadius: bordas.media,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.sm,
  },
  colunaMesAtivo: {
    flex: 1,
    gap: 2,
  },
  nomeMesAtivo: {
    fontSize: tipografia.pequeno,
    fontWeight: '800',
    color: cores.texto,
  },
  qtdMesAtivo: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
  },
  direitaMesAtivo: {
    alignItems: 'flex-end',
    gap: 2,
  },
  valorMesAtivo: {
    fontSize: tipografia.corpo,
    ...estilosTipografia.preco,
    color: cores.primaria,
  },
  linkAbrir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  textoLinkAbrir: {
    fontSize: 11,
    fontWeight: '700',
    color: cores.primaria,
  },
  pressionado: {
    opacity: 0.78,
  },
});
