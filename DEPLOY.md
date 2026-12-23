# ASHENWARD — Деплой на GitHub Pages и встраивание в Google Sites

- **Репозиторий:** https://github.com/unrd/ashenward
- **Игра (GitHub Pages):** https://unrd.github.io/ashenward/

## Встраивание в Google Sites (Sites)

1. Откройте ваш сайт в [Google Sites](https://sites.google.com/).
2. Нажмите **Вставить (Insert) → Встроить (Embed) → По URL (By URL)**.
3. Вставьте ссылку:
   ```
   https://unrd.github.io/ashenward/
   ```
4. Выберите **Вся страница (Whole page)**, растяните блок на всю ширину и высоту и нажмите **Опубликовать (Publish)**.

## Онлайн-мультиплеер (1–4 игрока)

- Работает полностью в статическом сайте (без своего сервера) через MQTT over WebSocket (`wss://`) с автоматическим локальным фолбэком (`BroadcastChannel`) для тестов в соседних вкладках и режимом **Кооп с ботами**.
- Чтобы пригласить друга напрямую в комнату, нажмите кнопку **«Ссылка»** в лобби — она скопирует адрес вида `https://unrd.github.io/ashenward/?room=КОД`.

## Локальная пересборка

```bash
node tools/make-font.js
node tools/build.js
```
