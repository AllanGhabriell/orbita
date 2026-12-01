# AGENTS.md — instruções permanentes para manutenção do Órbita

Estas instruções se aplicam a qualquer IA, agente ou colaborador. Leia-as antes de editar. A solicitação atual e a autorização explícita do proprietário delimitam a intervenção. Pedidos para discutir, compreender ou simular não autorizam publicação.

## Leitura obrigatória

1. [Princípios do produto](docs/principios.md)
2. [Regras de negócio e contratos](docs/regras-de-negocio.md)
3. [Orientador e avaliação](docs/orientador.md), se tocar em evolução, feedback, metas, notas, rotinas, tarefas ou estudos.
4. [Arquitetura e mapa de código](docs/arquitetura.md)
5. [Design e linguagem](docs/design.md)
6. [Manutenção, testes e publicação](docs/manutencao.md)

ESCOPO.md, CHECKLIST.md e PROGRESSO.md documentam etapas anteriores; não os trate como especificação atual quando divergem do código ou destas instruções. Examine implementação, testes e consumidores indiretos. Não invente dados, testes, citações ou requisitos.

## Restrições essenciais

- Desenvolvimento acadêmico é o propósito central. Estudos associados ao objetivo principal têm prioridade analítica. Não transformar o aplicativo em medidor de quantidade de tarefas.
- O Orientador avalia resultados, constância, evolução e contexto. As quatro personalidades devem produzir exigências distintas, não somente textos diferentes. Não reduzir nota perfeita artificialmente.
- Não expor mecanismos da avaliação (pesos, fórmulas, limiares, tolerâncias, penalizações ou condições de seleção) em UI, configurações, README, tooltips, diagnósticos ou mensagens. Explique fatos concretos e ações, não o algoritmo. Mantenha parâmetros implementados e testes como referência técnica; não duplique tabelas de pesos em documentação pública.
- Citações são trechos existentes com fonte identificável, nunca invenções do Orientador. Diagnóstico e cobrança são textos funcionais, separados de citações. Evitar frases vazias, humilhação, privação de sono/alimentação ou incentivo à sobrecarga.
- Registros de dias encerrados são imutáveis. Mudanças no cálculo não editam fatos históricos. Não utilizar datas futuras para avaliar datas anteriores. Não confundir ausência de registro com ausência de execução.
- Preservar dados, vínculos, sincronização, acessibilidade, versões, ergonomia e identidade visual. Evitar alterações laterais. Não mudar banco ou permissões sem necessidade e autorização.
- Consultar a branch atual, revisar dependências, testar cenários normais e limites, atualizar versão e cache quando necessário, documentar mudanças relevantes e reportar falhas reais. Não declarar teste no navegador, deploy ou sincronização concluídos sem confirmação.
- O repositório e o JavaScript são públicos. Documentação para agentes não é sigilo. Não gravar credenciais, registros pessoais ou informações privadas no Git. Não publicar critérios numéricos como documentação; segredo real exige arquitetura de servidor e autorização separada.

## Antes de finalizar

Atualize documentação técnica desatualizada, sem expor funcionamento interno em textos de usuário. Informe decisões assumidas, resultados e limitações. Preserve o escopo aprovado.

- A tela Início é a referência visual e permanece protegida; não miniaturizar fontes para compactar. Avaliações definitivas anteriores são imutáveis; alterações de critérios somente prospectivas. Remoção de conteúdo não deve eliminar fatos históricos relevantes; implementar retenção apenas com migração e testes seguros, sem apagar pendências.

- Planejamento é ambiente de decisão, análise e reflexão; Início é execução. Mensagens pessoais programadas são exceção opcional e não modificam layout habitual quando ausentes. Verificar versão visível desktop e mobile com a versão interna; evitar layout legado transitório.

- Diário é recurso integrado à Agenda, não uma aba separada: cada data pode ter título e múltiplas notas; preservar conteúdo legado e avaliações. Ações redundantes de Estudos ficam em menus contextuais, sem eliminar arraste nem acesso por teclado/toque. Rotinas podem ser ocultadas de Tudo, sem modificar execução.

- Modo livro do Diário é somente leitura, com folhas uniformes, paginação automática sem perda de conteúdo, transição e som opcional. Não modificar registros ao paginar; edição de dias antigos continua disponível.

- Organizar é configuração simples e pesquisável; manter Atividades, Estudos e Modalidades, filtros compactos sob demanda, listas com limite de altura, menus contextuais e formulários com identidade visual do Início. Não alterar Início ou execução para compactar Organizar.

- Planejamento em produção só renderiza com bootstrap pronto e módulos da mesma release. Manter cache versionado exato, sem fallback para layout antigo. Testar com módulo atrasado; nunca apagar dados do usuário para atualizar cache.

- Perfil e Evolução é consulta e análise; limitar listas, preservar avaliações e fatos, distinguir ausência de registro de zero, manter dicas pedagógicas separadas da cobrança e relatório do Conselho no fim.

- Gráfico de tempo permanece em linhas contínuas de cores distintas; não converter lacunas em zero. Durações de estudos são minutos, C.hoursLabel recebe horas; testar unidade de exibição sem modificar dados.

- Na 5.64, continuidade visual do gráfico é permitida por curvas suaves entre pontos conhecidos, com pontes sólidas mais finas para lacunas; não estimar, armazenar ou exibir valores fictícios nem extrapolar além dos registros.

- 5.65: sessões de estudo planejadas são informação de consulta, não critério de nota. Priorizar minutos efetivos e ritmo comparável; não confundir ausência de registro com zero. Gráfico principal de tempo real; comparação recolhida. Focos vinculados não perdem responsabilidade. Preservar avaliações definitivas e Início.

- 5.66: o atalho Configurar do Início abre Planejamento → Estudos na data consultada; o atalho Estudos de Organizar permanece na biblioteca. Etapas pertencem à lista de objetivos e não a um painel separado. O Orientador pode apresentar avaliação provisória dos registros explícitos de hoje sem fechar o dia; se não houver nota atual, identifica a última nota disponível das semanas recentes, sem confundi-la com a atual. Não modificar snapshots nem tratar planejamento ou pendência em aberto como falha.

- 5.67: o Orientador é longitudinal por padrão, do primeiro acesso ao presente. Nota geral e comunicação são produzidas a partir dos fatos da trajetória, não da nota semanal nem de uma média das notas anteriores. Notas periódicas e consultas opcionais são independentes. Considerar contexto, disponibilidade, descanso programado, pausas justificadas ou não, recorrência, consequências, estudos, focos, rotinas e tarefas. Descanso necessário não é falta; frequência merece análise, e prejuízo exige evidência. Não reiniciar nota em mudança de semana/mês/ano. Não inferir fatos históricos de configurações atuais. Preservar Início, snapshots e metas anteriores.

- 5.68: atualização autorizada deve chegar à main; branches auxiliares são desenvolvimento, não entrega. Verificar versão na main e Pages separadamente; comunicar regressões e bloqueios sem inventar resultados. Navegação por datas nunca antecede o primeiro acesso (semana inicial permanece visível, dias anteriores inativos). Toque curto em ↑/↓ muda nível; pressão contínua rola sem mudar nível; indicador transitório com fade, sem borda permanente. ←/→ navegam abas em Organizar/Perfil. Organizar abre em Estudos, depois Modalidades, Atividades. Configurar do Início abre Planejamento de estudos na data consultada e rola suavemente até o cartão; não mudar o visual do Início.

- 5.69: pastas de estudo são opcionais e exclusivas de Organizar → Estudos. Ciclos soltos continuam válidos. Uma pasta agrupa ciclos; não introduzir pasta aninhada, nova aba ou indicador no Início sem autorização. Mover/reordenar preserva IDs, rotação vigente, sessões e snapshots. Cópia replica apenas estrutura com novos IDs. Excluir pasta solta ciclos; arquivar pasta é organização, não arquiva ciclos automaticamente. Pausa individual impede nova rotação/planejamento pelo contrato de disponibilidade existente, sem apagar sessões agendadas; reativação explícita. Usar componentes e menus existentes, alternativa por toque e teclado. Testar merge por ID e integridade dos vínculos.

- 5.70: pasta é somente organização; filtros e agrupamentos por ID consultam a composição atual, sem alterar histórico, rotação, lembretes ou avaliações. Campos de pasta ausentes quando não há pastas. Preferências de filtro por seção locais ao dispositivo; IDs removidos retornam a Todos. Início permanece protegido; Configurar abre o planejamento completo. Ações de pasta conectam Planejamento e Perfil diretamente. Exclusão padrão mantém ciclos soltos; opção conjunta exclui apenas estruturas sem registros/vínculos, arquiva protegidas e bloqueia durante cronômetro ativo. Movimentação repetida é idempotente; validar sincronização e restaurar estrutura se salvar falhar.

- 5.71: menus de três pontos devem ter aproximadamente quatro ações principais diretas quando aplicáveis (Editar, Copiar, Arquivar/Reativar, Excluir), sem inventar ações para preencher quantidade. Remover atalhos redundantes de contexto (Abrir pasta, Adicionar matéria/assunto onde já há botão). Agrupar somente por afinidade, no máximo um submenu aberto; sem ícones decorativos, texto curto, perigo diferenciado, navegação por teclado e toque. Submenu lateral quando couber no desktop, expansível em telas menores. Não alterar execução, dados ou disposição/atalhos da tela Início; autorização desta versão abrange somente conteúdo dos menus abertos, não seus acionadores ou modalidades de pausa.

- 5.72: filtros de pasta só oferecem Sem pasta se houver ciclos elegíveis ou registros independentes pertinentes à seção. Formulários consideram ciclos elegíveis (incluindo ciclo em edição); consultas preservam histórico independente. Se o último item solto mudar, filtro memorizado inválido volta para Todas; sem pastas, nenhum seletor. Não alterar associação ou histórico por filtros. Nenhuma interface legada deve ser apresentada durante boot; aguardar estilos e módulos completos da mesma versão em todas as áreas, então renderizar a seção definitiva uma vez. Preservar layout/atalhos do Início e o padrão de menus 5.71. Testar inicialização atrasada e navegação desktop/mobile.

- Candidata próxima versão: disponibilidade é tempo livre, nunca meta de estudo. Edição coletiva explícita, seleção compacta e ajuda sob demanda. Compromissos são contexto e organização; descanso não impede estudo. Preservar contratos históricos e não duplicar descontos. Exclusões de pastas/ciclos oferecem recuperação temporária, sem substituir modificações concorrentes. Não expor mecanismos internos na interface. Início protegido. Validar regressão em Chromium antes da main; exceções de compromissos e revisão longitudinal adicional ainda pendentes.

- Toda atualização autorizada deve ser entregue à branch main; branches auxiliares servem apenas para desenvolvimento e validação. Não considerar uma PR aberta como entrega. Conferir a publicação separadamente.

- Preferências: Dados é a primeira aba e abertura padrão. Conta, login/logout e estado de sincronização visíveis; cópias e detalhes em grupos compactos. Redefinição deliberadamente protegida por navegação avançada e transcrição; não confundir limpeza local e exclusão da nuvem. Não implementar remoção remota sem protocolo seguro e testes. Feedback em Sobre: nunca afirmar entrega sem confirmação de serviço de e-mail; não gravar credenciais no Git. Usar componentes compartilhados, textos breves e manter Início protegido. Entrega autorizada sempre na main.

- Preferências: reaproveitar os controles reais do Início, inclusive tipografia e escala; corrigir seletores CSS que restringem estilos a uma única tela. Foto da conta Google sempre visível quando fornecida. Sobre usa expansões na própria tela, com guia por área e subtemas, e biblioteca de fontes verificáveis em idiomas distintos. Distinguir pesquisa, divulgação, palestra e ferramenta; não prometer que uma técnica funciona em todas as situações. Não expor pesos ou lógica de avaliação. A transcrição de exclusão local alterna entre trechos breves dos cadernos ENEM 2026, mantendo a frase durante a digitação. Início protegido.

- 5.76: atalhos fixos sem configuração ou dicas visuais; lista somente em Preferências → Interface → Utilização. Números 1–6 navegam, I também abre Início. Bloquear digitação, seleção textual, modais, menus e repetição automática; preservar teclado nativo. P soma cinco minutos de descanso sem registrar estudo nem retomar automaticamente. Loader orbital centralizado somente durante boot, com movimento reduzido. Referências acadêmicas seguem mesma formatação, sem destaque de autoria pessoal.

- 5.77: baixar módulos em paralelo com preload versionado, executar em ordem e manter barreira contra interface legada. Dados locais válidos não aguardam IndexedDB nem rede; quando ausentes/inválidos aguardar recuperação local antes de inicializar. Operações de persistência e recuperação aguardam IndexedDB internamente. Sincronização começa após primeira renderização, com proteções e histórico intactos; atualizar DOM inteiro somente quando necessário. Preferências navegam por ←/→ sem interferir em formulários, e expansões têm hierarquia visual própria. Dourado do dia atual exclusivamente em Planejamento → Estudos, restaurado removendo sobrescrita posterior.

- 5.78: identidade clara azulada em `theme-light.css`, exclusivamente sob `body[data-theme="light"]`; não alterar tema escuro, geometria, visibilidade ou comportamento. Preservar cores personalizadas, semântica dos estados e dourado do planejamento. Validar contraste e regressão em Chromium antes de entregar à main.

- 5.79: personalidades têm identificação própria; preservar os critérios do Exigente. Mudanças de comunicação são imediatas e critérios diários prospectivos; notas fechadas imutáveis. Alternâncias permitidas; intervenções do Implacável raras, voluntárias e sem exposição de critérios. Sons e efeitos opcionais e subordinados ao cronômetro. Preservar layout do Início fora da identificação recolhida autorizada.

- 5.80: ambientação do Implacável permanece enquanto ativo, configurável (normal/discreta/intensa), independente de efeitos e critérios. Reativação produz transição temporária; respeitar movimento reduzido. Sons de interação opcionais e separados de alarmes. Diário simula escrita e borracha por eventos reais de edição, sem alterar texto; reutilizar motor sonoro do cronômetro, com prioridade de alarmes. Preservar layout do Início e tema habitual.

- 5.81: preservar cores globais do Órbita em todos os perfis. Implacável tem assinatura localizada e entrada cinematográfica opcional com personagem. Troca de Orientador em menu reservado, seletor de personagens, sem edição comportamental do Implacável. A visão atual reinterpreta o histórico sem sobrescrever notas definitivas. Comparações sob demanda. Somente Implacável intervém durante estudo: pausa manual antecipada pode mostrar comando com tempo real/restante, pausa é imediata e pode ser mantida; pausa prolongada pode emitir aviso teatral uma vez, sem impedir recuperação, sem humilhação ou fatos inventados. Alarmes e acessibilidade têm prioridade.

- 5.82: avaliação centralizada em stage4, escolha sincronizada de perspectiva atual (padrão) ou histórica. Nunca alterar snapshots ou weekRatings ao trocar perspectiva. Todas as notas visíveis e relatórios usam a escolha; dados factuais invariáveis. Comparação individual dentro da identificação existente na análise diária expandida. Citações e mensagens autorais têm identificadores estáveis e memória compartilhada por data/contexto; autoria explícita. Eventos do Implacável são contextuais, espaçados, opt-in pelo perfil, sem forçar aumento de carga ou interromper sessão ativa. Recompensas e bordas só aparecem após desbloqueio real; não mostrar critérios ou coleção bloqueada.

- 5.83: disponibilidade temporária por períodos e dias da semana, com exceções pontuais prioritárias; compromissos recorrentes admitem vigência, outros horários, suspensões e alterações. Preservar históricos e evitar desconto duplicado. Trocar Orientador diretamente por identidade; personalização de comunicação discreta e indisponível no Implacável. Aplicar rigor efetivo às falhas registradas, sem confundir pendências flexíveis com falhas. Datas comemorativas são escopo futuro, não implementar sem autorização.

- 5.84: correção exclusiva do carregamento. Toda troca de release deve alinhar também os identificadores internos de app.js, stage3.js, stage10.js e stage11.js, além de boot, HTML, cache e testes. O teste de release verifica os módulos protegidos pelo bootstrap antes de publicar. Nunca remover a proteção de versões nem apagar dados para corrigir incompatibilidade.


## 5.85 — Bastidores e identidade do Orientador
Diálogos ficcionais autorais, independentes de notas, dados e sugestões. Somente Preferências → Sobre e Preferências → Orientador (incluindo seletor aberto explicitamente). Sobre tem conversa semanal sorteada sem repetição recente e reações ocasionais a visitas; recarga não troca a conversa semanal. Aviso local discreto, sem toast global, som, modal automático, recompensas ou catálogo. Reações temporárias voltam ao diálogo semanal; histórico leve exclusivamente local neste navegador, sem sincronização ou dados de estudo. Admissão inicial ao Implacável mantém confirmação e termo originais, acompanhados de falas dos colegas; mudança confirmada apresenta despedida e recepção contextual. Apresentações em primeira pessoa, perfis distintos, SVG existente, CSS localizado e redução de movimento. Não inserir Bastidores em Início, cronômetro, planejamento, evolução ou outras áreas. Não alterar avaliação, protocolo de compromisso, histórico nem banco. Personalidades: Compreensivo acolhedor, Equilibrado analítico e mediador, Exigente professor rigoroso, Implacável comandante conciso e seco; humor respeitoso, sem ataque pessoal. Futuras falas devem variar sem incentivo à busca compulsiva de eventos.
