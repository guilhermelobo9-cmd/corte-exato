# Corte Exato — Guia Android & Google Play Store

Um jogo mobile-first de precisão 50/50 feito para rodar em WebView Android (Capacitor), PWA offline e publicar na **Google Play Store**.

O projeto já inclui:
- `package.json` configurado com **Capacitor 8** (`android`, `app`, `haptics`, `splash-screen`, `status-bar`), `minSdkVersion` 24 e `targetSdkVersion` 36.
- `scripts/build-www.mjs` para empacotar somente os arquivos do jogo em `www/`.
- `js/native.js` com **StatusBar dinâmica**, **Haptics nativo**, **SplashScreen** e **botão/gesto Voltar do Android**.
- `.github/workflows/android-build.yml` para **compilar o APK na nuvem** sem instalar Android Studio no PC.

---

## Opção 1 (Mais rápida, sem instalar Android Studio): Gerar APK pelo GitHub
1. Crie um repositório no GitHub e suba todos os arquivos desta pasta.
2. Abra a aba **Actions → Build Android APK**.
3. O GitHub compila automaticamente com Node 22 + Java 21 + Android SDK 36 (Capacitor) e libera o download de **`corte-exato-android-apk`** (`app-debug.apk`).
4. Envie o `.apk` para o seu celular Android e instale para testar!

---

## Opção 2 (Oficial para Google Play Store): Gerar `.aab` com Capacitor + Android Studio
Pré-requisitos: **Node.js LTS** e **Android Studio**.

1. Confirme o `appId` em `capacitor.config.json`: `com.guilhermelobo.corteexato`.
2. Rode no terminal dentro da pasta do projeto:
   ```bash
   npm install
   npm run android:add
   ```
3. Gere ícones e splash screen nativos a partir de `assets/icon.svg`:
   - Exporte `assets/icon.svg` para PNG `1024x1024` (ícone) e `2732x2732` (splash), ou use `@capacitor/assets`.
4. Sincronize e abra no Android Studio:
   ```bash
   npm run android:sync
   npm run android:open
   ```
5. No Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)**.

---

## Opção 3: TWA (PWABuilder) sem Android Studio
1. Publique o jogo em HTTPS gratuito (Cloudflare Pages, Vercel ou Netlify).
2. Acesse `https://www.pwabuilder.com/`, cole a URL e clique em **Package For Stores → Android**.
3. Baixe o `.aab` assinado e envie para o Google Play Console.

---

## Ativar o Ranking Online Global (Supabase — plano grátis)
1. Crie um projeto gratuito em `https://supabase.com/`.
2. Abra **SQL Editor**, cole o conteúdo de `supabase/schema.sql` e clique em **Run**.
3. Em **Settings → API**, copie a **Project URL** e a chave **`anon` / `publishable`**.
4. Cole os dois valores em `js/config.js`:
   ```js
   window.CORTE_EXATO_CONFIG = {
     SUPABASE_URL: 'https://SEU-PROJETO.supabase.co',
     SUPABASE_ANON_KEY: 'SUA_CHAVE_ANON',
     SCORES_TABLE: 'daily_scores',
   };
   ```
5. Rode `npm run android:sync` (ou dê push no GitHub) para atualizar o app Android.

---

## Gravação de Replay em Vídeo (TikTok / Reels / Shorts)
- Durante a partida, toque no botão **REC** no topo direito para gravar o jogo em um canvas dedicado (placar, alvo e marca d'água `CORTE EXATO · 50/50` aparecem só no vídeo, sem poluir a tela).
- Ao parar no meio da partida ou terminar o jogo, toque em **🎬 Salvar Replay** / **Baixar / Postar Replay** para compartilhar.
- Em alguns Android WebViews mais antigos, se `MediaRecorder` não exportar áudio/vídeo nativamente, recomenda-se testar no Chrome/Android 12+ ou adicionar um plugin nativo de gravação no Capacitor.

---

## Configurar Anúncios Recompensados (Google AdMob)
Os botões **`Reviver (+1 vida)`**, **`Dobrar Pontos (2×)`** e **`Testar Tema`** já estão implementados em `js/ads.js` (com simulação automática no navegador para testes).

Para ativar anúncios reais no Android:
1. Crie uma conta no Google AdMob (`https://admob.google.com/`), cadastre o app Android e crie um bloco **Premiado (Rewarded)**.
2. Depois de rodar `npm run android:add`, abra `android/app/src/main/AndroidManifest.xml` e adicione dentro de `<application>`:
   ```xml
   <meta-data
       android:name="com.google.android.gms.ads.APPLICATION_ID"
       android:value="ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY" />
   ```
   *(Durante testes, use o App ID de teste oficial do Google: `ca-app-pub-3940256099942544~3347511713`.)*
3. Em `js/config.js`, troque `ADMOB_REWARDED_ID` pelo seu ID real e mude `ADMOB_IS_TESTING: false` **somente na versão final da Play Store**.
4. Rode `npm run android:sync` e compile o `.aab` / `.apk`.
5. No **Google Play Console → Conteúdo do app → Segurança de dados**, declare o uso de anúncios / ID de publicidade (AdMob).

---

## Dicas de Monetização & Checklist Play Store
- **Anúncio recompensado opcional (`@capacitor-community/admob`):** "Assistir anúncio curto para recuperar 1 ❤️ (1x por partida)".
- **Compra única "Remover anúncios"** + pacote de skins extras.
- **Play Store:** conta Developer ativa, ícone `512x512` PNG, banner `1024x500` PNG, 4–8 screenshots `1080x1920`, política de privacidade (URL pública), classificação IARC e teste fechado (exigido para contas pessoais novas).
