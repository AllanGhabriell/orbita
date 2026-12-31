# 6.05 — memória comportamental do Orientador

## 6.37 — Leitura e cópia de lembretes

- Observação expandida cresce conforme o conteúdo, com mais de duas vezes a altura de leitura padrão anterior; apenas textos longos exigem rolagem interna.
- Preferência em Configurações do mural > Comportamento permite desativar a rolagem interna e recuperar a expansão integral; começa ativada e permanece salva no dispositivo.
- Botão direito e menu existente permitem copiar título e observação completos em texto simples, preservando quebras de linha e a notação original. Sem modificar os demais controles.

## 6.36 — Estabilidade dos lembretes

- Gestos iniciados dentro do formulário não fecham o editor ao terminar fora; clique externo intencional respeita a proteção de edição existente. Enter no título não salva implicitamente.
- Colagem de texto explícito mantém a entrada nativa, inclusive quando a área de transferência contém uma representação de imagem; anexos de imagem continuam disponíveis.
- Observações extensas rolam dentro do bilhete, com altura limitada e posição de leitura preservada durante renderizações. Sem novos botões ou alterações nas demais áreas.

## 6.35 — Editor interligado do cronômetro

- Editor único e interligado entre horário de início, tempo estudado e tempo pausado (minutos e segundos), com prévia em tempo real e desfazer por 60 s em sessões ativas, pausadas, interrompidas ou parciais/encerradas.
- Início com `actualTime` ou `actualMin` preenchidos previamente passa a pedir confirmação ao cronometrar (usar horário/tempo informado validando conflitos ou iniciar de agora), com aviso no formulário de registro manual.
- Conflitos de horário passam a identificar a sessão sobreposta, seu intervalo, a sobreposição e o horário livre mais próximo (arredondado para cima ao segundo), com atalho para aplicá-lo. Ajuste de início suporta virada do dia (véspera) e movimentação nos dois sentidos.
- Exibição e validação de pausas alinhadas em `HH:MM:SS` (eliminando a contradição `0h00` vs. milissegundos ocultos), exigindo confirmação explícita ao reduzir pausas detalhadas e mantendo Configurações avançadas recolhidas.
- Sem alteração no layout do Início, no schema do banco ou em registros existentes.

## 6.34 — Atalhos do Diário no Início

- A leitura fica junto de Meu dia quando há notas. O atalho entre Orientador e tema abre uma nova anotação na data exibida e retorna ao Início ao salvar. A estrela de data especial permanece na data.

## 6.33 — Diário anual e editor

- Biblioteca por ano, capítulos mensais, calendário, busca, marcadores e retomada de leitura. Folha de consulta no Início apenas em datas com anotações.
- Editor com abas recolhíveis, cores adaptativas, formatos de texto e papel, fotos no corpo da nota, revisão, histórico textual e recuperação de rascunhos na aba. Quatro fontes adicionais disponíveis offline.

## 6.32 — Desfazer conclusão

- O botão Desfazer da sessão usa a mesma restauração do Ctrl+Z para a última conclusão daquela sessão, inclusive ao tocar no celular. Preserva tempo, meta, pausas e ciclo.

## 6.31 — Relatório para IA

- Perfil mantém a prévia, cópia e download TXT. Hoje e a evolução semanal aparecem primeiro, com períodos comparáveis, objetivos, resultados de questões, histórico por matéria e semanas anteriores.

## 6.30 — Cronômetro e Bastidores

- Ctrl+Z restaura a sessão cronometrada após conclusão, com fase, tempo, pausas e posição no ciclo. A espera até desfazer fica fora do estudo e do descanso.
- Bastidores mantém a conversa entre liberações e sorteia intervalos com até três episódios comuns em sete dias. Datas especiais continuam independentes. Histórico e leituras preservados.

## 6.29 — Texto acadêmico
- Removido o limite de 1.200 caracteres das observações de lembretes, no campo e no salvamento. Conteúdo original preservado, incluindo quebras de linha, Unicode e formatação por seleção.
- Apresentação compartilhada de links, comandos matemáticos, LaTeX e Markdown. KaTeX/MathML local, prévia contextual, fonte editável e cópia da notação original. Busca de registros reconhece equivalências comuns de fórmulas.
- Diário preserva links e converte fórmulas LaTeX coladas com anotação MathML; paginação mantém expressões e caracteres compostos íntegros. Cache da release inclui o módulo e dependências.
- Metadados, anexos, títulos, campos técnicos, limites de armazenamento, regras acadêmicas e sincronização mantidos.

## 6.28 — Tempo adicional e resumo diário
- Interrupção automática exibe tempo não contabilizado, com confirmação integral ao retomar ou finalizar e recuperação parcial em minutos e segundos pelo editor existente. Tempo de configuração e descanso permanecem separados.
- Aviso da meta preservado diante de interrupção e atraso do navegador, sem desrespeitar silêncio configurado; aviso interrompido encaminha à revisão do cronômetro.
- Estudos de hoje omite indicadores de parciais e não realizadas quando zerados; pausa total da data ao lado do tempo registrado, atualizada durante pausa ativa.
- Sem alteração nas regras de progressão, avaliação, configurações, sincronização ou outras telas.

## 6.27 — Especial oculto e encerramento da beta

- Acesso direto experimental retirado. Um lembrete novo com o título secreto revela uma opção comum em Sobre, sem ícone, destaque ou aviso adicional; observação, lembretes existentes, edição e datas não desbloqueiam o especial. A palavra provisória anterior não concede acesso.
- Progresso e preferências da beta reiniciados uma única vez no navegador; outros Bastidores e dados acadêmicos preservados. Após novo desbloqueio, progresso e histórico persistem normalmente.

## 6.26 — Direção musical e cadência do especial (beta)

- Trilhas de combate e emoção distribuídas conforme os acontecimentos; ambiente padrão mantido, sem cotas artificiais.
- Tempo de leitura proporcional à extensão de cada mensagem, com pausas de cena e ênfases; velocidade persistida.
- Música contínua ao avançar manualmente, aguardar ações e ajustar velocidade; entrada suave de faixa quando suportada. Pausa explícita, saída e aba oculta interrompem reprodução.
- Roteiro, seis capítulos, ações interativas, histórico e dados acadêmicos preservados.

## 6.25 — Trilhas integradas ao especial (beta)

- Três faixas hospedadas (M4A, extensão alinhada ao formato real), requisitadas sob demanda durante o especial; sem upload, pacote, teste de áudio ou ajuste de volume pelo usuário.
- Som ligado por padrão após gesto de reprodução, volume fixo, velocidade de leitura preservada; falha de áudio não impede a narrativa.
- Histórico, progresso, demais áreas e dados locais preservados.

## 6.24 — Especial interativo (beta)
- Seis capítulos com desbloqueio sequencial, replay, avanço manual e controles compactos; ritmo após cada mensagem e velocidade ajustável de 0,5× a 2×.
- Seis interações narrativas em momentos decisivos; trilha ambiente e duas trilhas especiais, som ligado por padrão e teste de áudio. Importação única do pacote local das três músicas, persistência IndexedDB, liberação dos recursos ao sair. Nenhum áudio distribuído no site.
- Sem alterações nos Bastidores comuns, calendário acadêmico, notas ou histórico anterior.

## 6.23 — A órbita silenciosa (beta)
- Especial cinematográfico de Bleach: 190 entradas em seis atos, quatro capitães, 21 marcações audiovisuais, duas janelas de trilha de 60 segundos, avatares caracterizados e narração.
- Acesso temporário em Sobre > Especial experimental · beta, reprodução, pausa, retomada, releitura, volume e trilhas selecionadas localmente (não distribuídas no site).
- Histórico integral do especial, preservação de dados e movimento reduzido; nenhuma mudança acadêmica. Desbloqueio definitivo e cosplay adiados.

## 6.22 — Referências culturais e Dia do Anime
- Especial de 78 falas sobre Naruto, One Piece, Bleach e Dragon Ball, com opiniões, críticas e humor dos quatro orientadores, em 15 de abril.
- Seis referências culturais pontuais em episódios existentes; nenhum reset de memória e nenhuma alteração de índices, notas ou rotina.
- Os especiais exclusivos de Bleach e cosplay ficam fora desta entrega.

## 6.21 — Imagens ocasionais nos Bastidores
- Três ilustrações SVG autorais em dois episódios, como anexos enviados pelo Compreensivo, com ampliação e cache offline.
- Preservação da memória, dos índices de mensagem e do histórico; demais episódios seguem apenas em texto.

## 6.20 — Imersão narrativa dos Bastidores
- Revisão das falas que negavam a realidade do universo; robôs conscientes de sua natureza, sem metalinguagem habitual.
- Encontro excepcional de quarta parede por entradas distintas em Sobre, sem avisos ou repetição após conclusão.
- Memória v2, histórico, leitura e progresso preservados; correções textuais pontuais nos episódios salvos.

## 6.19 — Reinício dos Bastidores
- Remoção definitiva dos roteiros antigos, seleção semanal e eventos de visita substituídos.
- Reinício único da memória local e descarte dos indicadores de leitura da geração anterior; nova geração preservada nas recargas seguintes. Dados acadêmicos e consentimento real intactos.

## 6.18 — Bastidores com identidade narrativa
- Repertório novo com 33 episódios principais (incluindo seis raros e duas histórias em duas partes), 17 conversas comemorativas reescritas e falas variadas, com humor, debates e personalidade própria.
- Renovação diária estável, continuidade após leitura e eventos raros sem visitas repetidas; histórico legado preservado, limite ampliado para 120.
- Balões maiores, parágrafos, agrupamento por personagem e leitura completa opcional; preserva indicadores, acessibilidade e separação do motor acadêmico.

## 6.17 — Seleção precisa no editor de lembretes
- Preserva a seleção antes da interação com a barra de formatação; sem seleção válida, não aplica mudanças.
- Checkboxes limitados às linhas selecionadas e não vazias; grupos independentes, títulos não selecionados e marcações anteriores preservados. Metadados antigos de linhas vazias deixam de produzir checkboxes.

## 6.16 — Bloqueio de execução futura dos estudos
- Sessões futuras não podem ser concluídas, iniciadas ou receber registros reais; planejamento e rotação prevista preservados.
- Validação na interface e no motor de estudos; sem reescrita automática do histórico.

## 6.15 — Lembretes e integridade das datas
- Contraste automático aprimorado e bordas opcionais nas imagens.
- Formatação de observações com prévia e marcações circulares interativas, sem conclusão do lembrete.
- Bloqueio de registros de execução de focos, secundárias e rotinas em datas futuras; planejamento preservado.

## 6.14 — Encerramento após atingir a meta e rótulo de revisão
- O rótulo existente da sessão pendente distingue Estudo previsto de Revisão prevista, sem novos elementos ou mudanças na execução.
- Encerrar parcial fica indisponível a partir da meta efetiva; conclusão preserva todo o tempo registrado e o avanço aplicável do ciclo.
- Validação também no comando de encerramento, sem alterar pausas comuns, duração ou histórico.

## 6.13 — Data de criação nas conversões de lembretes
- Focos e secundárias criados a partir de lembretes usam a data/hora da conversão, não a idade do lembrete.
- Corrige o contador das atividades abertas legadas quando o evento de criação está disponível, sem reescrever registros históricos. Mantém observação, vínculo, agendamento e regra de alternância entre atividades.

## 6.12 — Narrativa integrada do Orientador
- Orientações em texto contextual, com assuntos conectados, fatos observados, memória de consulta e recomendações coerentes por personalidade.
- Quadro de leitura com rolagem interna, categorias variáveis e ausência de elogios artificiais; preservação das avaliações e notificações.

## 6.11 — Orientações e novidades discretas
- Agrupamento de orientações por finalidade, consulta automática e acompanhamento silencioso.
- Bolinhas em Perfil e evolução/Orientador e Preferências/Sobre; sinalização dos Bastidores configurável em Interface. Sem novos pop-ups ou sons.

## 6.10 — Descanso e avaliação
- Classificação pela execução, descanso e ausência justificada; filtros nas estatísticas e reconhecimento da excelência.
- Acompanhamento de descanso adicional e matérias ativas, com rigor por perfil e preservação das avaliações originais.

## 6.09 — 05/12/2026
- Correção básica por diferença de tempo e editor avançado de horários e períodos, com prévia e histórico de ajustes; preservação do cronômetro original.
- Suspensão administrativa durante configuração, retorno ao estado anterior e destaque opcional dos intervalos corrigidos em Preferências → Interface.

## 6.08 — 03/12/2026
- Central de orientações recolhível com navegação manual, leitura individual e feedbacks separados por assunto; linguagem objetiva e próxima do perfil ativo.
- Observações de compromissos e reorganização repetida de sessões, sem mudança de notas, critérios ou snapshots. Consultas estatísticas preservadas; removida redundância do parecer geral.
- Registro de leitura mesclável e nova validação de release e regressão da central.

## 6.07 — 03/12/2026
- Correção de abertura: alinhamento de todos os módulos, incluindo mobile.js, sem limpar dados locais.
- Instalação do cache verifica inicializador e módulos protegidos antes de ativar; falha preserva cache anterior. Diagnóstico de abertura e tentativa segura.
- Ferramenta de versionamento conjunto e pré-validação obrigatória antes da main; regressão de módulo desatualizado.

## 6.06 — 03/12/2026
- Parecer geral desenvolvido com fatos históricos, evolução, compromissos e orientação por perfil; recomendação de orientador deslocada para o fim da seção.
- Histórico de metas confirmadas, comparação de mudanças na mesma semana e sincronização de eventos; sem recalcular notas ou alterar snapshots.
- Falas autorais mais diferenciadas e referências científicas no Sobre, com limites da evidência.

- Acompanhamento de pausas, duração da sessão, encerramentos parciais e retomadas; observações por matéria e contexto opcional no fechamento.
- Memória de orientações efetivamente apresentadas, alternância de assuntos, recorrência, recuperação e intensificação contextual. 108 falas autorais adicionais para quatro perfis, sem atribuições falsas.
- Ajuste longitudinal conservador para recorrência corroborada; descanso, contexto, dados ausentes e avaliações definitivas preservados. Registro de eventos e memória sincronizável, sem alterações estruturais na tela Início.
- Testes de comportamento, comunicação, cache e regressões simuladas.

# 6.04 — linguagem do Orientador

- Revisão das 148 falas autorais e avisos de fechamento, cronômetro, preferências, títulos e diagnósticos; linguagem natural e personalidades preservadas, sem vincular condutas à pontuação.
- Redação antiga do feedback exibida por uma camada de apresentação, preservando snapshots e notas originais. Motor de avaliação e critérios inalterados.
- Teste automatizado de comunicação e regressão do cache. Sem mudança de layout ou fluxo de execução.

# 6.03 — Orientador narrativo e trajetória

- Feedback do fechamento relaciona a execução aos dias anteriores; fala visível, fatos e citações separados. Catálogo inicial de 25 eventos e 148 falas autorais; seleção estável e persistência nos novos fechamentos.
- Avaliação geral distingue evolução, regressão, recuperação, constância, inatividade e contexto; alterações de nota longitudinal dependem de evidência comparável, sem transformar recorde em obrigação ou reescrever avaliações definitivas.
- Indicadores históricos separados do discurso. Sem alterações de esquema ou layout do Início.

# 6.02 — coerência da avaliação do Orientador

- Avaliação de compromissos não concluídos após o término da data, sem aguardar revisão; falha explícita pesa imediatamente, esforço parcial preservado. Estudo comparado com histórico e compromissos efetivamente não cumpridos; previsão futura e descanso legítimo não são penalizados.
- Perspectiva atual inclui dias anteriores ainda em revisão; notas definitivas e estados originais permanecem intactos. Regras dos perfis mantêm rigor distinto. Sem mudança de esquema ou interface do Início.
- Testes isolados de regressão e consistência do motor; CI completo e Pages exigem verificação independente.

# 6.01 — histórico de ações (candidato)

- Motor transversal de desfazer/refazer no computador e oferta móvel de 10 segundos exclusivamente após exclusão efetiva e reversível; criação, edição e arquivamento sem oferta móvel.
- Preserva anexos, vínculos, IDs e trilha de auditoria; recusa reversão quando há fechamento, exclusão definitiva, alteração externa ou cronometragem incompatível.
- Exclusão definitiva de foco/tarefa, retificações definitivas e operações assíncronas não foram convertidas para reversão global nesta etapa.

# Changelog

## Revisão documental 1.0 — base 6.00 — 2026-12-01
- Consolidada a entrada AGENTS e índice temático; regras vigentes separadas do histórico.
- Documentação de funcionalidades, dados, testes, preferências e limitações.
- Corrigidas contradições documentais conhecidas sobre datas especiais, swipe mobile, gráficos e avaliação.
- Preservados arquivos originais byte a byte no [snapshot 6.00](docs/historico/README.md). Nenhuma alteração executável ou de banco; versão permanece 6.00.
- Escopo: revisão documental; não representa nova homologação funcional.

## Últimas versões executáveis (registro anterior)
| Versão | Mudança |
|---|---|
| 6.00 | Personalização de datas apenas em Preferências |
| 5.99 | Foco visual do contêiner do Início |
| 5.98 | Envio do formulário de retificação |
| 5.97 | Consistência da retificação |
| 5.96 | Histórico de sessões |
| 5.95 | Retificação de duração |
| 5.94 | Estatísticas |
| 5.93 | Datas especiais |
| 5.92 | Preferências exclusivas do Implacável |
| 5.91 | Bastidores longos |
| 5.90 | Claro mobile e retenção sem prazo |

O histórico completo anterior, inclusive evidências e ressalvas, está em [PROGRESSO original](docs/historico/6.00/PROGRESSO.md), [manutenção original](docs/historico/6.00/docs/manutencao.md) e [AGENTS original](docs/historico/6.00/AGENTS.md). Não reclassificar testes previstos como executados.
