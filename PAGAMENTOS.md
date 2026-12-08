# Academia Sem Trava — pagamento e entrega

Uma oferta: `completo`, R$19,90 BRL. O servidor define o preço. Ambos os domínios pertencem ao projeto `academia-sem-trava`.

## Ativação sem interromper Kiwify

`CHECKOUT_PROVIDER=kiwify` mantém os links anteriores durante a validação. Após cadastrar o Webhook e validar o fluxo com credenciais/contas de teste do Mercado Pago em um ambiente separado, definir `CHECKOUT_PROVIDER=mercadopago` em Production e fazer redeploy. Não desativar a oferta na Kiwify. A troca é reversível pela mesma variável.

Webhook: `https://academiasemtrava.dyxaclabs.com/api/webhook/mercadopago`, evento Order (Mercado Pago).
Retornos: `/obrigado`, `/pagamento-pendente`, `/pagamento-nao-concluido`; todos reutilizam o HTML de obrigado. Os parâmetros de status nunca autorizam acesso. Token aleatório associado à compra e confirmação autenticada são obrigatórios.

## Variáveis

Obrigatórias: MP_ACCESS_TOKEN, MP_WEBHOOK_SECRET, SITE_URL, BLOB_READ_WRITE_TOKEN, PRODUCT_ACCESS_URL.
Controle: CHECKOUT_PROVIDER (kiwify ou mercadopago).
E-mail opcional: BREVO_API_KEY, BREVO_SENDER_EMAIL (verificado), BREVO_SENDER_NAME.

Sem Brevo, o acesso imediato funciona após aprovação e a entrega por e-mail permanece pendente. Não é declarado envio que não aconteceu. O webhook não depende do navegador. Se o provedor não fornecer e-mail, somente o portador da autorização da compra aprovada pode cadastrá-lo em `/obrigado`. Sem essa informação, não é possível enviar e-mail automaticamente.

## Persistência e recuperação

Blob privado separado: intents, orders, checkouts, confirmed, buyer-contact, delivery. A API do Mercado Pago é consultada novamente para liberar acesso (inclusive após reembolso). Confere pedido, referência, oferta, valor bruto, moeda, estado e conta recebedora. O valor líquido de tarifas não é usado.

Entrega: pending → sending → sent (com HTTP/messageId), failed ou review_required. Escrita condicional evita concorrência. Timeout ou resposta incerta nunca dispara reenvio cego. Ausência de e-mail persistida responde 200 ao webhook. Erros temporários respondem 503 para retry do Mercado Pago; confirmação financeira permanece separada.

Para recuperar uma entrega, verificar o registro privado e os logs da Brevo antes de qualquer reenvio. `sent` nunca é reenviado. `sending`/`review_required` exigem reconciliação administrativa com o provedor. Sem endpoints públicos de recuperação. Compras antigas da Kiwify continuam sendo entregues pelo acesso enviado pela própria Kiwify; não podem ser validadas como orders Mercado Pago.

## Verificação

`npm test` usa somente dados locais simulados, sem cobranças ou e-mails reais. `npm run build` exporta apenas arquivos públicos. `/api/checkout-config` informa disponibilidade sem credenciais/dados de conta e consulta apenas `/users/me` e leitura privada Blob. A validação ponta a ponta deve usar uma aplicação e credenciais de teste em ambiente separado, sem reutilizar armazenamento de produção.
