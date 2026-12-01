# Orientador — especificação de manutenção

Leia [princípios](principios.md), [fontes](mentor-quotes.md) e [fundamentação](mentor-foundations.md). O motor vigente é determinístico em stage4.js; parâmetros e testes da implementação são referência para valores exatos. Não duplicá-los em documentação pública.

## Intenção e contratos
- Avaliação diária e semanal coerentes: execução dos estudos e focos, regularidade das rotinas, evolução contextualizada e gestão de responsabilidades secundárias. Priorizar objetivo acadêmico e ciclos explicitamente vinculados ao objetivo principal vigente na data.
- Considerar ocorrências anteriores da mesma rotina, sequências registradas, frequência recente e longitudinal e recuperação. Diferenciar histórico suficiente de falta de confirmação. Rotina nunca concluída deve ser apontada nominalmente somente quando os registros sustentarem isso; não inferir comportamento em datas sem dados.
- Comparar data anterior, semanas e janelas recentes/longas com disponibilidade comparável. Reconhecer sessões, duração, crescimento e manutenção do ritmo. Não transformar conclusão antecipada em abandono nem excesso de horas em crédito para outra sessão omitida. Não exigir repetir recordes.
- Tarefas secundárias identificadas por ID e ocorrência quando recorrentes. Avaliar prioridade, prazo, idade e conclusão. Gravidade cresce com atraso; tarefas antigas importantes exigem ação. Não multiplicar pendência pelo número de aparições. Não inventar prazos.
- Compreensivo, Equilibrado, Chefe exigente e Chefe implacável alteram rigor efetivo. Desempenho perfeito não perde pontos apenas pelo perfil. Usar informações disponíveis até a data analisada.
- Preservar descanso, variação de disponibilidade e snapshots. Não preencher fatos ausentes a partir do estado atual. Avaliações provisórias podem mudar com versão ou personalidade, mas não por fatos posteriores. Avaliações definitivas armazenadas não são recalculadas; novas notas semanais consolidadas guardam valor e versão. Metas antigas têm referência própria.

## Comunicação
Mostrar nota, fatos concretos, melhoria observada e próximos passos específicos. Citar nome da rotina e ocorrências registradas não realizadas; título da tarefa e atraso; sessões e tempo real antes/depois. Não explicar ponderações, condições ou regras do algoritmo, mesmo sutilmente. Evitar repetição de cobranças e generalizações.

Citações separadas do diagnóstico: trechos reais de obras identificadas, autor/obra e tradução livre quando aplicável. Variar repertório e tom adequado ao contexto. Proibido inventar frases e atribuí-las a autores ou ao Orientador. Evitar conteúdo humilhante ou incentivo à privação de sono e descanso.

## Mapa técnico
- capture / finalize: fatos e snapshots; contexto de tarefas e vínculo de objetivo na data.
- habitPattern / habitContext: histórico por rotina e custo contextual.
- studyTrend / studyCredit: comparação temporal e crédito da sessão.
- taskHistory / assessTasks: consolidação e análise de pendências.
- dailyModel / reviewTone / visualSummary: avaliação e feedback diário.
- executionAssessment / mentorWeek: avaliação semanal, histórico e comparações.
- mentorIssues / mentorVisualData / mentorCommunication: diagnóstico, cobranças, citações e apresentação.
- weeklyStudyInsights: fatos do progresso recente.
- profiles: personalidades; mentorQuotes: repertório com referências.
- tests/stage4.test.mjs: cenários e invariantes obrigatórios.

Registros anteriores à captura de goalId e taskContext têm informação histórica mais limitada. Não reescrever snapshots antigos nem inferir ligações atuais retroativamente.


## 5.65 — prioridade à execução real (substitui a regra anterior de crédito por sessão prevista)
Planejamento de estudos é informação, não denominador da nota. Avaliar tempo real conforme histórico comparável e disponibilidade, inclusive estudos parciais; sem evidência de duração não inferir falha. Reconhecer esforço registrado sem exigir cumprimento de uma previsão nem transformar recorde em obrigação. Não penalizar número de sessões previstas ou não realizadas isoladamente. Estudos efetivamente vinculados ao objetivo mantêm relevância; compromisso de foco não cumprido permanece avaliado mesmo se associado a uma sessão. Notas definitivas guardadas não são recalculadas; metas de avaliação anteriores são identificadas como tal. A comparação semanal permanece sujeita à suficiência dos registros.

## 5.66 — Continuidade do acompanhamento
A consulta do Orientador pode usar os resultados explicitamente registrados no dia atual, sem encerrar o dia e sem atribuir falha ao planejamento ou aos compromissos ainda pendentes. A nota é provisória. Quando a semana corrente não tem nota, exibir a última avaliação disponível entre as semanas recentes, identificada pelo período e pelo caráter provisório quando aplicável. Sem histórico ou evidência, manter ausência de nota. A consolidação semanal, notas armazenadas, metas e registros definitivos continuam seguindo o contrato anterior.

## 5.67 — Acompanhamento longitudinal (substitui a apresentação semanal da 5.66)
A tela principal apresenta a avaliação geral desde o primeiro acesso até hoje. Os fatos de todo o histórico e os padrões recentes informam nota e comunicação, dando espaço à recuperação sem apagar falhas anteriores. Notas de dia e semana permanecem independentes e podem servir como sinais de evolução ou queda em condições comparáveis, não como base exclusiva. Não substituir a nota geral por nota anterior, não reiniciar por calendário, não inventar nota sem evidências.
Consultas recolhíveis permitem selecionar hoje, semana, mês, ano, histórico ou intervalo passado. Mostrar melhor/pior dia com nota disponível, registros de estudo, focos, rotinas, tarefas, pausas e motivos; comparações indicam limites da amostra. Médias de notas diárias em intervalos não equivalem à nota geral; notas armazenadas conservam o valor original. Não tratar pendências sem confirmação como falha; considerar explicitamente registradas, recorrência, disponibilidade comparável e consequências. Pausas frequentes, inclusive justificadas ou programadas, podem gerar atenção; prejuízo corroborado por resultados pode influenciar avaliação. Não presumir que justificativa seja inválida, exigir redução de descanso ou diagnosticar saúde. A ausência de snapshot limita contexto histórico e não autoriza preenchê-lo com configurações atuais.

## 5.79 — Identidade e continuidade
Manter o motor do Exigente. Personalidades têm identidade e comunicação distintas; Implacável intensifica a avaliação de falhas comprovadas. Histórico de mudanças e perfil nas novas notas definitivas; não atribuir autoria retroativa quando ausente. Mudanças prospectivas de critérios, comunicação imediata. Comparações usam rigor equivalente e fatos. Admissão voluntária e termo simbólico, efeitos temporários, desafio de sete dias com saída confirmada e retorno ao perfil anterior. Sugestões contextuais, sem troca automática por desempenho. Não expor condições de eventos especiais. Experimentar e trocar livremente; nenhum desconto pela troca.

O perfil inicial observado nesta versão serve de referência de avaliação para dias ainda abertos anteriores à primeira troca; não altera notas já fechadas nem infere autoria das antigas. A operação compreende sete dias completos de avaliação após a admissão; a comunicação muda de imediato. O retorno ocorre na data de término, inclusive ao reabrir o aplicativo mais tarde. Uma saída antecipada continua disponível.

5.80: aparência do Implacável independente do nível de rigor; transição em cada ativação explícita, sem repetição por recarga. Não alterar critérios ou notas por preferências visuais/sonoras.

## 5.81 — Perspectivas e intervenção
Cada perfil conserva critérios próprios. Nota geral considera trajetória na perspectiva ativa. Consulta de período permite comparar até 31 dias fechados recentes do recorte: nota original quando armazenada, visão atual recalculada sem persistir e perfil original quando conhecido. Não inventar notas antigas. Os três perfis comuns podem ajustar o tom de comunicação; Implacável permanece fixo, sem opção de edição. Citações preferenciais por perfil, fontes verificáveis. Intervenções exclusivas do Implacável: comandos militares, tempo registrado e restante, efeitos temporários opcionais. Descanso necessário sempre permitido; não atribuir culpa, intenções ou desvalor pessoal. Pausa programada e recuperação são respeitadas.

## 5.82 — Perspectivas, repertório e comando
Preferência evaluationMode com dois modos. A nota diária consulta displayRating; semana salva e média histórica mantêm avaliações originais; perspectiva atual reinterpreta dias e semanas sob o perfil ativo. Consultas, gráficos e relatório do Conselho usam o mesmo motor. A nota geral longitudinal é a referência atual; no histórico, mostrar média histórica das avaliações diárias disponíveis, sem confundir com a avaliação longitudinal. Fechamentos e metas históricas permanecem intactos. Comparação no fim da análise diária, ao abrir identificação do chefe, sem novo botão. Citações com fontes e traduções livres, autorais marcadas Órbita; registro de seleção por data/contexto compartilhado, evitando reutilização enquanto houver alternativas pertinentes. A coleção é finita e recircula quando esgotada. Eventos espontâneos somente Implacável: recuperação, honras, correção, prestação de contas, recuperação física e desafio voluntário. Usar fatos e objetivo cadastrado, somente datas comprovadas; distinguir ausência de registro. Recompensas exclusivas exigem registros efetivos, persistem ao trocar perfil e não anunciam opções ainda bloqueadas. Nunca exibir critérios, sorteio ou limiares.

## 5.83 — Rigor e acesso
Identidade do orientador abre o seletor diretamente em Preferências; a personalização de comunicação fica recolhida e não está disponível para Implacável. Perfil efetivo controla a avaliação de tarefas, inclusive não realização registrada. Pendência flexível sem evidência de descumprimento não equivale a falha. Perspectiva atual recalcula sem persistir, perspectiva histórica mantém as notas definitivas.


## 5.85 — Bastidores e identidade do Orientador
Diálogos ficcionais autorais, independentes de notas, dados e sugestões. Somente Preferências → Sobre e Preferências → Orientador (incluindo seletor aberto explicitamente). Sobre tem conversa semanal sorteada sem repetição recente e reações ocasionais a visitas; recarga não troca a conversa semanal. Aviso local discreto, sem toast global, som, modal automático, recompensas ou catálogo. Reações temporárias voltam ao diálogo semanal; histórico leve exclusivamente local neste navegador, sem sincronização ou dados de estudo. Admissão inicial ao Implacável mantém confirmação e termo originais, acompanhados de falas dos colegas; mudança confirmada apresenta despedida e recepção contextual. Apresentações em primeira pessoa, perfis distintos, SVG existente, CSS localizado e redução de movimento. Não inserir Bastidores em Início, cronômetro, planejamento, evolução ou outras áreas. Não alterar avaliação, protocolo de compromisso, histórico nem banco. Personalidades: Compreensivo acolhedor, Equilibrado analítico e mediador, Exigente professor rigoroso, Implacável comandante conciso e seco; humor respeitoso, sem ataque pessoal. Futuras falas devem variar sem incentivo à busca compulsiva de eventos.


## 5.86 — Datas especiais e memória narrativa
A data consultada no Início recebe identificação compacta opcional; tema sazonal somente quando coincide com hoje no calendário local. Calendário cultural brasileiro e acadêmico (inclui São João, Carnaval, Dia da Mentira, Namorados, Natal, Halloween); Páscoa gregoriana e datas derivadas, segundo domingo de maio/agosto. Não é calendário legal de folgas, não modifica disponibilidade, descanso, nota, registros ou compromissos. Gradientes locais, decoração breve não interativa, sem som, sem repetição por renderização, respeita movimento reduzido e cronômetro ativo. Preferências → Interface → Datas especiais: chave geral e controles de identificação, tema, efeitos, falas e eventos Implacável. Falas temáticas e eventos consultivos restritos a Sobre e Orientador, sem modal automático; variantes anuais. Linguagem dos três perfis comuns fica em Orientador → Configurações avançadas → Personalização excepcional → Personalização da linguagem; manter personalidade e rigor. Reset narrativo manual em Gerenciamento de memória, com confirmação e diálogo opcional; exclusivamente armazenamento local de Bastidores (perfis já conhecidos, admissão narrativa e diálogos). Não apagar perfil ativo, histórico de mudanças real, consentimento/compromisso Implacável, notas ou registros. A memória narrativa permanece entre atualizações e recargas. Nunca limpar pelo número da versão; somente a redefinição manual confirmada reinicia as interações. Primeira escolha narrativa do Implacável reapresenta o protocolo sem revogar autorização anterior nem trocar perfil antes de confirmar. Não alterar outros componentes do Início. Testar mudança de data, tema, desativação, escopo e histórico.


5.87: retirada definitiva do reset narrativo automático por release. Preservar inclusive registros locais com campo release legado; manter reset manual confirmado e dados acadêmicos intactos.
