# Gamadensímetro · LAB-010 e Mod.002

A integração usa o livro `CUA_Mod.002-Gamadensimetros.xlsx` e o boletim `CONTROLO DE COMPACTAÇÃO COM GAMADENSÍMETRO.pdf` como referências. O procedimento interno é **INF.INT-PO-HSE&Q.LAB-010**, revisão 00 de 2 de fevereiro de 2023, com referência a **TMH 1 A10(b)** e ao manual do equipamento.

| Origem | Integração |
| --- | --- |
| **Dados** | Cabeçalho da folha, data, obra, material, local, camada e registos diários. Cada ponto tem número de ensaio, PK, faixa, distância, amostra de referência, baridade seca máxima, teor ótimo, profundidade, teor em água e grau de compactação. |
| **Troxler** | O boletim reúne os pontos da folha, calcula as baridades seca e húmida e emite até 18 pontos por página. O PDF de origem está em Letter paisagem. A aplicação mantém a organização dos seus blocos em A4 paisagem, com os dados institucionais, o QR e a numeração de páginas. |
| **Resumo Mensal** | Consulta as fichas aprovadas por mês e, opcionalmente, por obra. As linhas vêm dos registos locais. A consulta evita as referências deslocadas que produziam erros no resumo da planilha. |

## Confronto dos cálculos

A coluna N de **Troxler** calcula a baridade seca em g/cm³. A expressão de N14 é `P14*H14/100`. A coluna K calcula a baridade húmida em g/cm³. A expressão de K14 é `N14*(100+M14)/100`. O grau de compactação (P) e o teor em água (M) são leituras registadas nas colunas L e K de **Dados**.

| Ponto | Baridade seca máxima (g/cm³) | Água (%) | Compactação (%) | Baridade seca (g/cm³) | Baridade húmida (g/cm³) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 82 | 2,398 | 4,7 | 99 | 2,374020 | 2,485598940 |
| 83 | 2,398 | 4,9 | 100,8 | 2,417184 | 2,535626016 |
| 84 | 2,398 | 4,1 | 102,6 | 2,460348 | 2,561222268 |

Os testes comparam os valores antes do arredondamento. O boletim mostra três casas decimais para as baridades. Um grau acima de 100% é aceite como leitura e pode ser avaliado pelo critério da obra. É possível definir um critério comum a todos os pontos e um critério específico por posição na ficha.

## Utilização

1. Abra **Ensaios → Gamadensímetro → Nova ficha** e selecione a amostra. Solo e Tout-venant incluem o método na lista recomendada.
2. Registe o cabeçalho e os pontos. Ao adicionar um ponto, a amostra de referência, a baridade seca máxima, o teor ótimo e a profundidade podem ser reaproveitados do ponto anterior e editados.
3. Submeta para revisão e emita a ficha. A marca e a série da instrumentação são campos opcionais do boletim. O cadastro e as validades ficam em **Equipamentos**. O módulo regista as contagens como dados informativos. O cálculo começa nas leituras confirmadas de teor em água e grau de compactação.
4. Use **Resumo mensal** para exportar fichas aprovadas em PDF ou Excel. Os anexos serviram como referência e os dados históricos continuam nos ficheiros de origem.
