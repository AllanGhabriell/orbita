# Manutenção, documentação e publicação

1. Confirmar autorização, branch main, versão e escopo; ler AGENTS e documentos pertinentes.
2. Analisar código, fluxo de dados, dependências, impactos e testes. Preservar IDs, snapshots e funcionalidades fora do pedido.
3. Implementar alteração mínima coerente, sem sobrescrever mudanças concorrentes.
4. Executar testes reais pertinentes, regressões e casos de limite; corrigir e retestar. Consulte [testes](testes.md).
5. Atualizar fonte documental vigente, removendo regra substituída; referência cruzada em vez de cópia. Registrar alterações no CHANGELOG, preservar histórico. Documentar limitações e decisões assumidas.
6. Para release executável, alinhar ORBITA_VERSION em boot.js, index.html, URLs e cache sw.js, identificadores internos app.js, stage3.js, stage10.js, stage11.js e testes; verificar todos os módulos protegidos. Não apagar dados para resolver cache. Alteração apenas documental não muda versão do aplicativo nem cache.
7. Commit descritivo, integração não forçada à main. Branch auxiliar/PR não é entrega final. Confirmar SHA na main, CI e Pages separadamente, sem declarar publicação antes de evidência. Para alterações executáveis verificar versão pública desktop/mobile quando possível.
8. Relatar mudanças, testes efetivamente executados, falhas e pendências. Diferenciar testes simulados, Chromium, aparelho real, sync real e deploy.

## Validação documental
- Conferir existência de links relativos, autoridade única por tema, ausência de contradição conhecida e preservação de histórico.
- Inspecionar diff/árvore: atualização documental não altera arquivos executáveis, banco ou testes. Usar revisão documental separada.
- Registrar versão do aplicativo de referência e commit quando pertinente. Não confundir documentação com prova de comportamento real.

## Limites
[Problemas conhecidos](problemas-conhecidos.md) · [Dados](dados-e-sincronizacao.md) · [Preferências do proprietário](preferencias-do-proprietario.md).
