# Análise dos modelos laboratoriais

Foram lidas as estruturas Open XML das duas pastas, incluindo células, fórmulas partilhadas, resultados em cache, tabelas auxiliares, folhas ocultas e áreas de impressão. Os anexos servem de referência documental. A macro do modelo de agregados e os objetos incorporados permaneceram inativos. A aplicação não inclui os anexos nem os dados de pessoas e obras encontrados neles.

| Modelo | Folhas | Células com fórmula | Áreas de impressão | Erros gravados |
| --- | ---: | ---: | ---: | ---: |
| BD Amost. Agregados MCIR Novo.xltm | 28 | 7 766 | 23 | 759 |
| BD.Betum. Rodrisol Novo.xltx | 15 | 1 973 | 13 | 1 708 |

Erros em cache incluem consultas a amostras em branco, divisões por zero e referências quebradas. A contagem descreve o estado do ficheiro, incluindo folhas de apoio. Um valor em cache sozinho não confirma uma fórmula.

## Mapa dos métodos

| Folhas | Métodos e resultados a registar |
| --- | --- |
| AG.Agreg, AG.Grafíco, AGbetoes, AgGrafbetoes, Agranulo, AgGraf | Granulometria seca, lavada, para betão e de mistura betuminosa. Pesagens em g, retidos e passados acumulados, fundo, perdas de lavagem, curvas e módulo de finura nos betões. |
| Conv ag | Conversão de massas retidas da fração que passa no peneiro n.º 4, proporcional à relação entre massa total dessa fração e massa ensaiada. |
| e.a., VB, TH | Equivalente de areia por alturas em mm, azul de metileno a partir do volume e da massa de finos e água natural pela massa de água sobre a massa seca. |
| IA-LAM, LA | Alongamento e lamelação por fração retida e pesada. Desgaste Los Angeles pela perda de massa, com registo da composição granulométrica. |
| pe, baridades | Massa volúmica e absorção de grossos por pesagem imersa e de finos por picnómetro. Baridade solta e compactada por volume do recipiente. |
| compac.AGREG, comGraf | Água e baridade húmida/seca por ponto, curva de compactação, máximo, correção de grossos e série de energia variável. |
| BALASTRO | Granulometria, forma, limpeza e homogeneidade pela massa de cada fração analisada. |
| IVmedições, IVolum | Diâmetros em mm, volume de esferas equivalentes em cm³ e relação entre volume deslocado e volume equivalente por fração. |
| adesividadebetume-inerte | Massa de ligante pela superfície específica ponderada, com observações e classificação da superfície exposta. |
| fragment, degra | Curvas antes e após, D10 interpolado e coeficiente antes/depois conforme as fichas de método do Cerema. |
| Inceneração | Teor de ligante, teor sobre inerte e média de provetes. Campos explícitos para correção de ignição e obtenção da massa seca. |
| PicVacuo, PicVacuo2 | Baridade máxima teórica por picnómetro cheio ou pesagem submersa, com correção de volume e densidade da água. |
| MARSHALL, irc | Baridade dos provetes, porosidade, volume de ligante, vazios, saturação, estabilidade corrigida, deformação e resistência conservada por grupos. |
| BarMistBetCompactada, CAROTES | Baridade de mistura compactada por pesagens hidrostáticas e compactação de carotes face à baridade de referência da produção. |
| CANTABRO | Cantabro seco e húmido, incluindo correção da massa condicionada, baridade geométrica e porosidade. |
| Valores, betuminosos | Contém uma área rotulada “centrifugação”, com pesagens. A ficha de saída associa as primeiras pesagens à ignição e não demonstra existir um método autónomo de centrifugação. O registo pode ser parametrizado após confirmação técnica. |
| capa, resumo, Certificado, semana, Resumo Geral, clientes, FUSOS, Folha1, Valores | Identificação da obra/cliente, seleção de ensaios, origem e data de colheita, boletins, mapas periódicos e configuração. Os fusos e limites históricos devem ser aprovados para o projeto a que se aplicam. |

## Divergências que afetam a emissão

- O cabeçalho dos picnómetros cita ASTM D 2042, enquanto a capa cita D 2041. `PicVacuo!F23` subtrai a correção da tabela sem escala e `PicVacuo2!F23` subtrai a correção proporcional. A aplicação pede a correção aprovada já em gramas ou a sua base de 6 000 g, com versão de método.
- A baridade dos agregados calcula volume multiplicando pela densidade da água e escreve kg/cm³ junto ao resultado. O cálculo dimensional em SI divide a massa da água pela sua densidade e apresenta kg/m³. A fórmula da ficha fica identificada como divergência.
- A altura corrigida do Marshall requer um fator da tabela aprovada. Há valores de espessura duplicados/ausentes ou quebras na tabela histórica. Na conversão da carga usa-se kN e pode consultar-se também o equivalente físico em kgf.
- Nos carotes, as primeiras colunas de baridade aplicam isoladamente o fator à massa; outras aplicam também a massa volúmica da água. A equação usada e o fator de referência precisam de aprovação.
- A ficha de azul exibe caulinite, mas F21 calcula somente F20/F16. A concentração e o branco precisam de registo explícito. O cálculo volumétrico de ligante Marshall espera que o teor em percentagem seja convertido corretamente em fração.
- A folha de compactação recebe a baridade máxima e o teor ótimo de `Valores` (linhas 184/185), sem fórmula de determinação. É possível registar o pico determinado pelo técnico ou usar a estimativa quadrática rotulada no software.
- O índice de lamelação/alongamento usa limiares diferentes numa célula, arredonda algumas frações antes da seleção e usa somas de todos os provetes no numerador. A implementação aplica o limiar indicado na legenda e usa a mesma seleção em numerador e denominador.
- As fichas de equivalente de areia, Los Angeles e Cantabro húmido trazem divergências de ano ou referência.
- As folhas de fragmentabilidade e degradabilidade saltam linhas em várias fórmulas de interpolação. A aplicação interpola entre pontos adjacentes e calcula D10 inicial dividido pelo D10 final. [Cerema, fichas de fragmentabilidade e degradabilidade](https://doc.cerema.fr/digitalCollection/DigitalCollectionAttachmentDownloadHandler.ashx?documentId=583493&parentDocumentId=14020&skipCopyright=true&skipWatermark=true#page=14).

## Modelo de saída e melhorias

O boletim A4 acompanha a sequência das fichas de origem. Cabeçalho com obra, cliente, material e amostra, seguido por dados brutos, cálculos, resultados, observações e vistos. O relatório completo agrega ensaios de uma amostra e congela as versões aprovadas. As melhorias incluem conferência de balanço de massa, vínculo com equipamento/calibração, regras por cliente/material, revisão técnica, pesquisa global e QR para reencontrar registos no dispositivo.

O ficheiro [fusos-historicos.csv](fusos-historicos.csv) transcreve 120 linhas de limites históricos das duas folhas FUSOS. As designações de peneiro são as do arquivo. Uma célula vazia indica ausência de limite naquele lado. A tabela preserva limites zero e valores de perfis parciais, para conferência antes de os configurar em Qualidade.

Fontes públicas de escopo para revisão técnica [ASTM D2041/D2041M](https://store.astm.org/standards/d2041), [ASTM D6307](https://store.astm.org/d6307-19.html), [ASTM D2726](https://store.astm.org/standards/d2726), [ISO/IEC 17025](https://www.iso.org/standard/17025).
