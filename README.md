# Amigo Secreto Surpresa

Site estático feito com HTML, CSS e JavaScript puro. Não precisa instalar dependências nem compilar para publicar no GitHub Pages.

## Publicar no GitHub Pages

1. Envie os arquivos do repositório para o GitHub.
2. No repositório, abra **Settings → Pages**.
3. Em **Build and deployment**, selecione **Deploy from a branch**, a branch `main` e a pasta `/ (root)`.
4. Salve e aguarde o endereço do site aparecer nessa página.

O arquivo de entrada é `index.html`; `styles.css` e `app.js` ficam na raiz junto dele.

## Áudios

A trilha é controlada pelo botão **Ativar música** e vem do player SoundCloud oculto, sem capa. A reprodução começa por clique e reinicia ao terminar enquanto estiver tocando.

Coloque `caixa-aberta.mp3` em `assets/audio/` para tocar o efeito quando o presente revela o nome. O navegador pode bloquear esse efeito se o arquivo estiver ausente ou inválido.

## Como o sorteio funciona

Os participantes e os resultados vêm do Supabase. A identidade escolhida fica no `localStorage`; o resultado fica em `tirouquem` e é carregado novamente ao voltar ao site. O efeito de abertura toca a partir de `assets/audio/caixa-aberta.mp3`.

## Supabase

O site usa `supabase-js` e as tabelas existentes `public."Pessoas"` e `public.tirouquem`. No primeiro acesso, busca os nomes de `Pessoas`; ao selecionar alguém, salva seu ID e nome no `localStorage`. Ao voltar, lê esse valor e abre direto a tela do presente. O resultado já registrado em `tirouquem` é recuperado do banco.

Para conectar:

1. No Supabase, abra **Project Settings → API** e copie a **Project URL** e a chave pública **Publishable** (ou a antiga `anon`).
2. Preencha `url` e `anonKey` em `supabase-config.js`.
3. No Supabase, confirme que as tabelas estão expostas pela Data API e configure políticas **RLS** que permitam ao papel usado pela aplicação ler `Pessoas` e `tirouquem`, atualizar `Pessoas.jaSaiu` e inserir em `tirouquem`.

Se `Pessoas` tem registros no Table Editor, mas a API retorna uma lista vazia sem erro, confira se a Project URL corresponde ao projeto e se há uma política RLS de `SELECT` que deixa a role `anon` ler `public."Pessoas"`. Não libere `SELECT` irrestrito em `tirouquem` sem considerar que isso torna todos os pares visíveis aos visitantes.

O sorteio lê `Pessoas.id`, `nome` e `jaSaiu`; exclui o participante atual e os nomes com `jaSaiu = 1`, atualiza o nome sorteado para `1` e insere os IDs em `tirouquem.pessoa_id` e `tireipessoa_id`. A seleção do próximo nome também evita deixar os participantes restantes sem uma combinação válida.

**Atenção:** `supabase-config.js` é enviado ao navegador e fica público. Use somente a chave pública; nunca coloque senha do banco nem `service_role` no site. Sem autenticação, qualquer visitante pode escolher qualquer nome e as políticas RLS necessárias para o sorteio dão acesso de escrita pública. O `localStorage` identifica o navegador, não autentica uma pessoa. Para restringir isso, será necessário adicionar autenticação e/ou uma função de backend. A reserva condicional de `jaSaiu` evita que dois sorteios simultâneos usem o mesmo nome; para atomicidade completa entre a atualização e o registro, a operação precisa ser executada numa função transacional do banco.
