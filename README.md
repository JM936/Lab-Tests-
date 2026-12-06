# Estrato LIMS

Gestão offline de laboratórios de agregados, solos e misturas betuminosas. A interface, os cálculos, o SQLite e as exportações são executados no dispositivo.

## Instalar

- **Windows x64**. Extraia a pasta do ZIP e abra `EstratoLIMS.exe` mantendo as DLLs na mesma pasta. É necessário o Microsoft Edge WebView2 Runtime e o .NET Framework 4.8 do Windows. O executável desta entrega não tem assinatura Authenticode.
- **Android**. Abra o APK no dispositivo e confirme a instalação local na origem usada. O mínimo é Android 8 com Android System WebView atualizado. A chave de compilação desta instalação deve ser preservada para publicar atualizações sobre o mesmo APK.

Na primeira abertura, configure o nome do laboratório e a conta administradora. Em **Configurações**, pode adicionar o logotipo, criar perfis de técnico e revisor e exigir revisão por uma segunda conta.

Em **Equipamentos → Locais**, registe os laboratórios e as obras onde existe equipamento. Atribua cada instrumento ao local, selecione os controlos aplicáveis e indique a antecedência do aviso, por omissão de 30 dias. Registe calibrações, verificações e manutenções com referência, certificado e estado de validação. **Equipamentos → Alertas** e o painel mostram controlos próximos do vencimento, vencidos, reprovados e por validar. Os ensaios de amostras usam dados de execução e de preparação da fração.

## Fluxo de trabalho

1. Registe o cliente e a amostra. Em **Clientes → Obras**, crie contratos e planos de ensaio por material. Ao selecionar a obra na receção, a amostra recebe o plano em vigor. Pode imprimir a etiqueta QR e criar os rascunhos do plano pelo ecrã da amostra.
2. Em **Adicionar ensaio**, escolha um método recomendado para o material. Use **Mostrar todos os ensaios** para abrir outra ficha, por exemplo Los Angeles numa amostra de solo com pedregulhos. Registe a fração e a preparação realizadas, preencha as leituras e confira o cálculo ao vivo. O editor guarda rascunhos automaticamente.
3. O responsável verifica a norma, regista a edição e a evidência de validação e aprova a versão em **Ensaios → Catálogo**. Em **Qualidade → Limites**, escolha a métrica e unidade da ficha e configure critérios por obra, cliente e material. O âmbito da obra tem prioridade. A regra com incerteza avalia o intervalo resultado ± U. Uma interseção com o limite fica inconclusiva quando o intervalo abrange valores dentro e fora da especificação.
4. Envie o ensaio para revisão. Após aprovação, emita a ficha individual ou o relatório consolidado. A emissão arquiva os dados e o PDF A4 original. Para corrigir o boletim use **Retificar** e indique o motivo. O histórico conserva os dois documentos e a ligação entre eles.
5. **Consultar QR** encontra a amostra ou verifica uma emissão contra o arquivo local. Pode usar a câmara quando disponível, selecionar uma imagem ou inserir o código. O QR do boletim contém o código e o resumo SHA-256. O Estrato verifica a assinatura do registo e a integridade do PDF arquivado.

Na **Visão geral**, abra **Fila de trabalho** para consultar revisões, roturas pendentes até sete dias, relatórios por preparar ou retificar e rascunhos editáveis. Os filtros de obra e receção definem o conjunto de amostras. O filtro de técnico usa o responsável do ensaio ou, para relatórios, o responsável da amostra.

Para validar a rotina no laboratório, execute amostras de referência e use **Comparar com referência** num ensaio aprovado. **Qualidade → Homologação** resume as comparações da versão em vigor. Os detalhes mostram a unidade, a tolerância, o motor, a evidência e o revisor. A aprovação de um método continua a exigir avaliação técnica das amostras e dos critérios aplicáveis.

**Ensaios → Programa LAB_5** disponibiliza a matriz dos 70 procedimentos e permite exportá-la em Excel. As 58 fichas digitais deste programa passam para o boletim com o código, a revisão e o impresso do procedimento utilizado. O responsável regista a edição normativa que conferiu e a evidência da comparação antes de aprovar a ficha na instalação. [Referências, conciliações e cobertura do LAB_5](docs/programa-lab5.md).

**Ensaios → Gamadensímetro** reúne o registo de pontos de compactação, o Mod.002 em A4 paisagem e o resumo mensal das fichas aprovadas, exportável em PDF ou Excel. [Integração do gamadensímetro e confronto com a folha original](docs/gamadensimetro.md).

**Ensaios → Betonagens** reúne a colheita, os cubos, a programação de roturas, a avaliação da resistência e o resumo QASS. [Fluxo de betonagens e critérios do Mod.078](docs/betonagens.md).

**Guardar PDF** exporta o ficheiro oficial arquivado nas duas plataformas. **Imprimir** usa o diálogo de impressão do sistema. A exportação Excel produz um XLSX com identificação, resultados, critérios e leituras. O mapa em Configurações exporta atividade consolidada.

Em amostras **Tout-venant**, abra **Dados S. · ABGE** para lançar os 11 ensaios do livro de caracterização. O menu **Empresa** fornece os dados institucionais usados nas fichas A4 e nos relatórios futuros. [Correspondência com o Excel e verificações](docs/abge.md).

## Operação e arquivo

Os 19 modelos PDF fornecidos têm grelhas vetoriais, legendas e posições próprias em A4. A pré-visualização e a impressão leem o PDF da emissão, e as novas fichas usam os dados institucionais cadastrados em **Empresa**. Os restantes métodos usam a ficha institucional geral. Consulte o [mapa dos modelos e das adaptações A4](docs/modelos-pdf.md).

Em **Qualidade → Modelos PDF**, o revisor regista a aprovação ou a revogação da prova impressa de cada modelo. A pré-visualização indica o modelo geral ou o estado de conferência do impresso. Cada nova emissão conserva a identificação do modelo e o estado de conferência na data da assinatura.

Nas listas de **Obras**, **Clientes**, **Amostras**, **Equipamentos**, **Ensaios** e **Relatórios**, abra **Ações**. A eliminação exige confirmação com motivo e fica disponível para registos elegíveis. Registos associados podem permanecer consultáveis em **Ver arquivados**. A reativação repõe o registo nas listas de trabalho. O arquivo de um registo conserva os seus vínculos.

Um revisor pode iniciar uma correção a partir de um ensaio aprovado. A correção abre um novo rascunho e passa a valer após aprovação. A versão anterior fica no histórico da amostra. Se já existir emissão, use **Retificar** no documento anterior para gerar um novo PDF ligado ao original. A base migra para a versão 3 ao abrir. Use a versão 1.7 ou posterior para restaurar uma cópia criada após a migração.

- A base SQLite está cifrada em repouso com DPAPI no Windows e AES-GCM no Android Keystore. O modo de pré-visualização em navegador destina-se a desenvolvimento e usa armazenamento Web local.
- No Windows, o arquivo por omissão fica em `%LOCALAPPDATA%\EstratoLIMS`. No Android fica no armazenamento privado da aplicação.
- A primeira gravação do dia guarda uma cópia da geração anterior, cifrada para o perfil/dispositivo. Use **Exportar cópia** para criar um ficheiro portátil com a sua palavra-passe. **Verificar ficheiro** confirma o SQLite, a auditoria, as assinaturas e os PDFs arquivados sem substituir a base. A Visão geral avisa o administrador quando faltam verificações da própria instalação ou quando a última tem mais de sete dias. Na restauração, confira o laboratório e a contagem de registos antes de substituir o arquivo ativo. Para ensaiar a recuperação, restaure numa instalação de teste isolada.
- A versão 1.3 migra a base anterior ao abrir. Use a mesma versão ou posterior para restaurar cópias exportadas após a atualização. A assinatura é verificada dentro do Estrato. A assinatura PAdES com certificado externo exige uma integração e um certificado da organização.
- As transferências entre a interface e o armazenamento cifrado usam blocos. A exportação e a restauração de uma cópia portátil aceitam até 128 MB de ficheiro portátil. A capacidade prática no Android depende da memória disponível no dispositivo.
- Uma instalação tem a sua própria base. IDs universais, metadados de versão e o histórico de alterações servem de base para futura sincronização. A transferência disponível é a cópia portátil, sem reconciliação entre arquivos divergentes.
- Para validação laboratorial, confronte as fórmulas com as edições controladas de cada método, corra amostras de referência e aprove limites por projeto. Os anexos têm referências incompletas e equações contraditórias descritas na [análise dos modelos](docs/analise-anexos.md). O módulo de qualidade apoia rastreabilidade documental e revisão, elementos de um sistema ISO/IEC 17025.

## Compilar

Execute a partir do repositório em Windows PowerShell. A primeira compilação obtém dependências em versões fixas. As aplicações compiladas funcionam com a rede desligada.

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build.ps1 -Fetch
powershell -ExecutionPolicy Bypass -File scripts/build.ps1
```

Use `-Platform Windows`, `-Platform Android` ou `-Platform Web` para compilar um alvo. O alvo Android usa SDK 36, Build Tools 36.0.0 e JDK do Android Studio. `-Sdk` e `-Jdk` aceitam caminhos alternativos. Guarde a chave de distribuição em local protegido. Para usar uma chave própria, passe `-SigningKey` e defina a variável `ESTRATO_SIGNING_PASSWORD` no processo de compilação. O alias é `estrato`. O script usa `.build` para dependências e arquivos temporários, e `dist` para os artefatos.

`node --test tests/*.test.cjs` verifica os cálculos. Depois de compilar, `node tests/smoke.cjs --windows --lab5` verifica o fluxo Windows com dados fictícios e arquivo isolado, incluindo a referência no PDF e no XLSX. Use `--abge`, `--gama` ou `--concrete` para verificar os fluxos específicos. A execução sem `--windows` usa Edge sem janela.

Para preparar uma edição para o GitHub, alinhe a versão em `Program.cs` e no manifesto Android e compile ambos os alvos com `-OutputDirectory dist/<versão>`. Execute o teste Windows com `--windows-dir=dist/<versão>/Windows-x64`, valide a migração de um arquivo fictício de uma edição anterior e instale o APK numa instância de teste Android em modo avião. Anexe o ZIP, o APK, os respetivos SHA-256 e as notas de alteração à mesma release quando for autorizada a publicação.

## Código

- `app/calcs.js` contém o catálogo e o motor de cálculo. As funções aceitam valores numéricos ou decimais PT e retornam resultados, erros ou curvas.
- `app/lab5-catalog.js` e `app/lab5-calcs.js` associam os procedimentos, impressos e variantes do Programa LAB_5 ao mesmo motor.
- `app/storage.js` gere SQLite, permissões, versões, auditoria, assinaturas e cópias.
- `app/interface.js`, `app/theme.css` e `app/output.js` implementam a interface, fichas A4 e exportação XLSX.
- `platform/` contém os adaptadores nativos e armazenamento cifrado.
- `docs/analise-anexos.md` descreve as fontes, divergências e decisões técnicas.
