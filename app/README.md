# Барабаны — приложение для iPhone

Нативная оболочка (Expo) для самоучителя из `../index.html`:
- принимает сигнал MIDI-пэда по USB‑C через CoreMIDI (модуль `modules/pad-midi`);
- сама играет барабаны и метроном, GarageBand не нужен;
- звучит и в беззвучном режиме, экран не гаснет во время занятия.

Курс, плеер и раскладка берутся из веб-версии. После правок в `../index.html`
выполни `npm run embed`, чтобы обновить `src/webHtml.ts`.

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
