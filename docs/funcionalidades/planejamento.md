# Planejamento, Agenda e disponibilidade

Ambiente de organização e decisão, não execução. Agenda e Estudos são seções diretas. Semana domingo–sábado, primeiro acesso é limite de navegação; dias anteriores na semana inicial ficam inativos. Agenda permite consultas e organização por data, sem concluir/desconcluir tarefas.

## Contratos
- Focos pertencem a datas específicas; não migram silenciosamente. Remanejamento explícito preserva origem.

- Tarefas secundárias continuam acessíveis enquanto pendentes; prioridade e prazo são atributos próprios. Não confundir tarefas flexíveis com focos diários. Rotinas têm ocorrências programadas e histórico por identidade.

- Disponibilidade configurável por semana/data, incluindo descanso e exceções. Preservar conflitos e avisos sem remanejar automaticamente.

- Não concluir/desconcluir atividades na Agenda. O Início permanece o local de execução, preservando os fluxos existentes de revisão definitiva.

pesquisa exata por palavras normalizadas primeiro, aproximações somente sem resultado exato, respeitar filtros. Destaque é independente de prioridade e arquivo, protege contra exclusão direta e retenção. Cópia cria nova identidade sem execução. Rotinas reutilizam frequência existente; exceções apenas futuras, registros já informados e datas fechadas protegidos; liberar período em curso preserva parte passada. Diário usa planner.dayJournal existente, consulta paginada por data/texto; balanço usa snapshot sem reavaliar. Mensagem pessoal tem data e modo de entrega; recebimento quando o Início está no dia atual, inclusive atrasadas; confirmação explícita, opção guardar no diário. Sem mensagens em segundo plano nem recorrência nesta versão. Sem mudança nos critérios de notas.

consulta de estudos e agenda respeita primeiro acesso em botões, setas e seletor de data. Semana inicial pode conter dias anteriores, inativos, sem ações. Não confundir limite de navegação com eliminação de registros existentes; nenhuma migração de dados.

disponibilidade habitual com períodos temporários não sobrepostos nos mesmos dias; exceção pontual tem precedência. Horas declaradas livres não sofrem novo desconto, faixas descontam a união das ocupações. Compromisso semanal agrupa horários, vigência e exceções: suspensão remove horários habituais, adição pontual pode coexistir, substituição atua nos dias habituais. Alterações preservam dias fechados, e edições de grupos mantêm versões anteriores. Não agendar automaticamente nem inferir metas de estudo.
- Retenção de secundárias concluídas: 2–12 meses ou Nunca excluir (valor 0). Nunca excluir desativa apenas exclusão automática. Preservar reabertas e snapshots, não restaurar apagados. Agenda → Exibição → Retenção, compartilhada.
- Disponibilidade é tempo livre; descanso não impede estudo. Exceção pontual precede período temporário e habitual. Evitar desconto duplo. Não criar estudo automaticamente.
- Agenda usa busca paginada e histórico sob demanda; arquivo de consulta é reversível e independente do estado de execução.
- Estudos: grade desktop uniforme 4+3, scroll interno quando necessário; abre na data atual/consultada, menu contextual e edição em lote. Mobile segue [design](../design.md).
- Diário e mensagens futuras: [documento próprio](diario.md).

Código: app.js, stage2, stage3, stage6, stage10. Testes: browser-schedule, browser-planning-boot, browser-area-sections, browser-study-folders, stage2, stage6, stage10, folder-integration.

O atalho existente de descanso registra exceção na data selecionada, ou ausência por compromisso externo, com motivo opcional. Não apaga atividades nem modifica descanso recorrente. Estudo realizado em dia destinado ao descanso é classificado como dia útil nas análises.

- Datas futuras permitem planejamento e consulta, mas não registro de execução de foco, tarefa secundária ou rotina. Bloquear situação e duração real tanto na interface de Início como na gravação; datas anteriores abertas mantêm o fluxo de revisão e datas fechadas permanecem protegidas. Remanejamento e edição futura permanecem permitidos.
