// Встраивает веб-версию самоучителя (../index.html и ../guitar/index.html) в приложение как строку.
// Запуск: node scripts/embed-web.mjs  (выполняется автоматически перед сборкой)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
let html = readFileSync(join(here, '..', '..', 'index.html'), 'utf8');
// В приложении не грузим Google Fonts: это сетевой запрос, который блокирует отрисовку
// страницы и не нужен офлайн. Используются системные шрифты.
html = html.replace(/<link[^>]+fonts\.googleapis\.com[^>]*>\n?/g, '');
// Гитарный самоучитель (../guitar/index.html): в приложении открывается отдельным экраном
// с https-адреса сайта (там работает микрофон), а без интернета — из этой встроенной копии.
let gtr = readFileSync(join(here, '..', '..', 'guitar', 'index.html'), 'utf8');
gtr = gtr.replace(/<link[^>]+fonts\.googleapis\.com[^>]*>\n?/g, '');
const out = `// Сгенерировано scripts/embed-web.mjs из ../index.html и ../guitar/index.html. Не редактировать вручную.\nexport const WEB_HTML = ${JSON.stringify(html)};\nexport const GTR_HTML = ${JSON.stringify(gtr)};\n`;
writeFileSync(join(here, '..', 'src', 'webHtml.ts'), out);
console.log('webHtml.ts: ' + html.length + ' bytes');
