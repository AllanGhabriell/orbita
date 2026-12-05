# Design e linguagem

Interface limpa, compacta, formal, responsiva e coerente em claro/escuro. Privilegiar hierarquia visual, símbolos discretos, contraste e espaçamento. Evitar emojis decorativos, excesso de texto, controles redundantes e mudanças de posição de ações frequentes. Preferir menus contextuais e detalhes expansíveis quando ação não precisa permanecer exposta.

Estudos de hoje é área central; matéria e estado legíveis. Cronometrar/Concluir/Registrar preservam alinhamento. Reordenação por mouse usa cartão e feedback de inserção, sem botões extras. Controle de execução nunca arrasta.

Mural independente e ajustável; texto não sobrepõe observações nem imagens. Ícones consistentes, botões claros, teclado e foco visível quando aplicável. Não prejudicar toque, leitura ou navegação.

Tom de acordo com personalidade. Diagnósticos específicos, objetivos e proporcionais; não atacar a pessoa. Não revelar fórmulas, pesos, limiares, tolerâncias, lógica de penalização ou seleção de frases, nem em explicações motivacionais. Não associar verbalmente condutas a alterações na nota; apresentar nota, fatos e orientação em separado. Avisos operacionais descrevem ações e consequências sobre os registros, não sobre a pontuação. Citações autênticas com fonte, distintas da análise de dados. Configurações apresentam escolhas e ações, não explicações do motor.

A fala diária fica visível fora dos detalhes recolhíveis; indicadores de desempenho geral ficam em linha própria, separados do discurso e da citação. Não criar novos controles ou alterar o Início.

Na avaliação diária, o cabeçalho inteiro (título, estado, classificação, nota e barra) expande ou recolhe a análise, por clique ou teclado. Usar chevron discreto, citação sempre visível e diagnósticos agrupados por assunto; recomendações iguais devem aparecer uma única vez.
- Tipografia e proporção consistentes com Início. Compactar com hierarquia e agrupamento, não miniaturizar. Preferir ação essencial visível, detalhe sob demanda, menus contextuais e componentes existentes; não criar ícones decorativos.
- Menus de ações com aproximadamente quatro ações principais quando aplicáveis, um submenu por afinidade, perigo diferenciado, foco e toque; sem ações inventadas para preencher quantidade. Abrir submenu lateral quando couber, expansível em telas menores. Ver [preferências do proprietário](preferencias-do-proprietario.md).
- Foco visível em controles, não contorno global de #view no Início. Atalhos H/I, L e Esc conforme contexto; números 1–6, P estende pausa registrada em cinco minutos; bloquear atalhos em edição/modais/menus e respeitar teclado nativo. Setas conforme área, pressão acelera/cancela com soltura. Lista de atalhos em Preferências, não dicas permanentes.
- Indicador de conexão: verde confirmado, amarelo pendente/conectando, cinza deslogado/offline, vermelho falha/conflito. Hover/foco revela texto ao lado, sem tooltip nativo; offline/deslogado persistente; clique abre Dados. Conflitos com linguagem legível, sem caminhos internos.

## Temas
- Claro azulado isolado em theme-light.css; preservar cores semânticas, personalizações e tema escuro. Implacável tem assinatura localizada e efeitos opcionais sem trocar paleta global. Respeitar redução de movimento, contraste e mudo.
- Início data corrente neutra, demais atenuadas. Planejamento segue seus estilos vigentes; não generalizar cor de uma área para outra.

## Mobile
- mobile.js/css sob body[data-orb-mobile="true"]; detecção combina sinais físicos, toque, ponteiro/hover, não apenas largura. Desktop estreito mantém comportamento desktop; tablets identificáveis conservam layout anterior. Override local por aparelho.
- Abas principais e filtros em uma linha, ícones originais, cronômetro circular sem miniaturização. Agenda compacta, sete dias, expansão explícita por toque, detalhes completos acessíveis. Estudos legíveis, sem scroll vertical interno concorrente. Organizar usa rolagem principal.
- **Não usar swipe/multitoque para mudar dias, semanas ou abas**; botões e pressão. Arraste dedicado, toque longo e menu alternativo preservam IDs, histórico, prioridade, sessão ativa. Não mostrar instruções exclusivas de mouse/teclado no telefone. Mural fechado no cabeçalho.
- Claro mobile: fundo #DCE3EC, superfícies #F5F7FA, controles #FFFFFF, seleção #D3E2F5, ações #24569B, texto #192D48, secundário #53657A, contorno #667A91. Contraste-alvo WCAG AA 4,5:1 texto comum e 3:1 limites funcionais; tokens não equivalem a certificação.
- Testar geometria, tema, foco, toque, scroll, orientação, timer e regressão desktop; ver [testes](testes.md).

Na Central de Orientações, preservar a identidade do personagem, categoria e navegação; texto integrado em parágrafos com título único, área de leitura rolável de altura controlada, foco acessível, sem divisórias repetidas e sem crescer com o volume de texto. Recolhimento da seção permanece disponível. Não aplicar a rolagem a outras áreas.
