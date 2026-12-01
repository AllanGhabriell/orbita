# Manutenção e publicação

1. Leia AGENTS.md e documentos pertinentes. Confirme escopo e autorização.
2. Confira branch main e versão atual. Não sobrescrever alterações concorrentes; manter mudanças ligadas ao pedido.
3. Examine origem dos dados, consumidores e testes. Preserve compatibilidade, IDs e snapshots; sem migração de banco por conveniência.
4. Execute verificações de sintaxe, lógica e, para interface, Chromium. Teste sucessos e falhas, casos sem registros, dias fechados e temas/tamanhos relevantes.
5. Atualize ORBITA_VERSION em boot.js, versão visível em index.html e referências versionadas/cache em boot.js, index.html, sw.js e testes. Atualize documentação sem expor motor.
6. Commit descritivo e atualização não forçada da branch. Verifique separadamente GitHub Pages e workflow de testes.

## Testes

Node.js 22+; Chromium/Chrome para testes reais. Workflow instala puppeteer-core@24.
```sh
node --check stage4.js
npm install --no-save --no-package-lock puppeteer-core@24
node --test tests/*.test.mjs
```
Asserções simuladas não substituem testes reais no navegador nem validação de login/sincronização. Pages publica independentemente do workflow de testes. Consulte resultados e logs.

## Limites operacionais
Aplicação depende de permissões do navegador para som, notificações e instalação; avisos novos com navegador fechado exigem infraestrutura adicional. Para Supabase, consulte CONFIGURAR_SUPABASE.md e migração existente. Nunca divulgar segredos. Não declarar banco ou conta alterados sem execução e verificação. Não expor avaliação em UI/README/configurações; detalhes numéricos estão no código/testes e precisam de backend privado para sigilo real.

ESCOPO.md, CHECKLIST.md e PROGRESSO.md são registros de etapas anteriores. Comportamento vigente deve ser verificado nestes documentos, código, testes e solicitações autorizadas. A versão 5.33 reorganizou avaliação, citações e documentação de agentes. Sem migração SQL.

A versão 5.34 separa o término automático da data da revisão definitiva, preserva a avaliação no snapshot e permite recolher indicadores de estudos. A preferência visual é local ao navegador. Não altera o banco nem reprocessa registros definitivos antigos.

A versão 5.35 melhora a apresentação do balanço diário e armazena suas seções junto à avaliação definitiva. Snapshots antigos conservam texto e pontuação; a apresentação separa frases e elimina repetições literais sem reavaliar o registro.

A versão 5.36 simplifica a navegação do Início, remove atalhos redundantes e reorganiza o mural com suporte a imagens no título e na observação. Mantém imagens anteriores no campo original e não requer migração SQL.

A versão 5.37 adiciona reconhecimento de links, seleção por atalhos restrita ao mural, apito manual de cinco segundos e coordenadas independentes para ícone e painel. O modo manual é armazenado separadamente dos modos contínuo e intervalo existentes; uma configuração antiga de som contínuo não é migrada automaticamente. Sem migração SQL.

A versão 5.38 incorpora o controle de visibilidade dos indicadores ao título Estudos de hoje e usa um ponto independente de inserção do cronômetro para preservar sua exibição com indicadores recolhidos. Conserva a chave local de preferência e não modifica registros. O teste de navegador também passa a esperar o modo manual de apito introduzido na 5.37.

A versão 5.39 acrescenta navegação contínua por pressão nas setas do Início e destaque textual da data corrente. O controle de pressão é independente dos elementos recriados na renderização, termina em soltura, cancelamento, mudança de rota, perda de foco ou limite inicial. A atualização da virada do dia também redesenha o destaque caso a data selecionada já coincida com o novo dia. Sem mudança de dados ou banco.

A versão 5.40 acrescenta atalhos H/I com proteção de edição, modais e menus, dicas de hover e apresentação discreta dos controles de visibilidade. A preferência de exibição permanece em settings.visibilityControls (hover por padrão, always opcional), sem alteração dos filtros ou registros existentes. Sem migração SQL.

A versão 5.41 substitui o dourado por texto normal na data corrente e tom discretamente atenuado nas demais datas, em ambos os temas. Alteração exclusivamente visual; a revisão de sincronização e do mobile permanece separada.

A versão 5.42 corrige a navegação contínua: captura o ponteiro no contêiner estável antes de recriar os controles, avança imediatamente no pressionamento, mantém a repetição até soltar e evita o clique duplicado. Acrescenta teste isolado com mouse e toque no navegador. Sem alterações na sincronização ou nos registros.

A versão 5.43 consolida aceleração do teclado, correção de foco, estado real de sincronização e rolagem mobile. Preferências visuais e data são ignoradas na comparação de conteúdo compartilhado e preservadas ao baixar uma revisão. Documentos antigos conservam a estrutura; metadados antigos são atualizados após confirmação segura. Divergências reais permanecem em conflito, sem sobrescrita automática. Recuperação periódica e manual mantêm o controle de versão do RPC. Nenhuma migração SQL.

A versão 5.44 integra registros por ID e ocorrências por chave, comparando a última revisão confirmada com as versões local e remota. Sem base confiável, ausência não implica exclusão. Escolhas individuais são revalidadas contra a revisão da nuvem e o estado local antes de integrar. Backups de recuperação ficam no IndexedDB do aparelho e são exportáveis; se a gravação de recuperação falhar, a integração é interrompida. Divergências de snapshots definitivos e vínculos incompatíveis bloqueiam a integração. Preserva CAS e SQL existente. Sem migração de banco.

A versão 5.45 compacta a resolução de conflitos, mantém a escolha por registro e resolve metadados de visualização/entrega do Orientador sem perguntar ao usuário. Metas e preferências explícitas continuam protegidas por comparação. Não altera snapshots nem banco. A seleção em massa afeta apenas divergências e exige confirmação final.

A versão 5.46 altera somente a apresentação e interação do indicador de conexão: expansão horizontal, detalhes por ativação explícita, aviso persistente offline/deslogado. Não altera lógica de integração, registros ou banco. Cache renovado e regressões de interface/estado testadas.

A versão 5.47 corrige a ancoragem do mural na abertura, sem modificar registros, vínculos, sincronização ou banco. O painel já aberto não é reposicionado ao redesenhar ou localizar lembretes. Testes cobrem cantos, telas pequenas e coordenadas antigas.

A versão 5.48 adapta o cabeçalho, acrescenta L, coordena fechamento por Esc e amplia a aceleração das setas físicas até intervalo nominal de 25 ms. Confirmação antes de descartar edição por Esc. Sem alterações de regras de integração, registros ou banco.

A versão 5.49 estende a ancoragem para os quatro cantos e reorganiza as configurações do mural, preservando todas as chaves de preferência e o mecanismo de persistência anterior. Prévia limitada a dois cartões fictícios; não representa a totalidade do mural. Testes de geometria, preferências e DOM. Sem migração ou alteração de registros.

A versão 5.50 permite recolher a prévia do mural, mantendo o estado apenas em memória e removendo sua posição fixa durante a rolagem. Nenhuma alteração nas preferências armazenadas, dados ou sincronização.

A versão 5.51 inicia a reorganização das telas externas ao Início: planejamento de estudos passa a ser seção direta de Planejamento, catálogo de ciclos e matérias fica em Organizar, modalidades têm seção própria, estatísticas gerais/de estudo/cronômetro e Orientador ficam em Perfil e evolução; preferências de Orientador, cronômetro e dados ficam em Preferências. As duas visualizações de calendário ainda têm controles próprios; a fusão do calendário e o acabamento visual são etapas seguintes. Sem mudança no motor de avaliação, dados ou sincronização.


A 5.52 inicia uma Agenda compacta: setas de teclado alternam seções, Estudos abre em hoje, calendário mostra resumo curto, Agenda não oferece conclusão de atividades; carga semanal, notas, autoavaliação e histórico semanal de rotinas/secundárias. Comparação histórica no Início é a única exceção autorizada à proteção visual. Testes de lógica e sintaxe não substituem Chromium nem sincronização real; validar antes de integrar à main.


5.53 reorganiza apenas a Agenda. Substitui a lista global de rotinas/secundárias por consulta paginada e registros da data, integra carga ao calendário, adiciona navegação dia/semana/mês, busca, opções locais de exibição e menu contextual. Preserva dados e autoavaliação; testes de interface precisam de Chromium, sem migração SQL.


5.54: ergonomia Agenda/Estudos, navegação diária, menu contextual fora do contêiner de rolagem, formulários e arquivo de consulta. Versão de critérios apenas nas novas avaliações definitivas. Pendências: exclusão com anonimização e evidência, retenção automática, versionamento de avaliações agregadas e revisão de armazenamento; não aplicar limpeza destrutiva sem validação.


5.55: exclusão de conteúdo editável com evidência, retenção limitada, proteção de merge e notas semanais futuras. Testes anteriores apontam regressões de autenticação, mural, fila, cronômetro, sincronização e Orientador; correção do escopo JS no teste da fila e referência de cache não equivale a corrigir demais falhas. Banco real não alterado. Pendências: migração de snapshots, limpeza global, proteção no servidor, compactação histórica e validação de todos os fluxos.

Refinamento 5.55: a retenção usa o último estado registrado, protege itens reabertos e não lista evidência anonimizada na consulta. O bloqueio de exclusão de não recorrentes aplica-se também aos caminhos antigos quando o módulo está carregado. Clientes legados e servidor ainda não oferecem garantia de tombstones; não declarar remoção global ou anti-burla completa.


5.56: versionamento visível usa ORBITA_VERSION, HTML inicial também atualizado. Verificar igualdade dos cartões e scroll interno em Chromium, ausência de layout legado com módulo atrasado, pesquisa aproximada, destaque, exceções futuras, diário, mensagem agendada e snapshot imutável. Não declarar regressão ou deploy aprovado sem resultados. Sem migração SQL.

Refinamento 5.56: cópia preserva duração de sequência quando conhecida e não inventa recorrência histórica; exceções futuras migram ao novo modelo de rotina, destaque impede substituição por cópia, registros têm menu também na Agenda. Teste Chromium acrescenta verificação de quatro colunas, dimensões uniformes, filtros, diário e entrega de mensagem.


5.57: diário estruturado, controles contextuais e refinamento visual. Testar preservação de notas anteriores, múltiplas notas, rollback de gravação, anexos, modo de mensagem e menu de cópia. Limitações: sem editor WYSIWYG integral, imagens ainda no documento sincronizado; pendências de backend/retenção anteriores permanecem. Não declarar testes de navegação aprovados até verificar CI.

5.57 refinamento: sem duplicação das sessões na Agenda, filtro de rotinas por ícone, edição de nota preserva posição, teste Chromium verifica menu de cópia do dia por botão direito. Identificador de cache renovado após ajuste.

5.57 r3: corrigido seletor coletivo do teste Chromium e proteção da função de fechamento de menu em ambientes simulados. Novos testes não considerados aprovados antes da execução.


5.58: verificar seleção e comandos de editor no Chromium, escape de HTML, preservação de notas, modo livro e lacunas, navegação em três níveis, controle de nota e rotinas recolhidas. Medição local prospectiva, livro usa páginas por data roláveis e não paginação tipográfica automática. Editor usa comandos nativos do navegador; compatibilidade precisa de teste. Sem alterar Início ou critérios. Pendências de retenção/backend permanecem.

5.58 r2: proteção contra descarte de rascunho do diário, efeito opcional, nota por faixa sem confirmação redundante, rotinas ao fim dos registros diários e testes de conversão de caixa e navegação. Cache renovado.

5.58 r3: desloca aviso discreto de mensagem para não coincidir com a posição padrão do mural; hipótese baseada no timeout de entrega no Chromium e nas coordenadas CSS. Confirmar no teste, não assumir resolução.


5.59: testes de transição de páginas em VM e teste Chromium dedicado ao livro, incluindo texto longo sem perda, dimensões, datas esparsas, retorno à edição, preferências e viewport móvel. Validar aparência e áudio perceptivo separadamente; execução automática não comprova som real. Regressões preexistentes permanecem fora do escopo. Atualizar cache e versão visível.


5.60: validar pesquisa tolerante e filtros, lista extensa, menu contextual, seleção, ciclos/matérias/assuntos e formulário com estilo próprio. Testes unitários de consulta e Chromium dedicado; verificar cache e versão. Não considerar regressões anteriores resolvidas sem testes.

5.60 r2: índice de registros reaproveitado durante digitação, pesquisa por assunto abre matéria correspondente quando única, filtro de bloco permanece ao alternar categorias. Testes independentes de Organizar em VM e Chromium. Não confundir aprovação de sintaxe com aprovação da interface.


5.61: teste Chromium atrasa stage10 e observa todas as mutações da área Planejamento, tanto acesso direto quanto navegação a partir de Início. Teste de contrato confere URLs de scripts/CSS no precache. Ao alterar release, atualizar RELEASE em boot/sw, marcadores em app/stage3/stage10 e URLs index/precache. Não garantir eliminação de cache legado em aparelhos sem confirmação. Sem apagar armazenamento pessoal.

5.61 r2: teste de navegação lenta faz recarga real, não mera troca de hash. Simulação do worker verifica cache exato, offline, HTML de release diferente e rejeição de instalação incompatível. Cache renovado.

5.61: contratos estáticos de mobile e etapa 5 adaptados à política de HTML atualizado pela rede e assets versionados exatos. O teste de comportamento do worker verifica a política efetivamente; não se trata de remoção de testes.


5.62: testar gráficos com e sem dados, consulta de objetivos, agrupamentos de estudo, histórico de cronômetro e orientações. Manter relatório do Conselho ao fim. Testes dedicados profile-chart e browser-profile; não declarar aprovação antes do CI. Renovar release e confirmar CI.


5.63: testar minutos/horas com valores sintéticos, zero, duração fracionada, total acima de 24 horas, gráfico com lacunas e estado vazio, contraste/linhas sólidas e detalhe ao focar. Validar CSS no Chromium. Renovar release e acompanhar regressões.

5.63: teste Chromium usa foco nativo do SVG em vez do helper Puppeteer restrito a HTMLElement. O teste de lógica do gráfico passou na primeira CI; o teste de interface precisa de nova execução.


5.64: testar curvas de um ponto, lacunas, zero real, ausência total, extremos, limites dos controles cúbicos, ausência de extrapolação, contagem de pontos e legibilidade no Chromium. Renovar release e conferir publicação separadamente dos testes.


5.65: testar invariância ao adicionar/remover sessão sem execução, maior tempo real sob contexto comparável, registros ausentes e parciais, disponibilidade reduzida, foco vinculado não cumprido e avaliações definitivas. Testar gráfico padrão e comparação recolhida, totais e filtros. Não declarar CI completo antes de confirmar. Pendências anteriores permanecem.

5.65 r2: revisão do resumo individual de ciclos e dos avisos de exclusão; previsões de estudos não entram na cobrança por descarte. Teste study-real dedicado inclui invariância a duração prevista, pendências, não realizadas, registros parciais, disponibilidade e vínculo de objetivo. Renovação do identificador de cache.

## 5.66 — Orientador, objetivos e navegação
- Corrigir a ação Configurar em Estudos de hoje, mantendo a aparência do Início e a biblioteca de Organizar. A data consultada determina a semana de planejamento.
- Reunir etapas na linha expansível do objetivo, com os mesmos IDs e ações, filtros e arquivo preservados. Limitar a altura somente quando houver conteúdo suficiente para rolar.
- Orientador: leitura provisória de registros explícitos de hoje e referência datada à última nota recente se a semana ainda não tiver avaliação. As rotinas de consolidação e snapshots anteriores permanecem sem alteração. Não há migração SQL.
- Testes previstos: mentor-live.test.mjs, browser-profile.test.mjs, browser-area-sections.test.mjs e suíte de regressão. A execução de testes e o deploy devem ser verificados separadamente; não considerar a inclusão de testes como execução.

## 5.67 — Orientador longitudinal
- Nota geral desde o primeiro acesso; consulta contextual por intervalo independente; notas periódicas em Estatísticas e gráfico secundário. Preservar critérios e dados de fechamentos anteriores.
- Testes dedicados: mentor-longitudinal.test.mjs, mentor-live.test.mjs, browser-area-sections.test.mjs, release-cache.test.mjs e regressão integral. A 5.66 registrou falhas de regressão no workflow 46442250894; corrigido o uso de seletor singular em uma asserção de contagem do teste de objetivos. Não pressupor correção das outras falhas. Verificar resultados reais antes de publicar a nova versão.

## 5.68 — Navegação e ergonomia
Limites do primeiro acesso, indicador transitório, rolagem por pressão, abas por setas, ordem de Organizar e animação de Configurar. Atualizar cache, versão e testes. Entrega autorizada integra à main; validar Pages separadamente. Regressões devem ser comunicadas e corrigidas; não declarar validação inexistente. Teste dedicado browser-navigation-568.test.mjs e casos de limite em stage3/stage10. Preservar dados e Início.

## 5.69 — Pastas de estudo
Atualizar versão/cache e documentação. Testar study-folders.test.mjs, browser-study-folders.test.mjs, sync-devices.test.mjs, regressão das rotas e cache. Dados existentes sem folders/folderId continuam independentes. Testar exclusão não destrutiva e preservação da identidade das sessões; nenhuma migração de banco. Validar publicação na main e Pages separadamente.

## 5.70 — Integração de pastas
Testar folder-integration.test.mjs, browser-folder-integration.test.mjs, study-folders, sync-devices, navegação, cache e histórico. Conferir IDs, reordenação, filtros sem pastas, pastas vazias, nomes iguais, exclusão protegida e rollback. Confirmar main e Pages separadamente. Sem alteração de banco, Início ou motor de avaliação.

## 5.71 — Menus compactos
Validar browser-compact-menus.test.mjs, browser-folder-integration, browser-study-folders, browser-organize, menus de agenda, cronômetro e mural. Conferir sem ícones decorativos, ações diretas, submenu lateral/inline, teclado, foco, limites de viewport e preservação das ações. Comparar falhas preexistentes; integração main e Pages separadas.

## 5.72 — Filtros contextuais e primeira renderização
Validar browser-folder-context.test.mjs e browser-all-sections-boot.test.mjs, browser-planning-boot, release-cache, navegação, menus, histórico e mobile. Simular atraso do último módulo e trocar rotas durante boot; conferir ausência de conteúdo legado e estado de erro para estilos/módulos incompatíveis. Esperar OrbitaBootState ready antes de interagir em testes que não estudam carregamento. Verificar main e Pages separadamente.

5.74: reformulação de Preferências sem mudança no banco. Feedback abre composição de e-mail; envio direto e exclusão da nuvem exigem infraestrutura segura ainda não configurada. Redefinição local só quando deslogado e sem cronômetro ativo; frases provisórias originais. Verificar fluxos de conta, armazenamento e regressões antes de declarar validados.

5.75: revisar testes de Preferências e versões antigas fixadas nos testes. O catálogo editorial está em prefGuideSections e prefReferences, com links públicos; manter dados pessoais e mecanismos de pontuação fora dele. Envio direto de e-mail e exclusão remota seguem pendentes de infraestrutura. A versão anterior apresentou falhas de regressão; não considerar os testes aprovados até a conclusão da suíte.

5.76: atalhos delegam a funções existentes; revisar conflitos e foco. P estende pausa já registrada; nunca criar sessões duplicadas, retomar automaticamente ou alterar histórico. Testes anteriores apresentaram falhas; não declarar regressão aprovada sem execução.

5.77: preloads versionados permitem download concorrente sem alterar ordem de execução; cópia local válida não espera recuperação IndexedDB, mas operações de escrita/recuperação aguardam a abertura; sem dados locais válidos, aguardar resgate. Login e sincronização permanecem em segundo plano, sem renderização integral por mera mudança de status. Medir desempenho em navegador antes de prometer ganho real.


5.78: tema claro em stylesheet final isolado, com tokens e correções de cores fixas de estados. Atualizar todos os identificadores de release, incluindo cache offline. Testar contraste de texto, troca de tema, equivalência de estilo escuro e geometria, desktop/mobile e rotas. Verificar CI e Pages separadamente; nenhuma migração ou alteração de dados.

5.79: testar alternâncias de personalidade, datas, autoria de notas definitivas, saída e retorno, efeitos de admissão, áudio e sincronização. Sem migração SQL.

Testes específicos: tests/boss-personality.test.mjs e tests/browser-boss-personality.test.mjs. A versão anterior 5.78 apresentou falhas em testes de navegação, sincronização simulada, fechamento e referências versionadas; não declarar toda a suíte aprovada até resolver ou verificar cada caso.

5.80: validar alternância de ambientação em claro/escuro, restauração do tema habitual, reativação, redução de movimento, edição de notas (digitação, deleção, colagem, blur), sons de cronômetro, mudo e prioridade de alarmes. Sons sintetizados localmente; navegador pode exigir gesto para liberar reprodução.

5.81: testar seletor em desktop/mobile, ausência de editor de tom no Implacável, tema global inalterado, reativação, notas armazenadas imutáveis, pausa imediata/retomada, pausas programadas, aviso prolongado único, mudo e efeitos reduzidos. Não confundir teste simulado com Chromium real.

5.82: verificar alternância repetida da perspectiva, snapshots byte a byte, consultas/semana, relatório, fontes, não repetição, modo sem perfil ativo, recompensa sem vazamento e evento limitado, disponibilidade, descanso, cronômetro e sincronização. Verificar fluxo em navegador real separadamente do teste simulado. Sem alteração do banco.

5.83: períodos de disponibilidade e regras por compromisso semanal; armazenamento no documento existente, sem SQL. Verificar exceções, vigência, retomada, conflito, faixas sobrepostas, histórico, sincronização e troca de orientador por identidade. Atualizar testes de interface para o novo acesso direto. Datas comemorativas permanecem fora desta versão.

5.84: correção de inicialização causada por identificadores internos divergentes em Estudos, Agenda e Organizar. Revisar todos os módulos validados pelo bootstrap a cada versão; teste de release passa a verificar seus identificadores internos além dos URLs, cache e versão visível. Nenhuma mudança funcional, dados, banco ou tela Início.


## 5.85 — Bastidores e identidade do Orientador
Diálogos ficcionais autorais, independentes de notas, dados e sugestões. Somente Preferências → Sobre e Preferências → Orientador (incluindo seletor aberto explicitamente). Sobre tem conversa semanal sorteada sem repetição recente e reações ocasionais a visitas; recarga não troca a conversa semanal. Aviso local discreto, sem toast global, som, modal automático, recompensas ou catálogo. Reações temporárias voltam ao diálogo semanal; histórico leve exclusivamente local neste navegador, sem sincronização ou dados de estudo. Admissão inicial ao Implacável mantém confirmação e termo originais, acompanhados de falas dos colegas; mudança confirmada apresenta despedida e recepção contextual. Apresentações em primeira pessoa, perfis distintos, SVG existente, CSS localizado e redução de movimento. Não inserir Bastidores em Início, cronômetro, planejamento, evolução ou outras áreas. Não alterar avaliação, protocolo de compromisso, histórico nem banco. Personalidades: Compreensivo acolhedor, Equilibrado analítico e mediador, Exigente professor rigoroso, Implacável comandante conciso e seco; humor respeitoso, sem ataque pessoal. Futuras falas devem variar sem incentivo à busca compulsiva de eventos.


## 5.86 — Datas especiais e memória narrativa
A data consultada no Início recebe identificação compacta opcional; tema sazonal somente quando coincide com hoje no calendário local. Calendário cultural brasileiro e acadêmico (inclui São João, Carnaval, Dia da Mentira, Namorados, Natal, Halloween); Páscoa gregoriana e datas derivadas, segundo domingo de maio/agosto. Não é calendário legal de folgas, não modifica disponibilidade, descanso, nota, registros ou compromissos. Gradientes locais, decoração breve não interativa, sem som, sem repetição por renderização, respeita movimento reduzido e cronômetro ativo. Preferências → Interface → Datas especiais: chave geral e controles de identificação, tema, efeitos, falas e eventos Implacável. Falas temáticas e eventos consultivos restritos a Sobre e Orientador, sem modal automático; variantes anuais. Linguagem dos três perfis comuns fica em Orientador → Configurações avançadas → Personalização excepcional → Personalização da linguagem; manter personalidade e rigor. Reset narrativo manual em Gerenciamento de memória, com confirmação e diálogo opcional; exclusivamente armazenamento local de Bastidores (perfis já conhecidos, admissão narrativa e diálogos). Não apagar perfil ativo, histórico de mudanças real, consentimento/compromisso Implacável, notas ou registros. A memória narrativa permanece entre atualizações e recargas. Nunca limpar pelo número da versão; somente a redefinição manual confirmada reinicia as interações. Primeira escolha narrativa do Implacável reapresenta o protocolo sem revogar autorização anterior nem trocar perfil antes de confirmar. Não alterar outros componentes do Início. Testar mudança de data, tema, desativação, escopo e histórico.


5.87: retirada definitiva do reset narrativo automático por release. Preservar inclusive registros locais com campo release legado; manter reset manual confirmado e dados acadêmicos intactos.


## 5.88 — Experiência mobile sem descaracterizar o Órbita
Camada `mobile.js` / `mobile.css`, integrada no bootstrap e cache. Regras novas exclusivamente sob `body[data-orb-mobile="true"]`; desktop automático mantém DOM, layout, ações e mouse originais, mesmo com janela estreita. Identificação combina sinais do navegador, toque, ponteiro, hover e menor dimensão física disponível; não depende de largura da viewport ou HTTP. Tablets identificáveis permanecem no layout anterior. Override local por aparelho em Interface → Adaptação do dispositivo (layout padrão desliga somente a camada adicional; não força largura desktop). Cinco abas em uma linha preservam nomes e ordem; agenda semanal reduz metadados visuais, mantém descrição acessível, barra de carga e diário; detalhe do dia contém informações completas. Planejamento de estudos usa cartões legíveis e sem rolagem interna na vertical. Início no telefone mantém ações e hierarquia; analisador de carga vai ao final, sem suprimir avisos. Descrição de objetivo e registros auxiliares da agenda expansíveis. Deslizamento horizontal amplo muda dia no Início e período na Agenda, sem substituir botões; preservar rolagem vertical, zoom, formulários, cronômetro, bordas, ações e elementos arrastáveis. Puxadores de toque permitem reorganizar fila pendente, sessão planejada, pasta/ciclo/matéria e lembretes, com indicação de destino, autoscroll e alternativa por menu. Usar validações/ações existentes (homeMove, mobilePlanDrop, mobileStudyDrop, moveNote), preservar dias fechados, sessão ativa, prioridade/fixação, histórico, ID e dados. Toque longo em contexto válido aciona menu existente; não modificar atalhos desktop. Menus contextuais no rodapé somente no celular. Não alterar motor de avaliação, sincronização, banco ou identidade visual. Testes isolados e Chromium com toque CDP, mouse desktop, largura estreita, orientação, cancelamento e controles; não declarar testes não executados.


## 5.89 — Refinamento mobile, identidade e prioridade
Somente no modo celular: preservar ícones, nomes e identidade desktop; abas principais e filtros de estatísticas em uma linha, sem ícones inventados. Cronômetro conserva círculo e escala; controles pausa/modalidade/finalização/mais opções alinhados, modalidade como parte da pausa, mais opções com os três pontos originais. Planejamento reserva colunas próprias para puxador, corpo e menu; metadados repetidos de sessões consecutivas são compactados, sem alterar registros; destaque de hoje branco/neutro. Agenda compacta ferramentas, remove disponibilidade duplicada quando não há ressalvas, mantém sete dias e permite expansão exclusiva por toque explícito, com transição de aproximadamente 220ms e fallback de detalhes abaixo da semana estreita; respeitar movimento reduzido e seleção rápida. Não usar swipe (nem multitoque) para alterar dias, semanas ou abas: somente botões; pressionar setas pode repetir, com cancelamento e validação. Arraste dedicado, toque prolongado e alternativas por menu permanecem. Não exibir ajuda exclusiva de teclado, instruções Ctrl/Shift/Esc, clique direito ou configuração de hover no telefone; controles de visibilidade acessíveis sem mouse, sem mudar preferências sincronizadas ou atalhos físicos. Mural fechado encaixado no cabeçalho do Início mobile para não cobrir ações; mural aberto continua movível e redimensionável, notas reorganizáveis. Desktop preserva aparência, ícones, menus, atalhos e posicionamento. Testar geometria real (sem sobreposição), viewport estreito, seleção rápida, scroll, cancelamento, timer ativo e regressão desktop. Política 5.89 prevalece sobre sugestões de swipe e ícones específicos da 5.88. Não alegar validação visual antes de executar Chromium; publicação e CI são estados separados.


## 5.90 — Claro mobile e retenção sem prazo
A opção de retenção de secundárias concluídas com valor persistido 0 tem rótulo “Nunca excluir”; desativa exclusivamente a exclusão automática, mantendo exclusão manual, prazos de 2–12 meses e proteção dos snapshots. Não alterar valores existentes nem restaurar registros apagados. Configuração em Agenda → Exibição → Retenção, compartilhada entre dispositivos. O claro mobile usa tokens exclusivos sob body[data-orb-mobile="true"][data-theme="light"] em mobile.css: fundo cinza azulado #DCE3EC, superfícies #F5F7FA, controles #FFFFFF, seleção #D3E2F5, ações #24569B, texto #192D48, secundário #53657A, contorno funcional #667A91. Bordas decorativas discretas e estados semânticos preservados; manter cores específicas de lembretes, diário e personagens. Verificar contraste WCAG AA 4,5:1 para texto comum e 3:1 para limites funcionais; testes de tokens não equivalem a certificação integral. Não substituir ícones, reduzir cronômetro ou modificar paleta desktop/escura. Listas Organizar mobile seguem rolagem principal, sem barras internas concorrentes; novo toque intencional limpa supressão de clique após arraste, sem reativar gestos de navegação. Testar temas claro/escuro, telefone real/emulado (UA e toque), desktop e orientação; registrar resultados de Chromium e publicação separadamente.


## 5.91 — Bastidores longos e datas especiais expansíveis
Identificação de datas comemorativas cadastradas no Início (desktop e mobile): estrela discreta recolhida por padrão, clique revela rótulo compacto, clique no rótulo expande nome completo em fluxo normal, sem modal/overlay/zoom de página; fechar recolhe. Sem indicador em datas comuns ou quando desativado. Mudar data/rota recolhe; render da mesma data preserva estado. Não mexer no restante do Início. Bastidores: 158 cenas semanais, 20 de visita (12 variantes raras), 49 comemorativas, 5 seletor e 3 admissão, total 235; 60 novas premissas com duas continuações, 16 variantes especialmente longas (24 falas); originais preservam índices e ganham desenvolvimento. Ficção local, avatares originais, sem IA remota, sem notas, notificações ou escolhas de evento. Apenas Sobre reproduz mensagens individualmente com indicador de digitação por perfil, pausas, avanço discreto e rolagem que acompanha até usuário consultar acima. Pausa ao sair/ocultar aba, retoma sem reiniciar; movimento desativado/reduzido revela de uma vez. Histórico local dos últimos 60 episódios em Conversas anteriores, expandido sob demanda, preservando falas já exibidas e progresso; limita armazenamento, não interfere em registros acadêmicos. Reset manual confirmado limpa somente história narrativa; nunca por mudança de versão. Eventos de visita mantêm intervalo, raros são parcela das visitas elegíveis, comemoração usa dia real. Testar escopo, troca de datas, acessibilidade, movimento reduzido, retomada e regressão do orientador. Não revelar pesos ou simular fatos reais em ficção; preservar identidade visual, claro/escuro e componentes fora do escopo.


## 5.92 — Preferências exclusivas do Implacável
Somente quando Orientador habilitado e perfil atual Implacável: renderizar Efeitos do Implacável (ambientação, efeitos especiais, som de ativação, trilha de estudo e sons de intervenção), compromisso vigente, Interface → Datas especiais → Eventos do Implacável e Cronômetro → Volume do Implacável. Nos outros três perfis ou Orientador desativado, remover controles e grupos exclusivos da renderização, ignorar eventos de edição obsoletos e preservar integralmente valores salvos. Não ocultar configurações comuns, nem diálogos ficcionais, nem modificar avaliação, histórico, recompensas conquistadas ou admissão. Ao desativar Orientador, sincronizar interrupção da trilha. Testar os quatro perfis, desativação, retorno e preservação de valores em desktop/mobile.
