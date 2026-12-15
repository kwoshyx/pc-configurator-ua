# Cloudflare Worker для Lisi4ka Configurator

Делает две вещи:
- `/proxy?url=...` — запрашивает страницы магазинов (только из белого списка) и отдаёт их сайту без CORS-ограничений.
- `/save` (POST) — записывает найденные товары в `catalog.json` репозитория через GitHub API.

## Деплой (вручную)
1. Создайте бесплатный аккаунт на cloudflare.com.
2. `cd worker && npx wrangler login && npx wrangler deploy`
3. Создайте GitHub fine-grained token: репозиторий `pc-configurator-ua`, право Contents: Read and write.
4. `npx wrangler secret put GITHUB_TOKEN` и вставьте токен.
5. Скопируйте адрес воркера (`https://lisi4ka-worker.<ваш-субдомен>.workers.dev`) в `config.js` в корне сайта.

Токен никогда не кладут в код и в чат — только в `wrangler secret`.

## Деплой через GitHub Actions (по желанию)
В Settings → Secrets → Actions добавьте `CLOUDFLARE_API_TOKEN` и `CLOUDFLARE_ACCOUNT_ID`; workflow `deploy-worker.yml` задеплоит воркер при каждом изменении папки `worker/`. Секрет `GITHUB_TOKEN` воркера всё равно задаётся командой из пункта 4.
