# Rastreamento Meta — Academia Sem Trava

Configuração central: `lib/meta-config.cjs`. O build gera `dist/meta-pixel.js` usando somente o ID público. Não publicar o arquivo-fonte com o placeholder sem executar o build.

Vercel Production: `META_PIXEL_ID` e `META_CAPI_ACCESS_TOKEN` (Secret já existente). Não é necessário criar outro token: `META_ACCESS_TOKEN` é apenas um alias compatível, usado se o anterior não existir. Não configurar os dois com valores diferentes.

`META_TEST_EVENT_CODE` é opcional e só é aplicado automaticamente fora de Production. Nunca deixar as vendas reais em modo de teste. O teste administrativo pontual usa `send(event,{testCode:'TEST82256'})` sem endpoint público e sem alterar pedidos.

Eventos:
- PageView: navegador, uma vez por carregamento.
- ViewContent: navegador, uma vez quando 10% da seção da oferta entra na tela.
- InitiateCheckout: navegador e servidor após criação persistida de checkout; ID `ast_InitiateCheckout_ORDER`.
- Purchase: navegador e servidor após validação autenticada pelo Mercado Pago; ID `ast_Purchase_ORDER`; valor obtido do catálogo validado no servidor. Reabertura tardia da página não repete Purchase no navegador.

Os identificadores de atribuição fbp/fbc, user-agent e IP validado da borda Vercel ficam associados ao pedido privado. E-mail normalizado e external_id são enviados com SHA-256. Opções GPC/DNT impedem a coleta inicial. A URL enviada pela página de obrigado não contém a chave de acesso da compra. Falhas da Meta não invalidam pagamentos nem entrega.

Idempotência CAPI: Blob privado, bloqueio condicional por ETag, estado sent/failed/pending. Nova tentativa mantém event_id e event_time. Timeouts conservam bloqueio por 60 segundos. Uma futura notificação/consulta pode tentar novamente; não há fila de recuperação autônoma para falhas exclusivamente da Meta. Eventos com mais de sete dias precisam de análise, não devem ser reenviados com uma data falsa.

Validação de 11/12/2026: três testes locais aprovados e build concluído. Uma chamada PageView de teste foi rejeitada por dados de correspondência insuficientes (100/2804050); a chamada corrigida retornou HTTP 200, events_received=1, messages=[], trace AXX4z4oOyxTvQnpB85ad0R1. Nenhuma compra ou cobrança foi criada. Isso confirma a aceitação do teste, não uma venda real ponta a ponta.

No Gerenciador de Eventos, selecionar DYXAC LABS LP / 1515473743777990. Abrir o site pelo recurso de testar eventos: PageView ao entrar e ViewContent ao alcançar a oferta. InitiateCheckout requer um checkout efetivamente criado. Purchase só deve ser observado na próxima compra real aprovada, incluindo navegador/servidor e deduplicação. Não disparar Purchase manualmente no console. Bloqueadores, restrições de cookies e mudança entre os dois domínios podem reduzir a atribuição; preferir um único domínio nos anúncios e em SITE_URL.

Não foram encontrados o pixel antigo 28217917047844244 nem trackCustom no código ativo. Não alterar o pixel antigo em outros projetos. A classificação anterior de PageView como personalizado não foi reproduzida nem atribuída a uma causa comprovada.

Na verificação publicada, o domínio academia-sem-trava.vercel.app retornou 403 invalid_origin ao POST de checkout sem dados (nenhuma cobrança). A allowlist foi corrigida para os dois domínios oficiais, também na coleta autorizada de e-mail. SITE_URL continua definindo o domínio de retorno; a validação financeira e os preços foram preservados.
