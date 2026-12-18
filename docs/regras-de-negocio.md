# Contratos transversais vigentes

## Integridade
- Conversões entre foco/tarefa e lembrete são explícitas; dias fechados não sofrem edição retroativa.

- Vincular sessão a foco não duplica carga de tempo. Não inventar duração, acertos ou qualidade ausentes.

- A data termina automaticamente na virada do calendário local, sem exigir confirmação antecipada. Dias anteriores com compromissos aguardam revisão; confirmação explícita e cronológica torna os dados definitivos e somente leitura. Cronômetro ativo impede confirmação da data correspondente; nenhum tempo é truncado automaticamente.

- Revisão provisória não equivale a conclusão definitiva. Novas confirmações preservam a avaliação original junto ao snapshot; registros antigos sem avaliação armazenada exibem análise retrospectiva identificada, sem reescrever o histórico. A confirmação individual e em lote mantém os registros ausentes como ausentes. Relatórios usam dados reais e distinguem registros faltantes. Relatório para o Conselho factual, sem alterar registros.

- Histórico não inventa datas de criação nem converte ausência de registro em fato confirmado. O Orientador pode avaliar provisoriamente compromissos sem conclusão depois do término do dia, sem reescrever o registro. A carga usa o cálculo existente, evitando duplicação de focos vinculados a estudos.

consulta diária usa data de criação efetivamente conhecida e data registrada de conclusão (quando não disponível, data da ocorrência). Não deduzir data de criação a partir da data planejada. Atividades de datas finalizadas continuam somente leitura. As opções de exibição não alteram conteúdo ou avaliação.

arquivamento de consulta (planner.registryArchive) é reversível e independente da execução, não altera ocorrências nem avaliações. Novas avaliações definitivas recebem a versão de critérios; não alterar snapshots existentes. Diretriz prospectiva: exclusão definitiva de conteúdo deverá preservar fatos necessários ao histórico e impedir eliminação de falhas; retenção de secundárias encerradas configurável de 2 a 12 meses, sem apagar pendências e sem retroagir notas. Não executar limpeza automática até separar conteúdo dos snapshots, validar sincronização e backups e estabelecer migração segura. Não prometer sigilo de regras no cliente público.

remoção de conteúdo editável não recorrente sem vínculo protegido preserva evidência mínima (tipo, datas, estado e durações), sem título. Considerar a evidência no fechamento e análise até a data de remoção; não criar falha fictícia. Retenção opcional de secundárias concluídas (2–12 meses desde a conclusão), somente candidatas elegíveis; executar ao abrir Agenda ou salvar preferência. Nunca remover pendentes automaticamente. Arquivar registros com snapshots/vínculos protegidos até migração de servidor. Notas semanais futuras consolidadas no último fechamento elegível preservam valor e versão. Sem alteração retroativa de snapshots.
- Retificações autorizadas de duração são projeções por eventos, inclusive após fechamento: fatos e notas originais permanecem imutáveis. Consulte [cronômetro](funcionalidades/cronometro.md).
- Não confundir falta de registro com zero, não inferir datas, horários ou vínculo histórico inexistente. Consultas, filtros e agrupamentos não reescrevem fatos.
- Exclusão de conteúdo deve preservar evidência mínima quando aplicável e não expor novamente conteúdo removido. Snapshots protegidos não podem ser redigidos sem projeto autorizado de migração. Consulte [dados](dados-e-sincronizacao.md).

## Avaliação
previsões das sessões permanecem consultáveis; não determinar avaliação apenas pelo volume previsto. Considerar tempo efetivo, histórico comparável, disponibilidade e compromissos não cumpridos; estudo parcial registrado é trabalho real. Ausência de duração de sessão concluída não comprova falha. Consultar [Orientador](orientador.md) para avaliação de pendências após o término. Focos, rotinas e secundárias conservam seus critérios; foco vinculado não cumprido continua avaliado. Notas definitivas armazenadas permanecem imutáveis; novos fechamentos usam nova versão. Não recuperar sessões excluídas retroativamente.

avaliação geral longitudinal e avaliação periódica independentes. O motor usa evidências de todo o histórico, diferencia recuperação de recorrência e não penaliza automaticamente descanso, pausa, ausência de registro sem compromisso ou vagas futuras de estudo planejadas. Consulta não escreve notas nem snapshots. Não inferir disponibilidade, objetivo vigente ou justificativa a partir de dados posteriores. Não exigir jornada excessiva.
Veja [Orientador](orientador.md) para os contratos de avaliação, comunicação e personalidades.

## Responsabilidade das áreas
Início executa; Planejamento organiza e decide; Organizar configura; Perfil e Evolução consulta; Preferências concentra ajustes. Cada função tem especificação própria no [índice](indice.md). Alteração visual, filtro ou som não modifica fatos nem avaliações.

## Referências
[Planejamento](funcionalidades/planejamento.md) · [Estudos](funcionalidades/estudos.md) · [Cronômetro](funcionalidades/cronometro.md) · [Dados](dados-e-sincronizacao.md).

## Reversão de ações
No computador: Ctrl+Z desfaz, Ctrl+Shift+Z refaz; nenhum botão global. No celular: oferta de desfazer exclusivamente após exclusão explícita, efetiva, salva e reversível, por 10 segundos, sem refazer. Criação, edição, arquivamento (inclusive quando um comando de exclusão apenas arquiva), conversão, conclusão e outras alterações nunca oferecem desfazer no celular. A [conclusão cronometrada](funcionalidades/cronometro.md) admite reversão própria no histórico global do computador, restrita à mesma sessão e data aberta. Preservar undo nativo de campos editáveis. Histórico de sessão limitado a 40 operações e 6 MB de diferenças; reinicia na recarga. Ações locais síncronas elegíveis abrangem lembretes, planejamento editável, estruturas de estudo, diário, disponibilidade, objetivos e preferências selecionadas. Agrupar salvamentos da mesma operação. Proteger dias fechados, exclusão definitiva (erasedEntries), retificações, alterações concorrentes e operações de estudo com cronômetro ativo. Não apagar eventos anteriores: marcadores de reversão/reaplicação preservam auditoria e excluem operações revertidas da avaliação corrente. A exclusão definitiva e mecanismos específicos do cronômetro mantêm seus contratos; integração futura exige análise da imutabilidade e da sincronização.

Ausência justificada é distinta de descanso. Data observada sem execução e sem compromissos pode ser descanso não programado. Datas sem evidência permanecem desconhecidas. Classificação considera execução efetiva. Filtros não alteram notas. Contexto observado na data é mesclável e não reconstitui períodos anteriores sem evidência.

- A execução de focos, secundárias, rotinas e sessões de estudo não pode ser registrada em data posterior ao calendário local. Planejamento futuro não constitui execução. Marcações internas de lembretes não são registros de execução nem afetam a avaliação.
