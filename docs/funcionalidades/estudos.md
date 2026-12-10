# Estudos, ciclos e pastas

## Contratos
- No rótulo de situação já existente na fila diária, sessão pendente de modalidade Revisão mostra “Revisão prevista”; as demais mostram “Estudo previsto”. Não adicionar controles, etiquetas ou alterar disciplina, duração, avanço, estatísticas ou avaliação; demais estados preservados.
- Ciclos independentes podem ter objetivo, matérias e repetições. Vagas rotativas seguem a previsão, resolvida na execução. Reforços e registros parciais não adiantam etapas indevidamente.

- Fila diária única; cartões pendentes arrastáveis com mouse, sem botões adicionais. Ao iniciar fora de ordem, a sessão ocupa a primeira posição pendente. Sessões executadas não são arrastáveis. Preservar IDs, horários e registros.

pasta é agrupamento opcional de ciclos, sem alterar a avaliação nem a execução. Excluir pasta desvincula ciclos; arquivar pasta oculta da biblioteca ativa, não pausa automaticamente os estudos. Mover/reordenar preserva IDs e histórico. Copiar pasta/ciclo/matéria gera novas identidades, matérias e assuntos, sem sessões, resultados ou avanço anterior. Ciclo pausado fica indisponível para novas sessões rotativas; pendências existentes não são removidas. Reativação explícita; preservar histórico e vínculos.

agrupamento por pasta usa vínculo atual de ciclo, não cria sessão nem altera registros fechados. Horas gerais são invariantes a movimentações. Filtros só afetam consulta; copiar dia/semana/modelo considera planejamento completo. Exclusão somente da pasta desvincula ciclos; exclusão conjunta remove estruturas sem vínculos e arquiva ciclos protegidos, mantendo sessões, resultados e modelos; cronômetro ativo impede exclusão conjunta. Preferência de filtro não é critério de avaliação. Opção Todos e Sem pasta contemplam ciclos independentes.

movimento e avanço simultâneos em dispositivos com base conhecida devem ser mesclados sem perda de progresso. Se uma pasta for excluída enquanto outro aparelho inclui um ciclo nela, preservar esse ciclo fora da pasta. Não apagar sessão para resolver divergência.

reorganização de menus não modifica comportamento das ações, restrições de registro, permissões, confirmações ou histórico. Ações duplicadas do ciclo/matéria saem do menu, permanecem disponíveis na biblioteca. Pastas/ciclos permanecem opcionais e íntegros.

Sem pasta não deve aparecer nos formulários se não houver ciclo independente utilizável. Nas consultas, sessões sem ciclo ou ciclos independentes arquivados com registros continuam consultáveis. Filtro memorizado deixa de atuar quando deixa de ser oferecido; agrupamento e predicado de consulta não reescrevem registros. Sem pastas, campo ausente. Nenhum dado ou critério de avaliação alterado.
- Fila diária única, somente pendentes arrastáveis; iniciar fora da ordem move a sessão para primeira posição pendente. Preservar IDs e vínculos. Previsão não é execução nem critério isolado de avaliação. Estudo parcial é trabalho real.
- Pastas opcionais, sem aninhamento, organizam ciclos sem afetar rotação, histórico, carga ou avaliação. Copiar estrutura com novos IDs; exclusão padrão deixa ciclos soltos; exclusão conjunta respeita vínculos e cronômetro ativo. Arquivar pasta não pausa ciclos. Pausar ciclo impede novas rotações sem apagar sessões agendadas.
- Filtro de pasta só aparece quando pertinente; Sem pasta só se houver ciclos/registros elegíveis; filtro inválido volta a Todas. Filtros não alteram dados.
- Duração real e planejada são distintas; vínculo com foco não duplica minutos. Não inventar duração ausente.

## Técnica e testes
stage3.js, stage11.js, stage7.js e stage5.js. studies.folders, cycles.folderId, orgOrder; pasta atual consultada por ID, sem regravar snapshots. Testes: stage3, study-real, study-folders, folder-integration, browser-study-folders, browser-folder-integration, browser-folder-context, browser-study-queue, sync-devices.

- Sessões futuras são exclusivamente planejamento: não é permitido concluir, iniciar, declarar não realizada ou registrar tempo, horário e resultados reais antes da data local da sessão. Ocultar os controles de execução; validar também no motor de estados e formulários. A chegada da data libera a execução. Registros anteriores não são reescritos; eventual conclusão futura legada pode ser explicitamente desfeita, respeitando as dependências do ciclo. Não transferir sessão executada para o futuro.
