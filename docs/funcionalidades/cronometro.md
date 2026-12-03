# Cronômetro, histórico e retificação

- Cronometrar, Concluir e Registrar conservam posições. Indicador de lembrete à esquerda dos controles. Tempo efetivo, pausas e correções são registros distintos. Sem duplicar minutos nem contabilizar pausas como estudo sem confirmação.

- O botão manual de aviso sonoro durante pausa utiliza um apito curto por ciclo de cinco segundos; os modos de aviso configurados anteriormente e alarmes automáticos permanecem distintos.

sons de confirmação não representam nova ação de registro; são produzidos após operações válidas. Sons do Diário não interferem no salvamento, histórico, leitura ou formatação. O usuário controla ambiente e sons independentemente.

intervenção manual de pausa não contabiliza o tempo do pop-up como estudo, permite manter pausa/retomar; nenhum bloqueio ou penalização por silenciar. Aviso prolongado não repete indefinidamente; respeitar duração programada. Comparação de notas é somente leitura. Rigor do Implacável não é personalizável.
- Registro manual é válido, cronômetro opcional. Iniciar, pausar, retomar, finalizar e descartar preservam registro efetivo. Pausas separadas; exclusão de pausa não vira estudo sem confirmação explícita. Transferência/divisão não duplica minutos.
- Alarmes de conclusão e pausa independentes dos sons de interação; usuário pode silenciar sem concluir sessão. Limitações de navegador e importação em [problemas conhecidos](../problemas-conhecidos.md).

Encerramentos parciais e retomadas preservam eventos datados no registro do cronômetro para acompanhamento do Orientador. Intervalo fora do cronômetro não é lançado como pausa; registros antigos não permitem recuperar eventos que não foram guardados. Divisão, correção e ausência de dados limitam a interpretação. Não mudar a execução, contagem de tempo, alarmes ou controles existentes.

## Retificação de duração
Perfil → Estudos → Histórico de sessões: corrigir duração de sessão anterior (inclusive dia definitivo), ou marcar tempo desconhecido; confirmação, motivo e reversão. Eventos independentes em evolution.events; nunca editar fotografia original, nota original, status, horários, pausas ou evidências. Último evento por data/id prevalece; reversão restaura original. Consultas, duração do cronômetro, gráficos e análises atuais usam projeção corrigida; perspectiva histórica preserva notas originais. Finalização posterior preserva duração bruta e avalia projeção corrigida. Eventos são mesclados na sincronização. Durações incomuns são sinalizadas, nunca corrigidas automaticamente. Início estruturalmente intocado.

Perfil → Estudos → Histórico de sessões reutiliza field/org-tools/pref-select/org-filters, lista expansível e paginação. Todos os registros efetivos (incluindo parciais/não realizados/sem duração), ordenação por data e duração, pesquisa sem acentos, filtros por período, duração em minutos, situação, origem, matéria, área, ciclo, pasta, retificação. Dados ausentes não inventados: actualTime é início informado; startTime é planejamento; startedAt/finishedAt pertencem ao cronômetro, não inferir fim por duração. Sessões de cronômetro dividido não herdam horários como se fossem próprios. Detalhes acessíveis também no histórico do cronômetro; retificação mantém regras 5.95. Início e histórias dos orientadores fora do escopo. Nenhuma migração dos registros.

Eventos sucessivos de duração recebem timestamp estritamente crescente por sessão, inclusive no mesmo milissegundo. Projeção corrigida utilizada nas consultas e recordes; tempo desconhecido não recupera duração bruta do cronômetro no relatório para o Conselho. Registro original e nota histórica preservados. Testar fluxo integrado de fechamento → retificação → estatísticas de período, estudos, Orientador e reversão, sem necessidade de retificar novamente. Caso duração antiga ainda apareça, identificar a consulta exata; totais de várias sessões podem não equivaler à duração de uma sessão.

O DOM HTML pode sobrescrever form.id com um controle name=id. Identificar formulário pelo atributo getAttribute('id'), usar sessionId como nome do campo oculto e cancelar navegação nativa antes de validar. Confirmar que o evento salvo está efetivo antes de fechar o modal. Testar primeiro envio, nova correção, tempo desconhecido, persistência após recarga, reversão e ausência de navegação nativa. Não alterar os registros originais nem a interface Início.
- Retificar é evento independente, não editar original, nota definitiva, horários ou pausas. Tempo desconhecido não equivale a zero. Todos os consumidores atuais devem usar projeção corrigida; a perspectiva histórica conserva notas originais.
- Verificar fluxo integrado: primeiro envio, recarga, segunda correção, correção no mesmo milissegundo, reversão, desconhecido, fechamento, estatísticas, Orientador e Conselho. Não fechar modal antes de confirmar persistência; impedir submit nativo.
- Código: stage7 (tempo), stage4 (avaliação/projeção), stage11 (histórico), stage9 (Conselho), stage5 (merge); conferir consumidores stage3.
- Testes: study-correction, correction-integration, browser-study-correction, session-history, browser-timer, stage7, study-real, sync-devices.
