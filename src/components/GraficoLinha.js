/**
 * Arquivo: src/components/GraficoLinha.js
 * Papel na arquitetura: Gráfico de linha didático construído com react-native-svg para exibir
 * a evolução do preço por unidade base (R$/kg, R$/L ou R$/un) de um produto ao longo do tempo,
 * destacando visualmente o ponto de menor preço e permitindo tocar nos registros para inspeção.
 * Conceitos demonstrados: Visualização de dados com SVG (Polyline, Circle, Line, Text),
 * normalização de coordenadas (escala linear), estado de ponto selecionado e acessibilidade.
 */

import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { ICONES_DOMINIO } from '../navigation/icones';
import {
  bordas,
  cores,
  espacamentos,
  estilosTipografia,
  sombras,
  status,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';
import { formatarReais } from '../utils/preco';
import { CabecalhoSecao } from './CabecalhoSecao';
import { Selo } from './Selo';

const ALTURA_SVG = 176;
const MARGEM = { topo: 20, direita: 18, base: 30, esquerda: 54 };

// CONCEITO: Componente responsivo de SVG — mede a largura real do cartão via onLayout
// para desenhar a linha e os pontos proporcionalmente em qualquer tamanho de tela.
export function GraficoLinha({
  pontos = [],
  unidadeBase = 'un',
  menorPrecoBase = 0,
  maiorPrecoBase = 0,
  titulo = 'Evolução do preço por unidade base',
  subtitulo,
}) {
  const [larguraContainer, setLarguraContainer] = useState(300);
  const [indiceSelecionado, setIndiceSelecionado] = useState(null);

  const pontoAtivo = useMemo(() => {
    if (!Array.isArray(pontos) || pontos.length === 0) {
      return null;
    }
    if (
      indiceSelecionado !== null &&
      indiceSelecionado >= 0 &&
      indiceSelecionado < pontos.length
    ) {
      return pontos[indiceSelecionado];
    }
    return pontos.find((ponto) => ponto.ehMenorPreco) || pontos[pontos.length - 1];
  }, [indiceSelecionado, pontos]);

  const geometria = useMemo(() => {
    if (!Array.isArray(pontos) || pontos.length < 2) {
      return null;
    }

    const larguraUtil = Math.max(120, larguraContainer - MARGEM.esquerda - MARGEM.direita);
    const alturaUtil = ALTURA_SVG - MARGEM.topo - MARGEM.base;

    const minimo = menorPrecoBase > 0 ? menorPrecoBase : Math.min(...pontos.map((p) => p.precoBase));
    const maximo = maiorPrecoBase > 0 ? maiorPrecoBase : Math.max(...pontos.map((p) => p.precoBase));
    const diferenca = maximo - minimo;
    // Evita divisão por zero quando todas as compras tiveram o mesmo preço base.
    const piso = diferenca > 0 ? Math.max(0, minimo - diferenca * 0.12) : Math.max(0, minimo * 0.85);
    const teto = diferenca > 0 ? maximo + diferenca * 0.12 : maximo * 1.15 || 1;
    const amplitude = Math.max(0.01, teto - piso);

    const coordenadas = pontos.map((ponto, indice) => {
      const proporcaoX = pontos.length === 1 ? 0.5 : indice / (pontos.length - 1);
      const x = MARGEM.esquerda + proporcaoX * larguraUtil;
      const proporcaoY = (ponto.precoBase - piso) / amplitude;
      const y = MARGEM.topo + alturaUtil - proporcaoY * alturaUtil;
      return { ...ponto, indice, x, y };
    });

    const linhasGrade = [0, 0.5, 1].map((fator) => {
      const y = MARGEM.topo + alturaUtil * (1 - fator);
      const valor = piso + amplitude * fator;
      return { y, valor };
    });

    const stringPontos = coordenadas.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

    return {
      coordenadas,
      linhasGrade,
      stringPontos,
      larguraUtil,
    };
  }, [larguraContainer, maiorPrecoBase, menorPrecoBase, pontos]);

  if (!Array.isArray(pontos) || pontos.length < 2) {
    return (
      <View style={styles.cartao}>
        <CabecalhoSecao
          titulo={titulo}
          subtitulo={`Registre ao menos 2 compras deste produto para visualizar a curva em R$/${unidadeBase}.`}
          icone={ICONES_DOMINIO.estatisticas}
        />
        <View style={styles.caixaVazia}>
          <Ionicons name={ICONES_DOMINIO.estatisticas} size={22} color={cores.inativo} />
          <Text style={styles.textoVazio}>
            Ainda não há histórico suficiente para traçar a evolução de preço.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.cartao}>
      <CabecalhoSecao
        titulo={titulo}
        subtitulo={subtitulo || `Comparativo cronológico por ${unidadeBase} · toque em um ponto`}
        icone={ICONES_DOMINIO.estatisticas}
        acaoDireita={
          <Selo
            texto={`Menor: ${formatarReais(menorPrecoBase)}/${unidadeBase}`}
            variante="melhorPreco"
            icone={ICONES_DOMINIO.melhorPreco}
          />
        }
      />

      <View
        style={styles.areaGrafico}
        onLayout={(evento) => {
          const larguraMedida = Math.floor(evento.nativeEvent.layout.width);
          if (larguraMedida > 0 && Math.abs(larguraMedida - larguraContainer) > 4) {
            setLarguraContainer(larguraMedida);
          }
        }}
      >
        {geometria ? (
          <Svg width={larguraContainer} height={ALTURA_SVG}>
            {geometria.linhasGrade.map((linha, idx) => (
              <React.Fragment key={`grade-${idx}`}>
                <Line
                  x1={MARGEM.esquerda}
                  y1={linha.y}
                  x2={larguraContainer - MARGEM.direita}
                  y2={linha.y}
                  stroke={cores.bordaSuave}
                  strokeWidth={1}
                  strokeDasharray="4,4"
                />
                <SvgText
                  x={MARGEM.esquerda - 8}
                  y={linha.y + 4}
                  fontSize={10}
                  fontWeight="600"
                  fill={cores.textoSecundario}
                  textAnchor="end"
                >
                  {formatarReais(linha.valor).replace('R$ ', '')}
                </SvgText>
              </React.Fragment>
            ))}

            <Polyline
              points={geometria.stringPontos}
              fill="none"
              stroke={cores.primaria}
              strokeWidth={2.8}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {geometria.coordenadas.map((ponto) => {
              const selecionado = pontoAtivo && pontoAtivo.id === ponto.id;
              const corPreenchimento = ponto.ehMenorPreco
                ? cores.amareloOferta
                : selecionado
                ? cores.primariaEscura
                : cores.superficie;
              const corBorda = ponto.ehMenorPreco ? cores.verdeNoite : cores.primaria;

              const mostrarRotuloX =
                geometria.coordenadas.length <= 5 ||
                ponto.indice === 0 ||
                ponto.indice === geometria.coordenadas.length - 1 ||
                ponto.ehMenorPreco ||
                selecionado;

              return (
                <React.Fragment key={ponto.id}>
                  {selecionado ? (
                    <Circle
                      cx={ponto.x}
                      cy={ponto.y}
                      r={10}
                      fill={ponto.ehMenorPreco ? status.melhorPreco.fundo : cores.primariaClara}
                    />
                  ) : null}

                  <Circle
                    cx={ponto.x}
                    cy={ponto.y}
                    r={ponto.ehMenorPreco || selecionado ? 6 : 4.5}
                    fill={corPreenchimento}
                    stroke={corBorda}
                    strokeWidth={2}
                    onPress={() => setIndiceSelecionado(ponto.indice)}
                  />

                  {/* Área invisível ampliada para facilitar o toque no ponto */}
                  <Rect
                    x={ponto.x - 18}
                    y={ponto.y - 18}
                    width={36}
                    height={36}
                    fill="transparent"
                    onPress={() => setIndiceSelecionado(ponto.indice)}
                  />

                  {mostrarRotuloX ? (
                    <SvgText
                      x={ponto.x}
                      y={ALTURA_SVG - 8}
                      fontSize={10}
                      fontWeight={ponto.ehMenorPreco || selecionado ? '800' : '600'}
                      fill={
                        ponto.ehMenorPreco
                          ? cores.amareloTextoContraste
                          : cores.textoSecundario
                      }
                      textAnchor="middle"
                    >
                      {ponto.rotuloX}
                    </SvgText>
                  ) : null}
                </React.Fragment>
              );
            })}
          </Svg>
        ) : null}
      </View>

      {pontoAtivo ? (
        <View
          style={[
            styles.painelPontoAtivo,
            pontoAtivo.ehMenorPreco && styles.painelPontoMenor,
          ]}
        >
          <View style={styles.colunaPonto}>
            <View style={styles.linhaMercadoPonto}>
              <Ionicons
                name={
                  pontoAtivo.ehMenorPreco
                    ? ICONES_DOMINIO.melhorPreco
                    : ICONES_DOMINIO.mercadosContorno
                }
                size={14}
                color={
                  pontoAtivo.ehMenorPreco ? cores.amareloTextoContraste : cores.primaria
                }
              />
              <Text style={styles.nomeMercadoPonto} numberOfLines={1}>
                {pontoAtivo.mercado}
              </Text>
            </View>
            <Text style={styles.dataPonto}>
              {pontoAtivo.dataBR} · pago {formatarReais(pontoAtivo.preco)}
            </Text>
          </View>

          <View style={styles.valorPontoBloco}>
            <Text style={styles.valorPonto}>
              {formatarReais(pontoAtivo.precoBase)}/{pontoAtivo.unidadeBase}
            </Text>
            {pontoAtivo.ehMenorPreco ? (
              <Text style={styles.legendaMenorPonto}>Menor preço</Text>
            ) : null}
          </View>
        </View>
      ) : null}

      <View style={styles.linhaSeletoresPontos}>
        {pontos.slice(-4).map((ponto) => {
          const indiceReal = pontos.indexOf(ponto);
          const ativo = pontoAtivo && pontoAtivo.id === ponto.id;
          return (
            <Pressable
              key={ponto.id}
              onPress={() => setIndiceSelecionado(indiceReal)}
              accessibilityRole="button"
              accessibilityLabel={`Inspecionar registro de ${ponto.dataBR} em ${ponto.mercado}: ${formatarReais(ponto.precoBase)} por ${ponto.unidadeBase}`}
              style={({ pressed }) => [
                styles.pilulaPonto,
                ativo && styles.pilulaPontoAtiva,
                pressed && styles.pressionado,
              ]}
            >
              <Text
                numberOfLines={1}
                style={[styles.textoPilulaPonto, ativo && styles.textoPilulaPontoAtivo]}
              >
                {ponto.rotuloX} · {ponto.mercado.split(' ')[0]}
              </Text>
            </Pressable>
          );
        })}
      </View>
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
  areaGrafico: {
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
    lineHeight: 19,
  },
  painelPontoAtivo: {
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
  painelPontoMenor: {
    backgroundColor: status.melhorPreco.fundo,
    borderColor: status.melhorPreco.borda,
  },
  colunaPonto: {
    flex: 1,
    gap: 2,
  },
  linhaMercadoPonto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  nomeMercadoPonto: {
    flex: 1,
    fontSize: tipografia.pequeno,
    fontWeight: '800',
    color: cores.texto,
  },
  dataPonto: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
  },
  valorPontoBloco: {
    alignItems: 'flex-end',
  },
  valorPonto: {
    fontSize: tipografia.corpo,
    ...estilosTipografia.preco,
    color: cores.primaria,
  },
  legendaMenorPonto: {
    fontSize: 10,
    fontWeight: '800',
    color: cores.amareloTextoContraste,
  },
  linhaSeletoresPontos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: espacamentos.xs,
  },
  pilulaPonto: {
    minHeight: TAMANHO_MINIMO_TOQUE - 12,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 5,
    borderRadius: bordas.pilula,
    backgroundColor: cores.fundo,
    borderWidth: 1,
    borderColor: cores.borda,
    justifyContent: 'center',
  },
  pilulaPontoAtiva: {
    backgroundColor: cores.primariaClara,
    borderColor: cores.primaria,
  },
  textoPilulaPonto: {
    fontSize: 11,
    fontWeight: '700',
    color: cores.textoSecundario,
  },
  textoPilulaPontoAtivo: {
    color: cores.primariaEscura,
  },
  pressionado: {
    opacity: 0.8,
  },
});
