# Caracterização de Tout-venant ABGE

O Estrato 1.4 usa as 17 folhas do livro e os 14 PDFs fornecidos como referência técnica. Foram extraídas fórmulas, valores guardados e estrutura. As macros e o histórico de clientes e amostras ficam no ficheiro de origem.

Em **Amostras → Tout-venant → Dados S. · ABGE**, preencha a identificação e as leituras de cada ensaio. A página abre os rascunhos da mesma amostra e mostra os resultados. Quando disponíveis, os resultados da granulometria, Proctor e massa volúmica preenchem os campos vazios da correção e do CBR. O técnico pode conferir e registar o valor efetivamente utilizado.

| Folha | Aplicação no Estrato |
| --- | --- |
| Dados S. | Entrada central, identificação e estado dos ensaios. |
| ident, Resumo, resumo amostras solos | Identificação, relatório da amostra e mapa ABGE em paisagem. |
| A.G. | Perdas, fundo, retidos, passados, módulo granular e curva. |
| EA | L1, L2, resultados individuais e média. |
| Limites | Cálculo de LL, LP e IP, opção não plástica e retração registada após conferência. |
| I Lam / I Alon | Massas por fração, índices e validação da massa selecionada. |
| Proctor, Grau3 e Grau4 | Baridade seca, água por determinação e interpolação com quatro ou cinco pontos. |
| P Esp.>4 | Tabela K, massas volúmicas impermeável, seca, saturada e absorção. |
| correcção (2) | Fator tabelado, correção de baridade e teor ótimo e vazios quando há leituras complementares. |
| CBR PrensaVJT | Moldes, cápsulas, embebição, baridades, compactação, expansão, curva carga–penetração e CBR por molde. |
| L.A. / ACV (2) | Percentagens a partir das massas registadas. |

## Comparação e divergências

- Os testes de ABGE confrontam os resultados guardados e as fórmulas dos impressos. O módulo granular de Dados S.!D27 é 2,44852127705911. A folha Grau3 dá aproximadamente 1 047,9445 kg/m³ e 8,10547%. A folha de correção em O32/O35 dá 1 389,2412 kg/m³ e 4,66595%.
- Dados S. contém referências quebradas no LL médio, na ligação à tabela K, nos dados de moldes, nas correções e nos resultados de vários ensaios. A ficha usa as expressões e as tabelas válidas nas folhas correspondentes. A classificação, a retração e as cargas corrigidas permanecem sujeitas a conferência e introdução pelo técnico. Os limiares contratuais são configurados em **Qualidade → Limites**.
- As malhas diferem entre Dados S. e A.G., incluindo 4,75/4,76 mm e 2,00/2,36 mm. O editor usa a série de Dados S. e avisa quando a soma de massa se afasta mais de um ponto percentual de 100%.
- A lamelação usa as frações com mais de 5% da massa inicial e preserva a verificação da massa selecionada. O histórico contém ramos manuais com ligações quebradas. A interpolação de Proctor procura o máximo dentro da faixa medida. A ficha CBR permite registar as cargas corrigidas quando o técnico as determinar.

## Empresa e impressão

**Empresa** guarda identificação, contactos, licença, número de laboratório e imagens institucionais. Os dados aparecem nas novas emissões. O arquivo mantém o PDF e os dados da emissão original. A imagem da assinatura é uma representação gráfica. A verificação criptográfica usa a chave interna do Estrato.

Os PDFs fornecidos estão em Carta. A adaptação para A4 preserva a identidade dos formulários, com título verde-azulado, logótipo à direita, identificação sublinhada, grelhas, observações em caixa, vistos em duas colunas e paginação no rodapé. O mapa de amostras segue o formato em paisagem.
