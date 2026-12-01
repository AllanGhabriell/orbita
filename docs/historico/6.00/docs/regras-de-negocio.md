# Contratos funcionais

## Planejamento e rotina
- Focos pertencem a datas específicas; não migram silenciosamente. Remanejamento explícito preserva origem.
- Tarefas secundárias continuam acessíveis enquanto pendentes; prioridade e prazo são atributos próprios. Não confundir tarefas flexíveis com focos diários. Rotinas têm ocorrências programadas e histórico por identidade.
- Disponibilidade configurável por semana/data, incluindo descanso e exceções. Preservar conflitos e avisos sem remanejar automaticamente.
- Conversões entre foco/tarefa e lembrete são explícitas; dias fechados não sofrem edição retroativa.

## Estudos e cronômetro
- Ciclos independentes podem ter objetivo, matérias e repetições. Vagas rotativas seguem a previsão, resolvida na execução. Reforços e registros parciais não adiantam etapas indevidamente.
- Fila diária única; cartões pendentes arrastáveis com mouse, sem botões adicionais. Ao iniciar fora de ordem, a sessão ocupa a primeira posição pendente. Sessões executadas não são arrastáveis. Preservar IDs, horários e registros.
- Cronometrar, Concluir e Registrar conservam posições. Indicador de lembrete à esquerda dos controles. Tempo efetivo, pausas e correções são registros distintos. Sem duplicar minutos nem contabilizar pausas como estudo sem confirmação.
- O botão manual de aviso sonoro durante pausa utiliza um apito curto por ciclo de cinco segundos; os modos de aviso configurados anteriormente e alarmes automáticos permanecem distintos.
- Vincular sessão a foco não duplica carga de tempo. Não inventar duração, acertos ou qualidade ausentes.

## Lembretes
- Importância binária e fixação independente. Mural móvel, redimensionável e com zoom; seleção e ações discretas. Cartões e observações não se sobrepõem.
- Imagens raster compactadas, miniaturas sem recorte, carrossel, visualizador opaco. Título e observação têm anexos independentes, com os mesmos controles e limite por área e orçamento total compartilhado. O campo legado images permanece como anexos da observação; titleImages armazena os novos anexos do título. Preservar texto e anexos, confirmar conversões que eliminam anexos de qualquer área.
- URLs HTTP(S) e www. no título e na observação são links seguros em nova aba, sem alterar o texto armazenado. Seleção e exclusão em lote respeitam filtros; exclusão exige confirmação. Coordenadas do ícone fechado e do painel são independentes. Ao reabrir, o painel nasce junto ao ícone e é ajustado aos limites da tela; mover o painel aberto não desloca o ícone.
- Próxima sessão segue a fila elegível, incluindo previsão de ciclo; não selecionar sessão já iniciada ou concluída para novo vínculo. Reserva válida permanece ao iniciar. Manter vínculos específicos.

## Evolução e integridade
- A data termina automaticamente na virada do calendário local, sem exigir confirmação antecipada. Dias anteriores com compromissos aguardam revisão; confirmação explícita e cronológica torna os dados definitivos e somente leitura. Cronômetro ativo impede confirmação da data correspondente; nenhum tempo é truncado automaticamente.
- Revisão provisória não equivale a conclusão definitiva. Novas confirmações preservam a avaliação original junto ao snapshot; registros antigos sem avaliação armazenada exibem análise retrospectiva identificada, sem reescrever o histórico. A confirmação individual e em lote mantém os registros ausentes como ausentes. Relatórios usam dados reais e distinguem registros faltantes. Relatório para o Conselho factual, sem alterar registros.
- Consulte orientador.md para filosofia analítica. Fórmulas, tolerâncias e pesos permanecem na implementação e testes, sem reprodução na interface ou documentação de apresentação.


## Agenda e registro pessoal
- Não concluir/desconcluir atividades na Agenda. O Início permanece o local de execução, preservando os fluxos existentes de revisão definitiva.
- Notas e avaliação pessoal são opcionais, por data, em planner.dayJournal, independentes dos snapshots definitivos e do motor do Orientador. A nota pessoal não é entrada de cálculo, diagnóstico ou feedback. Ausência não significa zero; nota zero é válida. Não avaliar datas futuras. Anotações podem ser editadas sem alterar fatos do fechamento. Consulta no Início apenas para datas anteriores, sem controles de edição.
- Histórico não inventa datas de criação nem converte ausência de registro em falha. A carga usa o cálculo existente, evitando duplicação de focos vinculados a estudos.


5.53: consulta diária usa data de criação efetivamente conhecida e data registrada de conclusão (quando não disponível, data da ocorrência). Não deduzir data de criação a partir da data planejada. Atividades de datas finalizadas continuam somente leitura. As opções de exibição não alteram conteúdo ou avaliação.


5.54: arquivamento de consulta (planner.registryArchive) é reversível e independente da execução, não altera ocorrências nem avaliações. Novas avaliações definitivas recebem a versão de critérios; não alterar snapshots existentes. Diretriz prospectiva: exclusão definitiva de conteúdo deverá preservar fatos necessários ao histórico e impedir eliminação de falhas; retenção de secundárias encerradas configurável de 2 a 12 meses, sem apagar pendências e sem retroagir notas. Não executar limpeza automática até separar conteúdo dos snapshots, validar sincronização e backups e estabelecer migração segura. Não prometer sigilo de regras no cliente público.


5.55: remoção de conteúdo editável não recorrente sem vínculo protegido preserva evidência mínima (tipo, datas, estado e durações), sem título. Considerar a evidência no fechamento e análise até a data de remoção; não criar falha fictícia. Retenção opcional de secundárias concluídas (2–12 meses desde a conclusão), somente candidatas elegíveis; executar ao abrir Agenda ou salvar preferência. Nunca remover pendentes automaticamente. Arquivar registros com snapshots/vínculos protegidos até migração de servidor. Notas semanais futuras consolidadas no último fechamento elegível preservam valor e versão. Sem alteração retroativa de snapshots.


5.56: pesquisa exata por palavras normalizadas primeiro, aproximações somente sem resultado exato, respeitar filtros. Destaque é independente de prioridade e arquivo, protege contra exclusão direta e retenção. Cópia cria nova identidade sem execução. Rotinas reutilizam frequência existente; exceções apenas futuras, registros já informados e datas fechadas protegidos; liberar período em curso preserva parte passada. Diário usa planner.dayJournal existente, consulta paginada por data/texto; balanço usa snapshot sem reavaliar. Mensagem pessoal tem data e modo de entrega; recebimento quando o Início está no dia atual, inclusive atrasadas; confirmação explícita, opção guardar no diário. Sem mensagens em segundo plano nem recorrência nesta versão. Sem mudança nos critérios de notas.


5.57: diário por data mantém nota legada, título e lista de notas independentes; editar/excluir nota não altera avaliação ou execução. Formatação restrita, sem HTML arbitrário; imagens raster compactadas, até quatro por nota e orçamento global do diário. Mensagens guardadas passam a ser notas próprias. Nenhuma alteração no motor de avaliação. Configuração de rotinas em Tudo é apenas visual. Preservar ações de cópia e edição de estudos por menu contextual e arraste.


5.58: manter notas antigas e avaliações; editor rico armazena texto para busca e HTML limitado a formatação segura, sem recursos remotos. Modo livro percorre somente datas com notas, uma data por página rolável. Uso ativo é indicador local desde início da medição, nunca critério do Orientador nem reconstrução retroativa. Nota não selecionada continua ausente. Nenhuma mudança na execução ou snapshots.


5.59: paginação é somente apresentação, não altera texto, anexos, notas nem snapshots. Percorrer apenas datas que têm notas, continuar em folhas adicionais do mesmo dia antes de avançar a outra data. Ao voltar de um dia, abrir a última folha do diário anterior. Edição histórica permanece independente da avaliação. Preferências de som e papel são locais.


5.60: Organizar é configuração, não execução. Filtros não alteram registros. Situação de atividade representa última ocorrência registrada; ausência de registro é distinta de pendência. Arquivamento operacional distinto de arquivo de consulta. Seleção múltipla permite destacar/retirar destaque, sem exclusão coletiva. Cópia por data reaproveita validações existentes. Preservar ações e histórico, sem mudança nas avaliações.


5.62: filtros são exclusivamente de consulta; ausência de tempo registrado não equivale a zero. Dicas são sugestões baseadas em registros, não avaliação da aprendizagem nem obrigação. Nenhuma mudança nas regras do Orientador ou snapshots.


5.63: não modificar durações armazenadas para corrigir unidade de exibição. Não unir lacunas de tempo desconhecido nem preencher com zero. Período sem sessões pode ter rotinas ou outras atividades; manter indicadores desses registros. Sem mudança na avaliação.


5.64: ligação visual de pontos conhecidos através de lacunas é autorizada no gráfico de tempo; a ausência continua nula e sem valor no detalhe, sem ponto fictício, extrapolação ou efeito nas estatísticas e avaliações. Esta exceção é somente visual e não muda a regra de registros históricos.


5.65: previsões das sessões permanecem consultáveis, sem determinar avaliação. Considerar tempo efetivo, histórico comparável e disponibilidade; estudo parcial registrado é trabalho real. Ausência de duração não comprova falha. Focos, rotinas e secundárias conservam seus critérios; foco vinculado não cumprido continua avaliado. Notas definitivas armazenadas permanecem imutáveis; novos fechamentos usam nova versão. Não recuperar sessões excluídas retroativamente.

5.67: avaliação geral longitudinal e avaliação periódica independentes. O motor usa evidências de todo o histórico, diferencia recuperação de recorrência e não penaliza automaticamente descanso, pausa, ausência de registro ou vagas de estudo planejadas. Consulta não escreve notas nem snapshots. Não inferir disponibilidade, objetivo vigente ou justificativa a partir de dados posteriores. Não exigir jornada excessiva.

5.68: consulta de estudos e agenda respeita primeiro acesso em botões, setas e seletor de data. Semana inicial pode conter dias anteriores, inativos, sem ações. Não confundir limite de navegação com eliminação de registros existentes; nenhuma migração de dados.

5.69: pasta é agrupamento opcional de ciclos, sem alterar a avaliação nem a execução. Excluir pasta desvincula ciclos; arquivar pasta oculta da biblioteca ativa, não pausa automaticamente os estudos. Mover/reordenar preserva IDs e histórico. Copiar pasta/ciclo/matéria gera novas identidades, matérias e assuntos, sem sessões, resultados ou avanço anterior. Ciclo pausado fica indisponível para novas sessões rotativas; pendências existentes não são removidas. Reativação explícita; preservar histórico e vínculos.

5.70: agrupamento por pasta usa vínculo atual de ciclo, não cria sessão nem altera registros fechados. Horas gerais são invariantes a movimentações. Filtros só afetam consulta; copiar dia/semana/modelo considera planejamento completo. Exclusão somente da pasta desvincula ciclos; exclusão conjunta remove estruturas sem vínculos e arquiva ciclos protegidos, mantendo sessões, resultados e modelos; cronômetro ativo impede exclusão conjunta. Preferência de filtro não é critério de avaliação. Opção Todos e Sem pasta contemplam ciclos independentes.

5.70: movimento e avanço simultâneos em dispositivos com base conhecida devem ser mesclados sem perda de progresso. Se uma pasta for excluída enquanto outro aparelho inclui um ciclo nela, preservar esse ciclo fora da pasta. Não apagar sessão para resolver divergência.

5.71: reorganização de menus não modifica comportamento das ações, restrições de registro, permissões, confirmações ou histórico. Ações duplicadas do ciclo/matéria saem do menu, permanecem disponíveis na biblioteca. Pastas/ciclos permanecem opcionais e íntegros.

5.72: Sem pasta não deve aparecer nos formulários se não houver ciclo independente utilizável. Nas consultas, sessões sem ciclo ou ciclos independentes arquivados com registros continuam consultáveis. Filtro memorizado deixa de atuar quando deixa de ser oferecido; agrupamento e predicado de consulta não reescrevem registros. Sem pastas, campo ausente. Nenhum dado ou critério de avaliação alterado.

5.80: sons de confirmação não representam nova ação de registro; são produzidos após operações válidas. Sons do Diário não interferem no salvamento, histórico, leitura ou formatação. O usuário controla ambiente e sons independentemente.

5.81: intervenção manual de pausa não contabiliza o tempo do pop-up como estudo, permite manter pausa/retomar; nenhum bloqueio ou penalização por silenciar. Aviso prolongado não repete indefinidamente; respeitar duração programada. Comparação de notas é somente leitura. Rigor do Implacável não é personalizável.

5.82: preferência de notas altera consultas, não fatos nem avaliações definitivas. Novos fechamentos usam perfil efetivo na data e notas semanais originais independentes da preferência. Histórico de mensagens/eventos/recompensas sincronizado por chaves estáveis; não rerrolar por recarga. Sessão adicional abre formulário existente para confirmação, nunca é inserida sem escolha. Não disparar eventos em cronômetro ativo ou modal aberto.

5.83: disponibilidade habitual com períodos temporários não sobrepostos nos mesmos dias; exceção pontual tem precedência. Horas declaradas livres não sofrem novo desconto, faixas descontam a união das ocupações. Compromisso semanal agrupa horários, vigência e exceções: suspensão remove horários habituais, adição pontual pode coexistir, substituição atua nos dias habituais. Alterações preservam dias fechados, e edições de grupos mantêm versões anteriores. Não agendar automaticamente nem inferir metas de estudo.


## 5.90 — Claro mobile e retenção sem prazo
A opção de retenção de secundárias concluídas com valor persistido 0 tem rótulo “Nunca excluir”; desativa exclusivamente a exclusão automática, mantendo exclusão manual, prazos de 2–12 meses e proteção dos snapshots. Não alterar valores existentes nem restaurar registros apagados. Configuração em Agenda → Exibição → Retenção, compartilhada entre dispositivos. O claro mobile usa tokens exclusivos sob body[data-orb-mobile="true"][data-theme="light"] em mobile.css: fundo cinza azulado #DCE3EC, superfícies #F5F7FA, controles #FFFFFF, seleção #D3E2F5, ações #24569B, texto #192D48, secundário #53657A, contorno funcional #667A91. Bordas decorativas discretas e estados semânticos preservados; manter cores específicas de lembretes, diário e personagens. Verificar contraste WCAG AA 4,5:1 para texto comum e 3:1 para limites funcionais; testes de tokens não equivalem a certificação integral. Não substituir ícones, reduzir cronômetro ou modificar paleta desktop/escura. Listas Organizar mobile seguem rolagem principal, sem barras internas concorrentes; novo toque intencional limpa supressão de clique após arraste, sem reativar gestos de navegação. Testar temas claro/escuro, telefone real/emulado (UA e toque), desktop e orientação; registrar resultados de Chromium e publicação separadamente.


### 5.93 — Datas especiais: descoberta e personalização
Identificação estrela + nome aberta por padrão; clique recolhe e conserva preferência de expansão entre dias e recargas, nome expande em fluxo normal. Zoom limitado a 80–150%, preferências em settings.seasonal (compatibilidade com valores anteriores); ajustes individuais por ocasião recorrente, Véspera/Natal e São João compartilham preferências. Data consultada futura: identificação somente, sem tema, decoração ou editor contextual, inclusive em anos seguintes; data real ou anterior: tema e ícone quando autorizados, também no fechamento e balanço, mesmo sem visita no dia. Efeitos animados somente no dia real, sem repetição por render, respeitando movimento reduzido, configuração e timer ativo. Editor contextual somente em data chegada/passada; preferências salvas acessíveis pela seção Interface mesmo quando ocultas. Sem catálogo antecipado, perfis de experiência ou texto sobre desbloqueio. Não alterar registros, notas, disponibilidade, atalhos nem outras áreas. Comemorações de calendário sem tema cadastrado permanecem identificação somente.

### 5.94 — Estatísticas
Gráfico contínuo: null permanece sem registro nos dados e tooltip, mas desenha zero na linha de base. Não altera duração, notas, presença ou histórico. Ano e históricos longos agrupam por mês real, cruzando anos e excluindo datas futuras. Intervalos móveis terminados hoje (1/7/30/90/365 dias), calendário opcional, Geral desde primeiro acesso e intervalo personalizado. Preferências em settings.statistics. Orientador conserva periodStart/periodEnd e regras de avaliação. Início preservado. Testar zero, lacunas, virada mês/ano e cache.

### 5.95 — Retificação de duração
Perfil → Estudos → Histórico de sessões: corrigir duração de sessão anterior (inclusive dia definitivo), ou marcar tempo desconhecido; confirmação, motivo e reversão. Eventos independentes em evolution.events; nunca editar fotografia original, nota original, status, horários, pausas ou evidências. Último evento por data/id prevalece; reversão restaura original. Consultas, duração do cronômetro, gráficos e análises atuais usam projeção corrigida; perspectiva histórica preserva notas originais. Finalização posterior preserva duração bruta e avalia projeção corrigida. Eventos são mesclados na sincronização. Durações incomuns são sinalizadas, nunca corrigidas automaticamente. Início estruturalmente intocado.

### 5.96 — Histórico de sessões
Perfil → Estudos → Histórico de sessões reutiliza field/org-tools/pref-select/org-filters, lista expansível e paginação. Todos os registros efetivos (incluindo parciais/não realizados/sem duração), ordenação por data e duração, pesquisa sem acentos, filtros por período, duração em minutos, situação, origem, matéria, área, ciclo, pasta, retificação. Dados ausentes não inventados: actualTime é início informado; startTime é planejamento; startedAt/finishedAt pertencem ao cronômetro, não inferir fim por duração. Sessões de cronômetro dividido não herdam horários como se fossem próprios. Detalhes acessíveis também no histórico do cronômetro; retificação mantém regras 5.95. Início e histórias dos orientadores fora do escopo. Nenhuma migração dos registros.

### 5.97 — Consistência da retificação
Eventos sucessivos de duração recebem timestamp estritamente crescente por sessão, inclusive no mesmo milissegundo. Projeção corrigida utilizada nas consultas e recordes; tempo desconhecido não recupera duração bruta do cronômetro no relatório para o Conselho. Registro original e nota histórica preservados. Testar fluxo integrado de fechamento → retificação → estatísticas de período, estudos, Orientador e reversão, sem necessidade de retificar novamente. Caso duração antiga ainda apareça, identificar a consulta exata; totais de várias sessões podem não equivaler à duração de uma sessão.

### 5.98 — Envio do formulário de retificação
O DOM HTML pode sobrescrever form.id com um controle name=id. Identificar formulário pelo atributo getAttribute('id'), usar sessionId como nome do campo oculto e cancelar navegação nativa antes de validar. Confirmar que o evento salvo está efetivo antes de fechar o modal. Testar primeiro envio, nova correção, tempo desconhecido, persistência após recarga, reversão e ausência de navegação nativa. Não alterar os registros originais nem a interface Início.
