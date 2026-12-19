# Барабаны — приложение для iPhone

Нативная оболочка (Expo) для самоучителя из `../index.html`:
- принимает сигнал MIDI-пэда по USB‑C через CoreMIDI (модуль `modules/pad-midi`);
- сама играет барабаны и метроном, GarageBand не нужен;
- звучит и в беззвучном режиме, экран не гаснет во время занятия.

Курс, плеер и раскладка берутся из веб-версии.

**Если менялся `app.json`** (разрешения, иконка, плагины), одного git pull и ⇧⌘K мало: папка `ios/`
не обновляется сама. Выполни в `drums/app` команду `npx expo prebuild --platform ios`, потом собирай как обычно.
Доступ к микрофону для гитары можно добавить и вручную: Xcode → цель Barabany → Info →
«Privacy - Microphone Usage Description» = «Нужно, чтобы слушать гитару в самоучителе.». После правок в `../index.html`
выполни `npm run embed`, чтобы обновить `src/webHtml.ts`.

## Бесплатная установка с Mac (через Xcode)

1. На Mac поставь **Xcode** из App Store, открой его один раз и дождись установки компонентов.
   В Xcode → Settings → Accounts добавь свой Apple ID.
2. Поставь **Node.js** (LTS) с nodejs.org и **CocoaPods**: в Терминале `brew install cocoapods`
   (если нет Homebrew, сначала поставь его с brew.sh).
3. В Терминале:
   ```bash
   git clone -b ios-app https://github.com/reutovaspeaker/drums.git
   cd drums/app
   npm install
   ```
4. Подключи iPhone к Mac кабелем, разблокируй его и нажми «Доверять».
5. Запусти сборку прямо на телефон:
   ```bash
   npx expo run:ios --device --configuration Release
   ```
   Выбери свой iPhone в списке. Если спросит команду для подписи, выбери свой Apple ID (Personal Team).
6. Если iPhone попросит, включи **Режим разработчика**: Настройки → Конфиденциальность и безопасность →
   Режим разработчика, телефон перезагрузится. Потом повтори шаг 5.
7. На iPhone: Настройки → Основные → VPN и управление устройством → твой Apple ID → «Доверять».

Готово: приложение «Барабаны» на экране, Mac больше не нужен.
С бесплатным Apple ID приложение работает **7 дней**. Потом подключи iPhone к Mac и повтори
шаг 5 (из папки `drums/app`, перед этим `git pull`). Прогресс при переустановке сохраняется.

## Сборка и установка через TestFlight (Mac не нужен)

Нужны: аккаунт Apple Developer, бесплатный аккаунт Expo, Node.js 20+.

```bash
cd app
npm install
npx eas-cli@latest login
npx eas-cli@latest init            # один раз, привяжет проект к аккаунту Expo
npx eas-cli@latest build -p ios --profile production --auto-submit
```

EAS спросит логин Apple ID, сам создаст сертификаты, соберёт приложение в облаке
и отправит его в TestFlight. Дальше на iPhone: приложение TestFlight → «Барабаны» → «Установить».
