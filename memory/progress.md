---
project_name: "Lab-Tests-"
current_phase: 2
last_updated: "2026-12-06T07:00:08Z"
milestones:
  - id: "phase-1"
    title: "Phase 1: Foundation & Scaffolding"
    status: "DONE"
    tasks:
      - id: "t001"
        text: "Project initialization and repository setup"
        done: true
      - id: "t002"
        text: "Core architecture documentation"
        done: true
      - id: "t003"
        text: "Development environment configuration"
        done: true
  - id: "phase-2"
    title: "Estrato LIMS e homologação laboratorial"
    status: "IN_PROGRESS"
    tasks:
      - id: "t004"
        text: "Análise Open XML e inventário de métodos"
        done: true
      - id: "t005"
        text: "Motor de cálculo, SQLite, interface, ficheiros A4 e distribuição nativa"
        done: true
      - id: "t006"
        text: "Homologação dos métodos, limites e resultados com ensaios de referência do laboratório"
        done: false
      - id: "t007"
        text: "Integrar as referências do Programa Qualidade LAB_5 e as fichas conciliadas"
        done: true
---

# Lab-Tests- — Progress Log

## Phase 1: Foundation & Scaffolding
- [x] Project initialization and repository setup
- [x] Core architecture documentation
- [x] Development environment configuration

## Technical Decisions Log

- Os modelos Excel foram lidos como dados. Foram documentadas 43 folhas, 28 fichas calculáveis e 120 linhas de fusos históricos. A zona “centrifugação” só demonstra pesagens associadas à ignição e requer confirmação para um método autónomo.
- Windows x64 e Android foram compilados com as dependências locais e estão em `dist/`. O APK usa assinatura local v2/v3. O Windows portátil inclui DLLs, inventário de fusos e análise.
- Cinco testes do motor passaram. Cobrem o catálogo completo, um confronto com a conversão gravada no modelo, o cálculo FR, leituras inválidas e decisões de conformidade.
- O teste de fluxo em Edge e no Windows WebView2 conferiu amostra, revisão, dois documentos assinados, QR, papel A4, XLSX, cópia cifrada, reabertura e auditoria. A execução Windows confirmou a base cifrada em repouso e a existência de uma cópia diária. Os exemplos exportados contêm dados fictícios.
- O catálogo exige aprovação local da edição do método e dos critérios aplicáveis. O QR confirma a assinatura interna do boletim no arquivo LIMS. A troca entre instalações usa cópia portátil.

## Ocorrências e recuperação

- O sandbox devolveu `EACCES` no acesso ao npm e à JVM instalada. A obtenção de versões fixas e a compilação foram aprovadas e concluídas. O QR Code Generator traz a indicação MIT no cabeçalho, pelo que a compilação inclui o texto da licença em vez de procurar um ficheiro ausente no pacote.
- O teste Windows observava a gravação antes de a interface fechar o formulário e ficava pendurado numa atualização via CDP. Foi ajustado para aguardar o novo ecrã e solicitar a reabertura pelo documento. O teste final passou.
- O Pixel Launcher e o System UI do primeiro emulador atrasaram a inspeção. Com o emulador mais leve, o WebView expôs `ERR_HTTP_RESPONSE_CODE_FAILURE`. O aapt2 no Windows tinha guardado as entradas de asset com separadores Windows. O build passou a inseri-las pelo JDK e confirma os caminhos do HTML e do WASM antes de assinar.
- O APK corrigido instalou, abriu o ecrã de configuração, criou uma conta fictícia e mostrou o painel em modo avião. Após fechar e reiniciar, mostrou o login da instalação existente, confirmando que encontrou a base guardada. A emissão A4 foi verificada de ponta a ponta no Windows.

## Programa Qualidade LAB_5 · versão 1.1.0

- Foram inventariados 70 procedimentos publicados em revisão 00 de 2023-02-02. Foram conciliados os impressos e os cálculos de 55 fichas digitais, abrangendo 49 procedimentos. A matriz distingue as outras 21 referências documentais. SATCC Série 4200, p. 4200-9 foi conferida para os carotes do Mod.057.
- A interface inclui o catálogo pesquisável. Os boletins e o Excel registam a referência, a revisão do PO e o impresso. Métodos novos e históricos usam IDs distintos. A versão normativa externa, a evidência e o limite contratual continuam a exigir aprovação da instalação.
- A DLL PDFium do visualizador local não expôs `FPDF_InitLibrary`. Foi usado PDF.js 4.10.38 local para obter texto dos documentos e conferir os PDFs gerados. TMH 1 A–E chegaram como digitalizações sem texto pesquisável. As divergências das fontes, incluindo o azul de metileno, constam da análise.
- Foram verificados 55 vetores LAB_5, os casos de regressão dos 28 métodos anteriores e a rejeição de leituras incoerentes. O fluxo Windows passou com a definição LAB_5 e o fluxo Edge passou com uma definição histórica. Os PDFs A4 e o XLSX de exemplo confirmaram o código LAB-005 e Mod.050. Foram gerados o ZIP Windows e o APK 1.1.0, verificado por assinatura v2/v3.

- O APK 1.1.0 (versionCode 2) instalou no emulador e apresentou o ecrã de configuração em modo avião após a conclusão do arranque do sistema.

## Seleção de ensaios por material · versão 1.2.0

- A receção inclui Tout-venant. O seletor mostra recomendações para o material ativo e permite abrir todas as fichas digitais. A abertura direta a partir do catálogo preserva o método escolhido. Materiais sem recomendações mostram o catálogo completo.
- Os nove testes automatizados passaram. O fluxo Edge passou com Los Angeles na lista recomendada de Agregado. O teste Windows inicialmente terminou em `Tempo excedido: method:lab5-la` porque o botão no Programa LAB_5 estava no documento que o seletor substituiu. O teste passou a regressar ao catálogo após fechar o seletor.
- O executável Windows e o APK 1.2.0 (versionCode 3) foram gerados. A assinatura do APK foi confirmada pelos esquemas v2 e v3.
- O fluxo Windows confirmou a seleção de Tout-venant, a troca para Solo, a abertura de Los Angeles pelo catálogo completo e a associação final à amostra Solo. A ficha aprovada calculou 23% no cenário de teste e foi exportada em A4 e Excel.
- A reabertura da base de teste excedeu 12 segundos enquanto o emulador estava ativo. Após encerrar o emulador e dar até 45 segundos para o login, o teste Windows passou integralmente. O APK contém o seletor e o SQLite local. O emulador ficou em arranque e foi encerrado sem instalar esta edição.

## Revisão do Estrato LIMS · 2026-12-06

- Os nove testes unitários e o fluxo Windows LAB_5 passaram numa base isolada. A extração de texto confirmou A4, código LAB-005 e dados brutos na ficha. O APK 1.2.0 foi inspecionado como pacote.
- A base fictícia confirmou que um código de métrica digitado incorretamente pode ser ativado e deixar o resultado sem critério, que os critérios não distinguem obras do mesmo cliente e material e que Los Angeles pode ser aprovado sem equipamento associado pela conta que executou o ensaio.
- A revisão identificou a regeneração de boletins a partir do catálogo ativo, a gravação integral da base e a falta de separação entre cópia diária do dispositivo e recuperação portátil regular como prioridades de evolução. A matriz tem 55 fichas LAB_5 para 49 procedimentos, 21 referências documentais e 28 fichas históricas adicionais.
- O primeiro diagnóstico isolado devolveu `MODULE_NOT_FOUND` ao executar o módulo de cálculos diretamente num contexto VM. Carregar o motor através da entrada CommonJS do repositório e reservar a VM para o armazenamento permitiu concluir as verificações.

## Evolução operacional · versão 1.3.0

- Retirado o equipamento da ficha e das validações de submissão e revisão. Os registos assinados anteriores são preservados. O inventário controla locais, calibração, verificação, certificados, estado de aprovação e antecedência configurável.
- Acrescentadas obras, plano por material, critérios por obra e métricas controladas. A ficha regista fração e preparação, guarda rascunho automaticamente e permite comparação com referência. O painel inclui estado das tarefas e filtros por obra e período.
- Emissão com PDF original verificado pelo arquivo, retificação, QR offline, cópia portátil com pré-verificação e transporte em blocos de 1 MiB no Windows e 256 KiB no Android. A base versão 2 mantém leitura da versão anterior.
- LAB-008 passou a calcular o índice de grupo e registar as classes verificadas. LAB-009 usa o balanço do Mod.005. LAB-048 continua documental pela divergência entre as expressões e unidades da origem. São 57 fichas LAB_5 para 51 procedimentos.
- A primeira leitura do índice PDF tentou tratar `pages` e `extracted` como o texto, mas são contagens. Os três PDFs foram lidos diretamente localmente com PDF.js. A construção do seletor de métricas detectou grupos com máximo variável. Os códigos por linha passaram a ser reconhecidos pelo padrão de cada método e confrontados com os resultados dos vetores.
- O fluxo Edge passou. Uma execução Windows excedeu a espera entre o registo SQLite e a atualização do diálogo. O teste aguarda o ecrã de detalhe e recolhe o erro do formulário se persistir.
- O Windows expôs o erro de substituição 1175. A gravação passou a sincronizar o ficheiro pendente, renomeá-lo no mesmo diretório com MoveFileEx e repetir em caso de bloqueio transitório. A simulação de volume passou com cópia portátil de 53 MiB, verificação e restauração. A migração de uma base cifrada anterior reteve dois boletins e validou a assinatura.
- O teste de extração do PDF encontrou símbolos matemáticos incorretos com Helvetica padrão. A incorporação de Liberation Sans restaurou o sinal menos original; o PDF final foi verificado em A4 com referência LAB-005, preparação e dados brutos. Os nove testes de cálculo passaram e o fluxo final Windows passou com retificação, QR, XLSX e reabertura.
- O APK 1.3.0 (código 4) contém os recursos finais e passou pelas assinaturas v2/v3. A primeira verificação avulsa encontrou Java ausente do PATH. A execução direta do JDK do Android Studio confirmou as assinaturas. O descodificador de QR foi exercitado com etiqueta de amostra gerada offline. A câmara e a recuperação no dispositivo Android não foram validadas em equipamento físico.

## Caracterização ABGE e identidade institucional · versão 1.4.0

- Foram inspecionadas 17 folhas, incluindo as duas tabelas ocultas do Proctor, e 14 PDFs. A descoberta do Canvas em PDF.js devolveu `MODULE_NOT_FOUND`. Uma fábrica explícita permitiu renderizar as 14 páginas localmente.
- As 11 fichas ABGE foram integradas com Dados S., identificação e resumo. Os testes confrontam valores guardados e expressões em domínios válidos. O livro contém referências quebradas, malhas divergentes e leituras manuais. Os limites destas verificações constam de `docs/abge.md`.
- Empresa edita identidade, licença, contactos, logótipo, imagem da assinatura e carimbo com gravação local e pré-visualização. A emissão congela os dados.
- O primeiro teste Windows esperava uma coluna `id` na tabela de PDFs, cuja chave é `report`. Corrigida a consulta e confirmada a emissão. A primeira revisão visual revelou cabeçalhos de tabela com preenchimento escuro. A cor passou a ser aplicada em cada célula, e a identificação foi compactada para a primeira página do formulário.
- Os 12 testes unitários e os fluxos LAB_5 no Edge e Dados S. no Windows passaram. O APK foi compilado e verificado pelos esquemas v2/v3.

## Gamadensímetro · versão 1.5.0

- Lidas as folhas Dados, Troxler e Resumo Mensal e inspecionado o PDF de referência. LAB-010 e Mod.002 incluem o registo de folha com vários pontos, cálculo das baridades, critérios por ponto e resumo de fichas aprovadas por mês e por obra. O resumo consulta os registos em vez das referências deslocadas da planilha.
- A app reaproveita os campos de referência do ponto anterior. As contagens ficam informativas, e a identificação opcional do instrumento no boletim é independente de Equipamentos. Os anexos não foram importados como histórico.
- O primeiro teste Windows excedeu a espera pelo seletor `trial-sample`, que não existe no fluxo. O teste passou a selecionar a amostra e o método pelo formulário efetivo. O primeiro Edge em sandbox devolveu `Target crashed`, e o teste local autorizado concluiu. PDF.js devolveu `Path2D is not defined` na renderização, resolvido com os tipos da implementação de Canvas já instalada.
- Passaram 13 testes e os fluxos Mod.002 em Windows e Edge e ABGE no Edge. Os três pontos coincidiram com a origem antes do arredondamento. Confirmados visualmente o boletim A4 paisagem e, por extração, o resumo e a divisão de 19 pontos em duas páginas. Windows 1.5.0.0 e APK 1.5.0 (código 6) compilados, com verificação do APK v2/v3. Execução e impressão no Android físico continuam por validar.

## Controlo de betonagens · versão 1.6.0

- Lidas as quatro folhas do livro e renderizadas as quatro referências PDF. A primeira consulta de células perdeu a barra do padrão numérico ao atravessar o shell e devolveu TypeError. Um script Node local permitiu confirmar as fórmulas, as unidades e as tabelas. A página impressa 7200-5 de Specifications.pdf confirmou SATCC 7205, tabela 7205/5.
- Ensaios → Betonagens mantém os cubos no registo estruturado, calcula a resistência pela área e carga, converte o abatimento para mm e acompanha as datas previstas e reais. O Mod.004 é emitido pelo arquivo assinado. Rebentamentos, Conformidade e Resumo QASS exportam PDF e Excel. O Mod.078 explicita a base por betonagem e mantém as duas regras documentadas.
- Passaram os 16 testes, o fluxo completo de betonagens no Windows e no Edge e a regressão do Mod.002 no Edge. As células P5 a P7 coincidiram antes do arredondamento. Foi confrontado o Mod.078 com 15 valores disponíveis no PDF original, arredondados na origem. As matrizes Excel exportam valores numéricos. Revistos os quatro PDFs A4 e a paginação de 15 linhas do Mod.078.
- Compilados Windows 1.6.0.0 e APK 1.6.0 (código 7). A assinatura do APK foi verificada pelos esquemas v2/v3. A execução e a impressão no Android físico continuam pendentes.

## Entrega do Estrato LIMS 1.6.0

- O destino autorizado é o repositório GitHub do projeto. A preparação de um portal externo foi retirada do código destinado ao repositório.
- A preparação do primeiro commit inclui a aplicação, o código nativo, a compilação, os testes e a documentação. Bases locais, anexos de origem, chaves e artefatos de trabalho ficam fora do código versionado.
- Os 16 testes passaram antes do envio. O GitHub recebeu o commit inicial `d38f6a3` na branch `main`. A release `v1.6.0` foi confirmada com 17 ativos, incluindo os dois instaladores e os 15 exemplos.
