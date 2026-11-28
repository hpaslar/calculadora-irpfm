/*
 * irpfm.js: cálculo da tributação mínima do IRPF (IRPFM), ciclo IRPF 2027.
 *
 * Autor: Henrique Paslar Godinho da Silveira
 *
 * Base legal: Lei 9.250/1995, arts. 6º-A, 16-A e 16-B, com a redação da
 * Lei 15.270/2025. Mesma lógica do scripts/irpfm.py do repositório
 * IRPF2027-PRIV. Funciona no navegador (window.IRPFM) e no Node
 * (require("./irpfm.js")).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.IRPFM = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  function cents(x) { return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  var LIM_ENTRADA = 600000, LIM_CHEIA = 1200000;
  function aliquota(rend) {
    if (rend >= LIM_CHEIA) return 0.10;
    if (rend > LIM_ENTRADA) return (rend / 60000 - 10) / 100;
    return 0;
  }
  function retencaoMensal(v) { return v > 50000 ? cents(v * 0.10) : 0; }
  function soma(arr, k) { return (arr || []).reduce(function (a, x) { return a + (Number(x[k]) || 0); }, 0); }
  function devidoPre(rend, ded) { var a = aliquota(rend); var b = a * rend; return { aliq: a, bruto: b, devido: Math.max(0, b - ded) }; }

  function calcular(e) {
    var avisos = [];
    var trib = Number(e.rendimentos_tributaveis_ajuste) || 0;
    var rural = Number(e.resultado_atividade_rural) || 0;
    var irpf = Number(e.irpf_devido_ajuste) || 0;
    var exclusivos = e.exclusivos || [], isentos = e.isentos_incluidos || [], outros = e.outros_definitivos || [];
    var bolsa = e.bolsa || {}, ext = e.exterior_lei_14754 || {};
    var bolsaG = Number(bolsa.ganho_liquido) || 0, bolsaI = Number(bolsa.imposto_pago) || 0;
    var extR = Number(ext.rendimentos) || 0, extI = Number(ext.imposto_apurado) || 0;
    // Variação cambial positiva entre o lucro da controlada tributado em 31/12 e o
    // dividendo recebido depois (Lei 14.754, art. 5º, § 12). Entendimento adotado:
    // entra no REND, sem imposto a deduzir; a perda não reduz o REND.
    var varCambial = Number(e.variacao_cambial_dividendos_controlada) || 0;
    var excluidos = e.excluidos || [];

    var divs = (e.dividendos || []).map(function (d, i) {
      var meses = Array.isArray(d.valores_mensais) ? d.valores_mensais.map(Number) : null;
      var valor = meses ? meses.reduce(function (a, b) { return a + (b || 0); }, 0) : (Number(d.valor) || 0);
      var trans = !!d.transicao_2025, irrf, origem;
      if (d.irrf_retido != null) { irrf = Number(d.irrf_retido) || 0; origem = "informado"; }
      else if (meses && !trans) { irrf = meses.reduce(function (a, m) { return a + retencaoMensal(m || 0); }, 0); origem = "calculado mês a mês"; }
      else { irrf = 0; origem = "não informado"; }
      return { pj: d.pj || ("PJ " + (i + 1)), valor: valor, irrf: irrf, origem: origem, trans: trans,
        aliqPj: d.aliquota_efetiva_pj == null ? null : Number(d.aliquota_efetiva_pj),
        limite: d.limite_nominal == null ? 0.34 : Number(d.limite_nominal) };
    });
    var divBase = divs.filter(function (d) { return !d.trans; });
    var divTrans = divs.filter(function (d) { return d.trans; });
    var totDivBase = soma(divBase, "valor"), totDivTrans = soma(divTrans, "valor"), totExcl = soma(excluidos, "valor");

    divTrans.forEach(function (d) {
      if (d.irrf > 0) avisos.push(d.pj + ": dividendo marcado como transição, mas com IRRF retido. Pela lei não há retenção nesse caso (art. 6º-A, § 3º); conferir com a fonte pagadora.");
    });

    var comp = {
      trib: trib, rural: rural, exclusivos: soma(exclusivos, "valor"), isentos: soma(isentos, "valor"),
      bolsa: bolsaG, exterior: extR, varCambial: varCambial, outros: soma(outros, "valor"), dividendos: totDivBase
    };
    var rendSemDiv = trib + rural + comp.exclusivos + comp.isentos + bolsaG + extR + varCambial + comp.outros;
    var rend = rendSemDiv + totDivBase;
    var somaBruta = rend + totExcl + totDivTrans;

    var ded = { I: irpf, II: soma(exclusivos, "irrf"), III: extI, IV: bolsaI + soma(outros, "imposto_pago") };
    var ded14 = ded.I + ded.II + ded.III + ded.IV;
    var pre = devidoPre(rend, ded14);

    var preSemDiv = pre.devido, acresc = 0, aliqEf = 0, redutores = [];
    if (totDivBase > 0) {
      preSemDiv = devidoPre(rendSemDiv, ded14).devido;
      acresc = pre.devido - preSemDiv;
      aliqEf = acresc / totDivBase;
    }
    divBase.forEach(function (d) {
      if (d.aliqPj == null || isNaN(d.aliqPj)) {
        redutores.push({ pj: d.pj, valor: 0, calculado: false });
        if (pre.devido > 0) avisos.push(d.pj + ": alíquota efetiva da PJ não informada; redutor não calculado. Ela depende das demonstrações financeiras da empresa (art. 16-B, §§ 3º e 4º).");
        return;
      }
      var exc = d.aliqPj + aliqEf - d.limite;
      redutores.push({ pj: d.pj, valor: exc > 0 ? d.valor * exc : 0, calculado: true, excesso: exc, aliqPj: d.aliqPj, limite: d.limite });
    });
    var totRed = soma(redutores, "valor");
    var redAplic = Math.min(totRed, pre.devido);
    var devido = pre.devido - redAplic;
    var irrf6a = soma(divBase, "irrf");
    var resultado = devido - irrf6a;

    if (somaBruta > LIM_ENTRADA && rend <= LIM_ENTRADA)
      avisos.push("A soma de todos os rendimentos passa de R$ 600.000,00, mas o REND (com as exclusões do § 1º) não passa. A alíquota é zero; a forma de declarar depende da IN do IRPF 2027.");
    if (extR > 0)
      avisos.push("Rendimentos do exterior tratados como incluídos no REND, com o imposto da Lei 14.754 deduzido (inciso III). Ver Pontos em aberto 2, 3 e 5 de reference/irpfm.md.");
    if (varCambial > 0)
      avisos.push("Variação cambial positiva de dividendos de controlada incluída no REND, sem imposto a deduzir. É entendimento adotado: a base inclui os rendimentos isentos e a lista de exclusões não a menciona (art. 16-A, § 1º). A leitura contrária usa o art. 5º, § 12, da Lei 14.754.");
    if (bolsaG > 0)
      avisos.push("Ganhos em bolsa incluídos (exceção do inciso I). Se houver ganhos isentos de vendas até R$ 20 mil no mês, a inclusão é ponto em aberto (reference/irpfm.md).");
    if (divTrans.length)
      avisos.push("Dividendos de transição excluídos (inciso XII). Conferir aprovação até 31/12/2025 e o andamento das ADIs 7912 e 7914 no STF.");
    avisos.push("Cálculo sujeito à IN e ao programa do IRPF 2027, ainda não publicados.");

    return {
      somaBruta: somaBruta, sujeito: somaBruta > LIM_ENTRADA, rend: rend, rendSemDiv: rendSemDiv, comp: comp,
      excluidos: excluidos, totExcl: totExcl, totDivTrans: totDivTrans,
      aliq: pre.aliq, bruto: pre.bruto, ded: ded, devidoPre: pre.devido, preSemDiv: preSemDiv, acresc: acresc, aliqEf: aliqEf,
      redutores: redutores, totRed: totRed, redAplic: redAplic, devido: devido, irrf6a: irrf6a, resultado: resultado,
      divBase: divBase, avisos: avisos
    };
  }


  // Controle de versão. Quando a legislação mudar, publicar nova versão
  // e registrar no README (Histórico de versões).
  var VERSAO = {
    numero: "1.1",
    data: "28/11/2026",
    legislacao_conferida_em: "28/11/2026",
    fontes: [
      "Lei 9.250/1995, arts. 6º-A, 16-A e 16-B, com a redação da Lei 15.270/2025 (texto compilado do Planalto)",
      "Lei 9.249/1995, art. 10, com a redação da Lei 15.270/2025",
      "Lei 14.754/2023",
      "Perguntas e Respostas da Receita Federal sobre tributação de altas rendas, versão de 19/12/2025"
    ],
    pendentes: "IN, Perguntas e Respostas e programa do IRPF 2027, ainda não publicados"
  };

  return {
    VERSAO: VERSAO,
    LIMITE_ENTRADA: LIM_ENTRADA,
    LIMITE_ALIQUOTA_CHEIA: LIM_CHEIA,
    aliquota: aliquota,
    retencaoMensal: retencaoMensal,
    cents: cents,
    calcular: calcular
  };
});
