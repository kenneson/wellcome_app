# Regras de negocio: eventos, inscricoes e pagamentos

Este documento descreve a regra implementada no aplicativo e deve ser usado por produto, suporte, operacao e desenvolvimento.

## Fluxo de inscricao

### Evento gratuito e aberto

- A inscricao e aprovada imediatamente, se houver vaga e o prazo do evento estiver aberto.

### Evento pago e aberto

- A inscricao nasce com pagamento pendente e reserva uma vaga.
- O participante tem ate 24 horas, ou ate o inicio do evento se ocorrer antes, para iniciar o pagamento.
- Se o prazo vencer sem pagamento, a inscricao deixa de ocupar uma vaga. O participante pode cancelar a inscricao vencida e solicitar novamente.

### Evento com aprovacao do anfitriao

- Evento pago: o participante paga primeiro (decisao de 05/09/2026, commit `8afc2ac`). Tem ate 24 horas, ou ate o inicio do evento se ocorrer antes, e a vaga fica reservada durante esse prazo.
- Com o pagamento confirmado, a vaga continua reservada enquanto o anfitriao analisa. Aprovar libera o ingresso; recusar devolve o valor integral.
- Evento gratuito: o pedido aguarda a analise do anfitriao e nao ocupa a capacidade ate ser aprovado, exceto quando vem da lista de espera.
- Quem deixou o Pix vencer ou cancelou antes de pagar pode pedir a vaga de novo, na mesma inscricao. Depois de pago ou recusado, nao.
- Cada ingresso vale uma entrada. A leitura funciona de 6 horas antes ate 12 horas depois do evento e registra o horario.
- O ingresso so e liberado quando a inscricao esta aprovada e, em evento pago, o pagamento esta confirmado.

### Lista de espera e capacidade

- Quando todas as vagas estao reservadas, novos pedidos entram em `WAITLIST` se o evento permitir lista de espera.
- Quando uma vaga e liberada, a fila e promovida automaticamente por ordem de criacao.
- Em evento pago, com ou sem aprovacao, a pessoa promovida recebe prazo de ate 24 horas para pagar.
- Em evento gratuito com aprovacao, ela volta para analise do anfitriao com a vaga reservada; sem aprovacao, e aprovada.
- Um job do Supabase Cron reconcilia expiracoes e promocoes a cada minuto. Cancelamentos, recusas, novas inscricoes e aprovacoes tambem disparam a reconciliacao.
- A API usa bloqueio transacional do evento e impede aprovacoes acima de `maxGuests`, inclusive em chamadas concorrentes.

## Lugar do evento

- O evento nao precisa ser na casa do anfitriao. `venue_type`: `CONDO` (area de condominio), `RENTED` (espaco alugado ou de parceiro), `OUTDOOR` (parque ou area aberta) ou `HOME` (casa do anfitriao).
- Fora de casa, o anfitriao declara que tem permissao para usar o lugar e cobrar; a data fica em `venue_permission_confirmed_at`. Trocar o endereco ou o tipo exige declarar de novo.
- O tipo aparece para todos no feed e nos detalhes. O endereco exato continua restrito a quem foi confirmado.
- Eventos antigos e versoes do app que nao enviam o campo ficam com `venue_type` nulo.

## Alteracoes depois da primeira venda

- A primeira cobranca liquidada protege o contrato apresentado ao participante.
- Depois disso, preco, vagas, data, horario, prazo de reserva, endereco, tipo de lugar (quando ja informado), tipo de acesso, lista de espera, regras, restricoes, perguntas e cardapio nao podem ser alterados pelo fluxo comum.
- Titulo, descricao e midia continuam editaveis para correcoes de apresentacao que nao mudem as condicoes comerciais.
- Uma tentativa de mudar campo protegido retorna `EVENT_CONTRACT_LOCKED_AFTER_SALE` com HTTP 409.

## Cobranca e taxas

- Eventos pagos aceitam valores de R$ 5,00 a R$ 100.000,00.
- A taxa da plataforma e configurada por `APP_FEE_PERCENTAGE` (padrao atual: 10%).
- `PAYMENT_PROCESSING_FEE_PAYER=PLATFORM`: a plataforma assume a taxa Asaas.
- `PAYMENT_PROCESSING_FEE_PAYER=HOST`: a taxa Asaas tambem e descontada do repasse do anfitriao.

Exemplo com ingresso de R$ 100,00, taxa Wellcome de 10% e taxa Asaas paga pela plataforma:

```text
valor bruto:        R$ 100,00
taxa Wellcome:      R$  10,00
taxa do processador:R$   2,00
saldo do anfitriao: R$  90,00
margem Wellcome:    R$   8,00
```

- A margem realizada e calculada por pagamento, descontando taxa do processador e reversoes proporcionais de reembolso.
- O endpoint administrativo `GET /admin/finance/payments` retorna bruto capturado, reembolsado, liquido do anfitriao, custo do processador e margem realizada.

## Retencao e liberacao do anfitriao

- Quando o pagamento liquidado pertence a uma inscricao aprovada, o valor liquido entra em `saldo retido`.
- O valor se torna disponivel 24 horas depois do fim do evento (`endTime`; na ausencia, `eventDate`).
- A conversao de saldo retido em disponivel e transacional e idempotente.
- Valores vencidos sao liberados por uma rotina a cada 10 minutos, e tambem quando o anfitriao abre o proprio perfil/carteira ou solicita saque.
- A parte do anfitriao na multa de cancelamento segue o mesmo prazo, depois que o reembolso parcial termina.
- Pagamentos antigos que ja estavam creditados continuam no saldo disponivel; nao ha retroacao.

## Cancelamento, recusa e reembolso

- Inscricoes com historico financeiro nao sao apagadas; passam para `CANCELLED` ou `REJECTED`.
- O cancelamento/recusa e salvo primeiro, com a meta de reembolso (`refund_target_amount`) no pagamento; o reembolso no Asaas e solicitado em seguida e um worker repete a cada minuto ate atingir a meta (`refund_completed_at`).
- Cancelamento pelo participante aprovado: devolucao integral com 7 dias ou mais de antecedencia; 50% com menos de 7 dias. Inscricao ainda nao aprovada pelo anfitriao e sempre devolvida integralmente.
- O valor retido pela multa fica dividido proporcionalmente entre anfitriao (liquido) e Wellcome (taxa).
- Inscricao paga sem resposta do anfitriao: expira com devolucao integral 48 horas depois do pagamento ou 24 horas antes do evento, o que vier primeiro. Pagamentos feitos perto do evento dao ao anfitriao ao menos 12 horas, sem passar do inicio. So age com `AUTO_REFUND_UNANSWERED_REGISTRATIONS=true`; desligado, apenas registra no log quantas inscricoes estao vencidas.
- Recusa pelo anfitriao, pagamento sem vaga e cancelamento do evento: devolucao integral.
- Enquanto o valor esta retido, o reembolso reduz o saldo retido.
- Depois da liberacao, o reembolso debita o saldo disponivel e cria uma transacao de reversao.
- Eventos sem historico sao excluidos; eventos com historico sao cancelados (`cancelled_at`), saem do feed e nao aceitam novas inscricoes.
- Ao cancelar um evento com vendas, o anfitriao e debitado da taxa do Asaas nao devolvida de cada pagamento reembolsado (Pix/boleto; a taxa de cartao volta no estorno integral) como `DEBIT_EVENT_CANCELLATION_FEE`. O saldo disponivel pode ficar negativo.

## Saques

- Apenas saldo disponivel pode ser sacado; saldo retido nunca entra na reserva do saque.
- O anfitriao precisa de KYC aprovado e chave Pix valida.
- O saque minimo e configurado por `MIN_WITHDRAWAL_AMOUNT` (padrao: R$ 50,00) e aparece na carteira antes da solicitacao.
- So pode existir um saque pendente ou em processamento por anfitriao.
- Trocar uma chave Pix ja cadastrada pausa novos saques por 24 horas e avisa o anfitriao. Cadastrar a primeira chave nao pausa.
- A solicitacao reserva saldo de forma atomica. Falha definitiva devolve a reserva uma unica vez.
- Resposta incerta do Asaas exige conciliacao; nunca deve gerar um segundo envio automatico.

## KYC e acesso ao aplicativo

- Participantes podem navegar e participar sem KYC.
- `KYC_PHOTO_RETENTION_DAYS` define em quantos dias apos a decisao as fotos de documento e selfie sao apagadas. Vazio, nunca apaga. Alinhe o prazo com a politica de privacidade.
- KYC e obrigatorio para publicar evento pago e solicitar saque.
- A comparacao facial e apenas triagem; a aprovacao final e feita por administrador.
- Cada tentativa usa arquivos imutaveis em uma pasta unica. O cliente nao pode substituir evidencias depois do envio.
- Clientes autenticados nao possuem permissao SQL para alterar saldo, papel, decisao KYC ou campos de repasse.

## Parametros operacionais

```dotenv
APP_FEE_PERCENTAGE=10
PAYMENT_PROCESSING_FEE_PAYER=PLATFORM
PAYMENT_CHECKOUT_EXPIRATION_MINUTES=60
REGISTRATION_PAYMENT_TTL_HOURS=24
AUTO_REFUND_UNANSWERED_REGISTRATIONS=false
HOST_FUNDS_HOLD_HOURS=24
MIN_WITHDRAWAL_AMOUNT=50
```

## Politicas e Protecao Wellcome

- Termos de Uso, Politica de Privacidade e Protecao Wellcome estao acessiveis em Configuracoes no aplicativo e no rodape do site.
- O checkout explica que pagamentos dentro da plataforma possuem registro, suporte a reembolsos e retencao do saldo do anfitriao.
- Pagamentos combinados fora da plataforma nao recebem essa cobertura, pois a Wellcome nao consegue confirmar, reembolsar ou auditar a transacao.

## Decisoes ainda necessarias antes da operacao publica

- Revisao juridica da politica de cancelamento (7 dias / 50%) e regra de no-show.
- Prazo prometido ao cliente para conclusao de reembolsos e suporte a disputas.
- Responsabilidade tributaria e emissao de documentos fiscais para anfitriao e plataforma.
- Tratamento operacional de chargeback depois que o anfitriao ja sacou.
- Revisao juridica final das politicas publicadas e dos prazos comerciais.

## Contas e moderacao

- Eventos podem ser vistos sem conta. Participar, criar, conversar e denunciar exigem conta.
- Novas contas confirmam ter 18 anos ou mais e aceitam os documentos no primeiro acesso. O servidor guarda a data.
- Uma conta suspensa nao usa o app, e seus eventos saem da busca. Ela ainda pode pedir a exclusao. Eventos ja marcados continuam ate o administrador cancelar.
- Cancelar um evento pela moderacao segue as regras do cancelamento pelo anfitriao, inclusive devolucao e multa.
- A exclusao apaga dados pessoais, CPF, cartoes, rascunhos e o texto das mensagens. O historico financeiro fica sem o nome.
