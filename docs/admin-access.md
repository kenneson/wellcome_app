# Acesso administrativo

O painel administrativo fica na pasta `admin/` e tem publicação própria. Ele usa a mesma
conta do Supabase, mas a API libera as funcoes administrativas somente quando o
campo `public.profiles.role` estiver definido como `ADMIN`.

## Conceder acesso

1. Crie ou confirme o usuario no Supabase Auth.
2. Aplique as migrations do projeto para que todo usuario do Auth tenha um perfil.
3. No SQL Editor do Supabase, execute a consulta abaixo substituindo o e-mail.
4. Confirme que a consulta retornou exatamente um usuario antes de usar o painel.

```sql
insert into public.profiles (id, email, full_name, role)
select id, email, raw_user_meta_data ->> 'full_name', 'ADMIN'
from auth.users
where lower(email) = lower('admin@example.com')
on conflict (id) do update
set email = excluded.email,
    role = 'ADMIN'
returning id, email, role;
```

O app nao possui tela para conceder esse papel. Essa decisao deve continuar
restrita ao SQL Editor ou a uma operacao de backoffice com controles equivalentes.
Se a consulta nao retornar linhas, primeiro crie ou confirme a conta no Supabase Auth.

## Entrar com Google

O painel aceita Google ou e-mail e senha. Para o Google voltar ao painel, o endereco dele precisa estar em
Authentication > URL Configuration > Redirect URLs no Supabase:
`https://wellcome-admin.igpqhp.easypanel.host/login`. Sem isso, o Supabase leva a pessoa ao Site URL.

## Segundo fator

O login do painel pede um codigo de aplicativo autenticador. No primeiro acesso, a propria
tela mostra o QR code para cadastrar.

1. Publique o painel novo e entre uma vez com cada administrador, para cadastrar o autenticador.
2. So depois defina `ADMIN_REQUIRE_MFA=true` no servidor. A partir dai a API recusa administradores
   que entraram so com a senha, mesmo fora do painel.

Se alguem perder o celular, apague o fator dessa pessoa em Authentication > Users no Supabase.

## Operacao disponivel

- Inicio: filas para resolver e numeros reais (contas, valor pago e ganho da Wellcome).
- Saques Pix: aprovar pendentes, consultar no Asaas os que estao em processamento e conferir as carteiras.
- Identidades: revisar, aprovar ou recusar verificacoes (KYC) pendentes.
- Denuncias: resolver, descartar, cancelar o evento, remover a avaliacao e suspender ou reativar a conta.
