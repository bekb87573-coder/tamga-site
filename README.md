# tamgastudio.uz

Статический сайт Tamga Studio на GitHub Pages (ветка `main`, домен из `CNAME`).

## Структура
- `src/template.html`: разметка и стили главной страницы.
- `src/app.js`: скрипты (3D печать, анимации, калькулятор, форма заявки).
- `src/fonts.css`, `src/brand.json`: шрифты и готовый SVG логотипа.
- `build.py`: собирает `index.html` (uz), `ru/index.html` и `sitemap.xml`. Цены, услуги, тексты и FAQ лежат здесь.
- `js/app.js`, `index.html`, `ru/index.html`, `sitemap.xml`: собранный результат, его и отдаёт GitHub Pages.
- SEO-страницы про логотипы (`logotip-yasash/` и др.): статические, правятся вручную.
- `supabase/functions/tamga-lead`: приём формы с сайта и уведомление в Telegram.
- `supabase/functions/tamga-bot`: бот @tamgastudio_bot.

## Сборка
```
npm install
npm run build
```

## Тесты
```
pip install pytest playwright pillow && python3 -m playwright install chromium
npm test
```

## Аналитика
Впишите номер счётчика Яндекс Метрики и ID пикселя Meta в `src/config.json` (только цифры), затем `npm run build`.
Скрипты и нужные домены в CSP добавятся сами. Цель «lead» в Метрике и событие Lead в пикселе отправляются после успешной заявки.

## Деплой
- Сайт: коммит собранных файлов в `main`.
- Функции: `supabase functions deploy tamga-lead --no-verify-jwt` (и так же `tamga-bot`). Секрет `TAMGA_BOT_TOKEN` хранится в Supabase, в коде его нет.
