# Guia de configuração — Box 10 (app Android + versão para iPhone)

Tempo: uns 20 minutos, uma única vez. **Você não precisa instalar nada no computador**:
tudo é feito no navegador (Supabase e GitHub) e o GitHub gera o app sozinho, igual ao Missões Florescer.

> Enquanto o `public/config.js` estiver vazio, o app abre numa tela avisando que falta ligar o Supabase.

---

## 1. Criar o banco no Supabase (grátis)

1. Entre em <https://supabase.com> → **New project** → Name: `box10` → crie uma senha forte →
   **Region: South America (São Paulo)**. Espere ficar pronto (~2 min).

## 2. Criar tabelas e regras de segurança

1. Menu **SQL Editor** → **New query**.
2. Abra [`supabase/migrations/0001_box10.sql`](supabase/migrations/0001_box10.sql) aqui no GitHub,
   botão **Copy raw file**, cole no Supabase.
3. **Run**. Deve aparecer *Success. No rows returned*.

Isso cria tudo: garagem, fotos, manutenção, combustível, grupos, bolão (com cálculo automático de pontos),
pelada, XP e as regras para cada pessoa só ver o que é dela e dos grupos dela.

## 3. Login com código de 6 dígitos no e-mail

O Box 10 não usa senha nem link: a pessoa digita o e-mail e recebe um **código**.

1. **Authentication → Emails (Email Templates)** → **Magic Link** — troque o texto por:
   ```
   <h2>Box 10</h2><p>Seu código de acesso é: <b>{{ .Token }}</b></p>
   ```
2. Faça o mesmo em **Confirm signup**:
   ```
   <h2>Box 10</h2><p>Seu código para confirmar a conta é: <b>{{ .Token }}</b></p>
   ```
3. Em **Authentication → Sign In / Providers → Email**, confira se **Email** está ligado.

> O Supabase grátis envia poucos e-mails por hora. Para muitos usuários, configure um SMTP próprio
> em **Authentication → Emails → SMTP Settings** (ex.: Brevo ou Resend, ambos têm plano grátis).

## 4. Ligar o app ao banco

1. No Supabase: **Project Settings → API** (ou **API Keys**). Copie:
   - **Project URL** (ex.: `https://abcdefgh.supabase.co`)
   - chave **anon / publishable** (pode ficar pública; quem protege os dados são as regras do passo 2).
     ⚠️ Nunca use a chave **service_role / secret**.
2. Aqui no GitHub, abra [`public/config.js`](public/config.js) → ícone de **lápis** (Edit).
3. Cole a URL em `supabaseUrl` e a chave em `supabaseAnonKey` → **Commit changes**.
4. Vá na aba **Actions**: o GitHub começa a gerar o APK novo (uns 5 a 10 minutos).
   Quando ficar verde ✅, o app novo está em **Releases**.

## 5. Ligar a versão para iPhone (uma vez só)

1. Aqui no GitHub: **Settings → Pages** → em **Source**, escolha **GitHub Actions**.
2. Na aba **Actions**, abra **Publicar versão web (iPhone)** → **Run workflow**.
3. O endereço fica: <https://marianadalapicola-web.github.io/box10/>
4. No iPhone, abra no **Safari** → botão Compartilhar → **Adicionar à Tela de Início**.

## 6. Instalar no celular (Android)

1. No celular, abra o link:
   <https://github.com/marianadalapicola-web/box10/releases/latest/download/box10.apk>
2. O Android vai pedir para **permitir instalar apps desta fonte** (navegador/Arquivos) → permitir.
3. Toque em **Instalar**. O ícone verde-limão com o **10** aparece na tela inicial.

Atualizações: basta baixar e instalar o APK novo por cima (os dados ficam no Supabase).

---

## Como usar

- **Garagem**: cadastre o carro ou a moto. No carro, troque entre **3D** e **Foto** e escolha a cor do 3D.
  Tire fotos pelo **+** (com contorno guia, enquadramento e **borrão da placa**). Toque na rodagem para atualizar o km.
- **Manutenção**: os itens já vêm sugeridos. Toque num item → **Feito hoje** para registrar (ganha XP).
- **Combustível**: litros + valor + km rodados → o app calcula km/L e R$/km.
- **Bolão**: quem cria o grupo é o **admin** e cadastra os jogos. Os amigos palpitam até a hora do jogo.
  Depois o admin lança o resultado e os pontos saem sozinhos. A **Tabela** é montada com esses resultados.
- **Pelada**: cada um confirma presença; o admin sorteia os times, marca quem pagou a caixinha e os gols.
- **Convites**: no grupo, **Convidar pelo WhatsApp** manda o link do APK, o link do grupo e o **código**.
  Quem já tem o app digita o código em **Futebol → Código de convite**.
- **XP**: palpite +10, placar exato +50, manutenção +20, presença +15, abastecimento +5. Só o servidor dá XP.

## Opcional

- **Entrar com Google (só na versão web)**: configure o Google em **Authentication → Providers → Google**
  e troque `loginGoogle: false` para `true` no `public/config.js`. No APK o login continua por código.
- **Play Store**: o GitHub já gera o arquivo `.aab` junto com o APK. Para publicar, crie uma chave definitiva
  e coloque em **Settings → Secrets and variables → Actions** (`KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`,
  `KEY_ALIAS`, `KEY_PASSWORD`) — mesmo esquema do Missões Florescer.

## O que ainda não está nesta versão

- **Recorte automático do fundo da foto** (precisa de serviço pago).
- **Lembrete de manutenção com o app fechado** (próximo passo: notificações locais no Android).
- **Jogos e placares automáticos** por uma API de futebol (por enquanto o admin cadastra).

## Créditos

Modelo 3D "Car Concept" — Eric Chadwick / Darmstadt Graphics Group, licença CC BY 4.0.
O crédito aparece na garagem e no perfil; mantenha-o. Detalhes em `public/models/CREDITOS.md`.
