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

Para validar a rotina no laboratório, execute amostras de referência e use **Comparar com referência** na ficha do ensaio. O catálogo mostra a comparação, a tolerância, a versão do motor e a evidência registada pelo revisor.

**Ensaios → Programa LAB_5** disponibiliza a matriz dos 70 procedimentos e permite exportá-la em Excel. As 58 fichas digitais deste programa passam para o boletim com o código, a revisão e o impresso do procedimento utilizado. O responsável regista a edição normativa que conferiu e a evidência da comparação antes de aprovar a ficha na instalação. [Referências, conciliações e cobertura do LAB_5](docs/programa-lab5.md).

**Ensaios → Gamadensímetro** reúne o registo de pontos de compactação, o Mod.002 em A4 paisagem e o resumo mensal das fichas aprovadas, exportável em PDF ou Excel. [Integração do gamadensímetro e confronto com a folha original](docs/gamadensimetro.md).

**Ensaios → Betonagens** reúne a colheita, os cubos, a programação de roturas, a avaliação da resistência e o resumo QASS. [Fluxo de betonagens e critérios do Mod.078](docs/betonagens.md).

**Guardar PDF** exporta o ficheiro oficial arquivado nas duas plataformas. **Imprimir** usa o diálogo de impressão do sistema. A exportação Excel produz um XLSX com identificação, resultados, critérios e leituras. O mapa em Configurações exporta atividade consolidada.

Em amostras **Tout-venant**, abra **Dados S. · ABGE** para lançar os 11 ensaios do livro de caracterização. O menu **Empresa** fornece os dados institucionais usados nas fichas A4 e nos relatórios futuros. [Correspondência com o Excel e verificações](docs/abge.md).

## Operação e arquivo

- A base SQLite está cifrada em repouso com DPAPI no Windows e AES-GCM no Android Keystore. O modo de pré-visualização em navegador destina-se a desenvolvimento e usa armazenamento Web local.
- No Windows, o arquivo por omissão fica em `%LOCALAPPDATA%\EstratoLIMS`. No Android fica no armazenamento privado da aplicação.
- A primeira gravação do dia guarda uma cópia da geração anterior, cifrada para o perfil/dispositivo. Use **Exportar cópia** para criar e verificar um ficheiro portátil com a sua palavra-passe. A cópia inclui contas, documentos, relatórios, PDFs arquivados e a chave de emissão. Na restauração, confirme o laboratório e a contagem de registos antes de substituir o arquivo ativo.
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

## Código

- `app/calcs.js` contém o catálogo e o motor de cálculo. As funções aceitam valores numéricos ou decimais PT e retornam resultados, erros ou curvas.
- `app/lab5-catalog.js` e `app/lab5-calcs.js` associam os procedimentos, impressos e variantes do Programa LAB_5 ao mesmo motor.
- `app/storage.js` gere SQLite, permissões, versões, auditoria, assinaturas e cópias.
- `app/interface.js`, `app/theme.css` e `app/output.js` implementam a interface, fichas A4 e exportação XLSX.
- `platform/` contém os adaptadores nativos e armazenamento cifrado.
- `docs/analise-anexos.md` descreve as fontes, divergências e decisões técnicas.
