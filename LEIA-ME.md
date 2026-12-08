# Box 10 — Garagem e Futebol

App (PWA) para o público masculino: **garagem** (carro 3D, fotos, ficha, manutenção, combustível, comparador)
e **futebol** (bolão, tabela, pelada com sorteio de times, caixinha e artilharia), com **níveis, XP e rankings**.

Feito com React + Vite (web app instalável no celular) e Supabase (login, banco, fotos).

---

## Passo a passo para colocar no ar

São 4 etapas: banco de dados → login → rodar/publicar → instalar no celular.

### 1. Criar o banco no Supabase

1. Entre em [supabase.com](https://supabase.com), abra o projeto **box10**.
2. No menu lateral, clique em **SQL Editor** → **New query**.
3. Abra o arquivo `supabase/migrations/0001_box10.sql` deste repositório, copie **tudo** e cole no editor.
4. Clique em **Run**. Deve aparecer "Success. No rows returned".

Isso cria todas as tabelas, as regras de segurança (cada um só vê o que é seu e dos seus grupos),
o cálculo automático de pontos do bolão, o XP e a pasta de fotos.

### 2. Ligar o login

Em **Authentication → URL Configuration**:

- **Site URL**: o endereço onde o app vai ficar (ex.: `https://box10.vercel.app`). Enquanto testa no computador, use `http://localhost:5173`.
- **Redirect URLs**: adicione o mesmo endereço com `/**` no final (ex.: `https://box10.vercel.app/**` e `http://localhost:5173/**`).

Em **Authentication → Providers**:

- **Email**: já vem ligado. Funciona na hora (o app manda um link de acesso por e-mail).
- **Google**: precisa criar uma credencial OAuth no [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
  (tipo "Aplicativo da Web"). Em "URIs de redirecionamento autorizados", cole a **Callback URL** que o Supabase mostra
  na tela do provedor Google. Depois copie o *Client ID* e o *Client Secret* de volta para o Supabase e ative.
- **Apple**: exige conta de desenvolvedor Apple (US$ 99/ano). Pode deixar para depois: o botão fica no app,
  mas só funciona quando o provedor estiver ativado.

### 3. Rodar no computador (opcional) e publicar

Pegue a URL e a chave em **Project Settings → API** (use a chave **anon / public**, nunca a *service_role*).

**Rodar no computador** (precisa do [Node.js](https://nodejs.org) 20 ou mais novo):

```bash
npm install
cp .env.example .env      # depois edite o .env com a URL e a chave
npm run dev               # abre em http://localhost:5173
```

**Publicar de graça na Vercel** (recomendado):

1. Entre em [vercel.com](https://vercel.com) com a sua conta do GitHub → **Add New → Project** → escolha o repositório **box10**.
2. Em **Environment Variables**, adicione:
   - `VITE_SUPABASE_URL` = a URL do projeto
   - `VITE_SUPABASE_ANON_KEY` = a chave anon
3. Clique em **Deploy**. Em 1 minuto você recebe o endereço (ex.: `box10.vercel.app`).
4. Volte ao Supabase (etapa 2) e coloque esse endereço em **Site URL** e **Redirect URLs**.

Cada vez que um código novo for enviado ao GitHub, a Vercel publica a nova versão sozinha.

### 4. Instalar no celular

- **Android (Chrome)**: abra o endereço → menu ⋮ → **Instalar app**.
- **iPhone (Safari)**: abra o endereço → botão Compartilhar → **Adicionar à Tela de Início**.

O Box 10 abre em tela cheia, com ícone próprio, como um app normal.

---

## Como usar

- **Garagem**: cadastre o carro ou a moto. No carro, troque entre **3D** e **Foto** e escolha a cor do 3D.
  Tire fotos pelo **+** (com contorno guia, enquadramento e opção de **borrar a placa**). Toque na rodagem para atualizar o km.
- **Manutenção**: os itens já vêm sugeridos; toque num item e em **Feito hoje** para registrar (ganha XP).
  Ligue **Avisar neste aparelho** para receber lembrete quando faltar 500 km ou 15 dias.
- **Combustível**: litros + valor + km rodados → o app calcula km/L e R$/km.
- **Bolão**: quem cria o grupo é o **admin** e cadastra os jogos. Os amigos palpitam até a hora do jogo.
  Depois o admin lança o resultado e os pontos são calculados sozinhos. A **Tabela** é montada com os resultados lançados.
- **Pelada**: cada um confirma presença; o admin sorteia os times, marca quem pagou a caixinha e os gols (artilharia).
- **Convites**: em cada grupo há o link `.../g/CÓDIGO` e o botão de convidar pelo WhatsApp.
- **XP**: palpite +10, placar exato +50, manutenção +20, presença +15, abastecimento +5. Só o servidor dá XP.

## O que ainda não está nesta versão

- **Recorte automático do fundo da foto**: precisa de um serviço pago (ex.: remove.bg) ou de um modelo pesado no celular.
- **Notificação com o app fechado (push)**: os avisos aparecem quando o app é aberto. Push real precisa de um servidor de envio.
- **Jogos e placares automáticos (API de futebol)**: por enquanto o admin cadastra; dá para ligar uma API depois.
- **Lojas (Play Store / App Store)**: o PWA já instala pelo navegador. Para as lojas, o próximo passo é empacotar.

## Estrutura

```
src/pages/          telas (Início, Garagem, Manutenção, Combustível, Ficha, Comparador, Futebol, Grupo, Tabela, Perfil…)
src/components/     peças visuais (ícones, navegação, carro 3D)
src/lib/            conexão com o Supabase, XP, sons, fotos, regras de manutenção
supabase/migrations banco de dados completo (rodar uma vez no SQL Editor)
public/models/      carro 3D (ver CREDITOS.md)
```

## Créditos

Modelo 3D "Car Concept" — Eric Chadwick / Darmstadt Graphics Group, licença CC BY 4.0
(o crédito aparece na tela da garagem e no perfil; mantenha-o). Detalhes em `public/models/CREDITOS.md`.
