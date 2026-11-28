// Testes da calculadora do IRPFM.
// Autor: Henrique Paslar Godinho da Silveira
// Rodar com: node --test
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const IRPFM = require("../irpfm.js");

const c = IRPFM.cents;

test("alíquota: zero até R$ 600 mil, fórmula no meio, 10% a partir de R$ 1,2 milhão", () => {
  assert.equal(IRPFM.aliquota(600000), 0);
  assert.equal(c(IRPFM.aliquota(900000) * 100), 5);
  assert.equal(IRPFM.aliquota(1200000), 0.1);
  assert.equal(IRPFM.aliquota(5000000), 0.1);
});

test("retenção do art. 6º-A só acima de R$ 50 mil no mês, sobre o total", () => {
  assert.equal(IRPFM.retencaoMensal(50000), 0);
  assert.equal(IRPFM.retencaoMensal(50000.01), 5000);
  assert.equal(IRPFM.retencaoMensal(60000), 6000);
});

test("REND até R$ 600 mil não gera IRPFM", () => {
  const r = IRPFM.calcular({ rendimentos_tributaveis_ajuste: 600000, irpf_devido_ajuste: 150000 });
  assert.equal(r.aliq, 0);
  assert.equal(c(r.resultado), 0);
});

test("R$ 900 mil de dividendos sem retenção mensal: 5% menos o IRPF do ajuste", () => {
  const r = IRPFM.calcular({
    irpf_devido_ajuste: 10000,
    dividendos: [{ pj: "PJ fictícia", valor: 900000 }]
  });
  assert.equal(c(r.bruto), 45000);
  assert.equal(c(r.devido), 35000);
  assert.equal(c(r.resultado), 35000);
});

test("redutor limitado ao devido e IRRF devolvido no ajuste", () => {
  const r = IRPFM.calcular({
    dividendos: [{ pj: "PJ fictícia", valores_mensais: Array(12).fill(100000), aliquota_efetiva_pj: 0.34 }]
  });
  assert.equal(c(r.devidoPre), 120000);
  assert.equal(c(r.redAplic), 120000);
  assert.equal(c(r.devido), 0);
  assert.equal(c(r.resultado), -120000);
});

test("dividendos da transição ficam fora do REND", () => {
  const r = IRPFM.calcular({
    rendimentos_tributaveis_ajuste: 500000,
    dividendos: [{ pj: "PJ fictícia", valor: 1000000, transicao_2025: true }]
  });
  assert.equal(r.rend, 500000);
  assert.equal(r.somaBruta, 1500000);
  assert.equal(r.aliq, 0);
});

test("variação cambial positiva do dividendo de controlada entra no REND sem dedução", () => {
  const base = { dividendos: [{ pj: "Indústria Fictícia", valor: 1200000, irrf_retido: 120000, aliquota_efetiva_pj: 0.20 }] };
  assert.equal(c(IRPFM.calcular(base).resultado), 0);
  const r = IRPFM.calcular({ ...base, variacao_cambial_dividendos_controlada: 200000 });
  assert.equal(c(r.rend), 1400000);
  assert.equal(c(r.ded.III), 0);
  assert.equal(c(r.bruto), 140000);
  assert.equal(c(r.resultado), 20000);
  assert.ok(r.avisos.some((a) => a.includes("art. 5º, § 12")));
});

// Resultados conferidos com scripts/irpfm.py (repositório IRPF2027-PRIV).
const ESPERADO = {
  "caso-01-medica-socia.json": { rend: 1020000, devido: 15253.78, redutor: 0, resultado: -56746.22 },
  "caso-02a-holding-dividendos-via-holding.json": { rend: 2040000, devido: 149000, redutor: 0, resultado: -31000 },
  "caso-02b-holding-dividendos-direto.json": { rend: 2040000, devido: 0, redutor: 149000, resultado: -180000 },
  "caso-03-retorno-ao-brasil.json": { rend: 500000, devido: 0, redutor: 0, resultado: 0 },
  "caso-04-offshore-familiar.json": { rend: 1920000, devido: 0, redutor: 0, resultado: 0 },
  "caso-05-espolio.json": { rend: 720000, devido: 0, redutor: 0, resultado: -60000 }
};

for (const [arquivo, esp] of Object.entries(ESPERADO)) {
  test("caso fictício " + arquivo, () => {
    const e = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "casos", arquivo), "utf8"));
    const r = IRPFM.calcular(e);
    assert.equal(c(r.rend), esp.rend);
    assert.equal(c(r.devido), esp.devido);
    assert.equal(c(r.redAplic), esp.redutor);
    assert.equal(c(r.resultado), esp.resultado);
  });
}
