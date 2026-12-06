---
project_name: "Lab-Tests-"
project_description: "Estrato LIMS para laboratórios de agregados, solos e misturas betuminosas"
tech_stack: "JavaScript, SQLite WASM, Windows WebView2, Android WebView"
profile: "standard"
created_at: "2026-12-06T02:08:23.566Z"
last_updated: "2026-12-06T02:08:23.566Z"
---

# Lab-Tests- — Master Architecture

## Product Mission
Gerir o fluxo laboratorial offline, desde a receção e pesagem da amostra à revisão técnica e emissão A4. A referência inicial é a documentação fornecida pelo laboratório, com registo explícito de divergências e versões.

## Tech Stack
Interface web local em português com SQLite embarcado por sql.js. A aplicação Windows x64 usa WinForms/WebView2, enquanto a Android usa Activity/WebView. As dependências são incorporadas na compilação. Não há servidor remoto durante a operação.

## System Ecosystem Map
> Document the high-level components, services, and their relationships.

```
Interface local → motor de cálculo e gestão → SQLite
                                        ↓
                             cópia cifrada no dispositivo
                                        ↓
                          emissão PDF/A4, Excel e QR local
```

## State Machine & Core Flows
- Cliente e amostra são registados antes do ensaio. A amostra recebe código fixo e identificador global.
- O seletor de ensaios recomenda fichas digitais pelo material da amostra, incluindo Tout-venant. O catálogo completo pode ser aberto no seletor para ensaios de outra família, mantendo a associação à amostra e a versão do método.
- Um ensaio passa por Rascunho, Em revisão e Aprovado. A submissão exige leituras válidas e método aprovado. A revisão compara os critérios e permite separar a conta executora da revisora. A ficha guarda dados da amostra, da fração e da execução.
- O cadastro de obras controla contratos, planos por material e critérios por métrica. O plano fica associado à amostra na receção. A calibração e a verificação são acompanhadas no inventário independente de equipamentos, por laboratório ou obra, com prazos e decisão de validação.
- O catálogo LAB_5 mantém o código, a revisão, o impresso e a referência por variante. A aprovação é vinculada à versão do motor e ao procedimento e o ensaio arquiva esses dados no protocolo. As fichas de origem mantêm identificadores independentes.
- A caracterização ABGE tem 11 variantes de ensaio com referências às folhas e um ponto de entrada Dados S. na amostra Tout-venant. Os dados de identificação adicionais ficam ligados à amostra e as ligações preenchem campos vazios nas fichas dependentes.
- O LAB-010 mantém cada folha Mod.002 como um ensaio de amostra com pontos estruturados. Os critérios usam métricas por ponto ou comuns à folha. O boletim em A4 paisagem usa o registo arquivado, e o resumo mensal consulta as folhas aprovadas. Os campos informativos de instrumentação do boletim são independentes do cadastro de Equipamentos.
- Cada betonagem é um ensaio com cabeçalho de colheita e cubos em SQLite. O rascunho alimenta a agenda de roturas e o QASS. A aprovação segue o fluxo de ensaios e exige cubos concluídos. A conformidade consulta cubos de fichas aprovadas aos 28 dias reais e identifica se a avaliação usa o primeiro cubo ou a média de cada betonagem.
- O relatório emitido arquiva os dados assinados e o PDF exato. Ambos têm verificações de integridade. A retificação cria um boletim ligado ao anterior. A migração lê as bases das versões 1 e 2, e as cópias portáteis levam dados, PDFs e chave de emissão.
- A base versão 3 marca clientes, obras, amostras e equipamentos arquivados, preservando vínculos. A eliminação de um registo elegível e o respetivo evento de auditoria são atómicos. A correção de um ensaio cria um novo rascunho ligado ao aprovado. A vista de ensaios vigentes retira a versão anterior após aprovação da nova, e o histórico mantém ambas.
- O cadastro Empresa guarda a identidade institucional usada no PDF. As imagens de logótipo, assinatura e carimbo são arquivadas no instantâneo das novas emissões. O modelo imprime cabeçalho e rodapé em cada página.
- Os 19 impressos de referência têm grelhas vetoriais e posições próprias, adaptadas ao A4. Os traços com dados históricos foram excluídos, e curvas e leituras são preenchidas pelos resultados correntes. A pré-visualização e a impressão usam as páginas do PDF, renderizadas localmente.
- A fila da Visão geral consulta amostras ativas, ensaios vigentes e versões assinadas para abrir revisões, cubos pendentes, relatórios e rascunhos. O inventário de equipamentos tem os seus próprios controlos.
- As comparações de referência usam resultados de ensaios aprovados. A homologação resume a última comparação por ensaio e métrica da versão vigente. O registo por revisão dos impressos A4 tem trilho de auditoria e fica identificado nas novas emissões assinadas.
- A verificação portátil abre a cópia isoladamente e confirma os vínculos SQLite, a auditoria e a integridade criptográfica de boletins e PDFs arquivados. A data de criação e a data de verificação orientam o alerta de sete dias. A restauração só grava a base após a verificação.
- Futura sincronização pode aproveitar IDs, versões e histórico. Não há reconciliação automática implementada.

## Threat Matrix & Risk Register
| Risk | Severity | Mitigation | Status |
| :--- | :--- | :--- | :--- |
| Fórmulas ou referências divergentes nos anexos | Alta | Documentar células, verificar escopo público e exigir aprovação das versões na instalação | Validação laboratorial pendente |
| Perda ou transplante do dispositivo | Alta | DPAPI ou Android Keystore, cópias diárias cifradas e cópia portátil por palavra-passe | Implementado |
| Reemissão com dados mudados | Alta | Guardar instantâneo, cadeia de auditoria, QR com hash e assinatura ECDSA | Implementado |
| Sobrescrita concorrente no mesmo dispositivo | Média | Um processo Windows, fila de transações, gravação atómica nativa | Implementado |
| Verificação externa do PDF | Média | Assinatura interna do conteúdo e QR verificado no arquivo original ou restaurado | PAdES não implementado |
