# Amigo Secreto Surpresa

Site estático feito com HTML, CSS e JavaScript puro. Não precisa instalar dependências nem compilar para publicar no GitHub Pages.

## Publicar no GitHub Pages

1. Envie os arquivos do repositório para o GitHub.
2. No repositório, abra **Settings → Pages**.
3. Em **Build and deployment**, selecione **Deploy from a branch**, a branch `main` e a pasta `/ (root)`.
4. Salve e aguarde o endereço do site aparecer nessa página.

O arquivo de entrada é `index.html`; `styles.css` e `app.js` ficam na raiz junto dele.

## Como o sorteio funciona atualmente

Os cinco participantes estão definidos em `app.js`. No primeiro sorteio, o navegador cria uma distribuição em que ninguém tira a si mesmo e cada participante aparece uma única vez como amigo secreto. A escolha e a distribuição ficam no `localStorage` do navegador.

Isso é apenas uma versão local: os dados não são compartilhados entre dispositivos ou navegadores, não há autenticação e a distribuição pode ser inspecionada por alguém com acesso ao navegador. Para um sorteio real entre pessoas em dispositivos diferentes, os dados precisam ser guardados num serviço de backend com controle de acesso.

## Supabase e credenciais

O Supabase usa **PostgreSQL**, não MySQL. Uma hospedagem estática como GitHub Pages não tem servidor onde guardar uma senha privada; todo valor incluído no HTML ou JavaScript publicado pode ser visto por qualquer visitante.

- **Nunca** coloque senha do banco, `service_role` ou outra chave secreta em `app.js`, `index.html`, `config.js`, `.env` publicado ou no repositório.
- Para uma integração direta do navegador com Supabase, use somente a URL do projeto e a chave pública `publishable` (ou a antiga `anon`). Elas não são senhas: as tabelas precisam ter políticas **RLS** corretas e permissões mínimas. Sem autenticação e políticas adequadas, uma chave pública pode permitir que qualquer pessoa acesse os dados.
- Para manter credenciais privadas, faça as operações do banco numa API ou Supabase Edge Function. Guarde os segredos nas variáveis/secrets do serviço que executa essa função (por exemplo, **Supabase Dashboard → Edge Functions → Secrets**), nunca no GitHub Pages. O site estático chama essa API; a função valida a pessoa e só então acessa o banco.

Para consultar a URL e a chave pública do projeto, use **Supabase Dashboard → Project Settings → API**. A senha de conexão ao PostgreSQL, se necessária no backend, fica nos detalhes de conexão do projeto e deve ser configurada apenas como secret no ambiente do backend. Ainda não há integração com banco neste site: ela depende da estrutura das tabelas e das regras de acesso que você decidir usar.
