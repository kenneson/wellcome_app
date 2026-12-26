# Envio para a App Store

## O que precisa existir antes

1. Conta Apple Developer ativa, com o app `com.wellcome.app` e "Sign in with Apple" ligado nele.
2. No Supabase, em Authentication:
   - Provedor **Apple** ligado, com `com.wellcome.app` na lista de Client IDs. O segredo de OAuth não é necessário para o login nativo.
   - `wellcome://reset-password` e `wellcome://auth/callback` na lista de URLs de retorno.
3. No servidor, `APPLE_TEAM_ID`, `APPLE_KEY_ID` e `APPLE_PRIVATE_KEY`, para encerrar o vínculo com a Apple quando alguém exclui a conta.
4. Duas contas de teste, sem dados de pessoas reais:
   - **Convidado**, com perfil completo.
   - **Anfitrião**, com identidade aprovada pelo painel e um evento gratuito futuro publicado.

As senhas vão só no App Store Connect, nunca no repositório.

## Classificação e privacidade

- Faixa etária 18+: encontros presenciais, conteúdo de usuários e possível bebida alcoólica.
- Dados coletados: contato, localização, fotos, mensagens, identidade, dados de pagamento, identificador de notificações. Usados para o funcionamento do app, ligados à pessoa e sem rastreamento.
- Pagamento por Asaas: são serviços presenciais, consumidos fora do app (regra 3.1.3(e)), por isso não usam a compra da Apple.

## Texto para o revisor

> Wellcome connects hosts and guests for in-person food events in Brazil. Events can be browsed without an account.
>
> Payments (Pix and card, processed by Asaas) are only for physical, in-person events consumed outside the app, per guideline 3.1.3(e). Nothing digital is sold.
>
> User-generated content: users can report events, profiles, reviews and chat messages (touch and hold a message), and block other users. Our team can remove content and suspend accounts. Texts go through a filter before being published.
>
> Hosts who charge for events must verify their identity (document and selfie). The demo host account is already verified.
>
> Account deletion: Perfil > Configurações > Excluir conta. It also revokes Sign in with Apple.
>
> Demo event location: choose the city used by the demo event in "Escolher cidade" if location access is not granted.

Antes de enviar, confira se cada frase acima é verdade na build e no servidor publicados.
