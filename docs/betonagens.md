# Controlo de betonagens

O módulo integra as quatro folhas de `Banco Dados - Controlo de Betonagens.xlsx` e as quatro referências PDF fornecidas. O livro e os PDFs serviram de modelo e de evidência de comparação. O histórico permanece nos ficheiros de origem.

| Documento | Integração |
| --- | --- |
| **Dados betão** e **CONT. BET** | Uma ficha de amostra guarda o cabeçalho da betonagem e os cubos. O Mod.004 sai em A4 paisagem, com dados institucionais, QR e assinaturas de execução e revisão do arquivo. |
| **Controlo de rebentamento** | Agenda de cubos por data prevista, obra e estado. O filtro pode incluir os cubos com registo de rotura. Exportável em A4 retrato ou Excel. |
| **Conformidade** | Mod.078 em A4 paisagem ou Excel, com os registos utilizados, resultados, coeficientes, limites e decisão de cada regra. |
| **Resumo QASS** | Mapa em A4 retrato ou Excel, agrupado por betonagem, idade prevista e série. Separa a data prevista da data real e mostra a progressão dos cubos ensaiados. O PDF de origem usa linhas repetidas com significados distintos para a coluna Data. |

## Registar e acompanhar

Em **Ensaios → Betonagens → Nova betonagem**, selecione uma amostra. O material **Betão** oferece este método e os ensaios individuais do catálogo. Registe colheita, tipo de betão, estrutura, elemento e cubos. A hora, a temperatura ambiente, o abatimento e o volume são opcionais. Confirme a área carregada de cada cubo. A adição de um cubo reaproveita a idade, a série e a área da linha anterior.

A data prevista soma a idade nominal à data da colheita. Registe a data real, a carga em kN e o peso em kg de cada rotura. Guarde a ficha como rascunho enquanto existirem cubos pendentes. A conclusão permite a revisão e emissão através do procedimento do catálogo. O inventário e as validades de calibração são tratados em **Equipamentos**.

## Comparação com os anexos

- A resistência é calculada por `1000 × carga em kN / área em mm²` e guardada sem arredondamento. As células P5–P7 do livro produzem 25,071111, 32,804444 e 32,133333 MPa, respetivamente. O cabeçalho dos PDFs menciona 0,5 MPa, mas os valores de exemplo mantêm duas casas decimais. A app apresenta duas casas na ficha e mantém a precisão no arquivo e no Excel.
- O livro identifica o abatimento em **cm**, enquanto o Mod.004 imprime **mm**. A app exige uma unidade para o valor lançado e converte 16 cm em 160 mm. O cabeçalho de peso indica kg, apesar de algumas linhas conterem valores como 7 911. Confirme a unidade da leitura antes do lançamento.
- A ficha apresenta a média dos cubos de cada série completa com a mesma idade real. A data em L5 da folha de dados corresponde a dois dias decorridos, enquanto a idade indicada é de três dias. A app mantém as duas idades e assinala a diferença. Os limites por idade nominal são aplicados aos ensaios com a idade real correspondente.
- A planilha inclui pesquisas que devolvem `#N/A` e o PDF Mod.078 contém `#REF!` e estatísticas formatadas como datas. A aplicação consulta os registos locais e mantém as estatísticas numéricas.

## Avaliar a resistência aos 28 dias

Escolha **Conformidade**, a obra, a classe, o período de colheita e a resistência característica **cúbica** em MPa. O mapa considera fichas aprovadas com cubos que atingiram 28 dias reais. A base predefinida usa o primeiro cubo a 28 dias registado de cada betonagem para reproduzir a coluna L do formulário. Pode selecionar a média dos cubos elegíveis por betonagem. O relatório identifica qual base foi usada.

O Mod.078 calcula média, mínimo e desvio padrão amostral. Usa as regras do livro, `média ≥ fck + λ × s` e `mínimo ≥ fck − K` para E 266, e `média ≥ fck + ΔA` e `mínimo ≥ fck − ΔB` para SATCC. Os coeficientes são aplicados apenas entre 6 e 15 amostras para E 266 e entre 3 e 15 para SATCC. Para 15 amostras e fck de 37 MPa, os limites mínimos do anexo são 33 e 31,2 MPa.

O cabeçalho do PDF de referência menciona SATCC 7505, mas a tabela e a documentação SATCC fornecida indicam **7205**, tabela 7205/5, página impressa 7200-5. Os coeficientes e a designação E 266 são preservados do modelo interno, incluindo λ de 1,37 para seis amostras. O responsável confirma a edição, a amostragem e os critérios do contrato antes de usar o mapa para aceitação da obra.
