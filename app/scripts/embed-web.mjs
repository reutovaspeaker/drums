// Встраивает веб-версию самоучителя (../index.html) в приложение как строку.
// Запуск: node scripts/embed-web.mjs  (выполняется автоматически перед сборкой)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
let html = readFileSync(join(here, '..', '..', 'index.html'), 'utf8');
// В приложении не грузим Google Fonts: это сетевой запрос, который блокирует отрисовку
// страницы и не нужен офлайн. Используются системные шрифты.
// Без масштабирования страницы жестами: в приложении это мешает быстро нажимать пэды.
html = html.replace('initial-scale=1, viewport-fit=cover', 'initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover');
html = html.replace(/<link[^>]+fonts\.googleapis\.com[^>]*>\n?/g, '');
const out = `// Сгенерировано scripts/embed-web.mjs из ../index.html. Не редактировать вручную.\nexport const WEB_HTML = ${JSON.stringify(html)};\n`;
writeFileSync(join(here, '..', 'src', 'webHtml.ts'), out);
console.log('webHtml.ts: ' + html.length + ' bytes');
