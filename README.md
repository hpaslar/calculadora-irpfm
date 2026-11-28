# Calculadora do IRPF mínimo (IRPFM)

**Autor:** Henrique Paslar Godinho da Silveira, advogado tributarista.

Calculadora da tributação mínima da pessoa física (IRPFM), que vale a partir da declaração de 2027 (ano calendário 2026). Base legal: Lei 9.250/1995, arts. 6º-A, 16-A e 16-B, com a redação da Lei 15.270/2025.

Repositório privado. Só casos fictícios; nenhum dado real de cliente entra aqui.

## O que ela faz

1. Recebe o IRPF devido no ajuste e os rendimentos por categoria: tributáveis, atividade rural, tributação exclusiva, exterior (Lei 14.754/2023), bolsa, outros definitivos, isentos que entram na base e exclusões do art. 16-A, § 1º.
2. Para cada fonte pagadora de dividendos, aceita valor mês a mês ou total do ano, calcula o IRRF de 10% nos meses acima de R$ 50.000,00 (art. 6º-A), separa os lucros da transição (inciso XII) e calcula o redutor do art. 16-B com a alíquota efetiva da PJ e o limite de 34%, 40% ou 45%.
3. Mostra o resultado a pagar ou a restituir, a memória de cálculo com o artigo de cada etapa e os avisos.
4. Exporta e importa a entrada em JSON no mesmo formato do `scripts/irpfm.py` do repositório IRPF2027-PRIV.

As contas rodam no navegador. Nada é enviado para fora.

## Como usar

Abra o `index.html` no navegador. Ele carrega o `irpfm.js`, que precisa estar na mesma pasta.

## Testes

Precisa de Node 18 ou mais novo.

```bash
node --test
```

Os testes conferem as faixas de alíquota, a retenção mensal, o redutor, a transição e os seis casos fictícios da pasta `casos/`, com os mesmos resultados do `scripts/irpfm.py`.

## Estrutura

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Página da calculadora |
| `irpfm.js` | Cálculo, usado pela página e pelos testes |
| `casos/` | Casos fictícios em JSON (cópia de `casos-ficticios/` do IRPF2027-PRIV) |
| `test/irpfm.test.js` | Testes |

## Interpretações adotadas

Iguais às do `scripts/irpfm.py` e descritas em `reference/irpfm.md` do IRPF2027-PRIV, em Pontos em aberto:

1. O acréscimo de imposto causado pelos dividendos, usado no redutor, é medido depois das deduções I a IV do art. 16-A, § 3º.
2. Os rendimentos do exterior da Lei 14.754/2023 entram no REND, e o imposto apurado sobre eles é deduzido (art. 16-A, § 3º, III).
3. O redutor é aplicado só até o valor devido, por causa do piso zero do art. 16-A, § 4º.

## Avisos

1. A IN, o Perguntas e Respostas e o programa do IRPF 2027 ainda não foram publicados. A forma de declarar o IRPFM e o redutor depende deles.
2. Há ações no STF contra a Lei 15.270/2025 (ADIs 7912, 7914, 7917, 7933, 7934 e 7954).
3. A calculadora é um apoio. Ela não substitui o programa oficial da Receita nem a análise de advogado tributarista.

## Relação com o IRPF2027-PRIV

O cálculo reproduz o `scripts/irpfm.py`, que é a referência. Se uma regra mudar lá, mude aqui também e rode os testes dos dois repositórios.

## Licença

MIT. Ver `LICENSE`.
