# Strike Zone — APK через GitHub

1. Создай на github.com новый репозиторий (Public или Private).
2. Загрузи в него ВСЁ содержимое этой папки (включая папку `.github` и `www`, `scripts`).
   Если папка `.github` не загружается через сайт: Add file → Create new file → имя
   `.github/workflows/build.yml` и вставь туда содержимое файла.
3. Открой вкладку **Actions** → **Build APK** → **Run workflow** (или просто сделай commit — сборка пойдёт сама).
4. Через ~5 минут внутри завершённой сборки внизу в **Artifacts** скачай `StrikeZone-apk`,
   распакуй zip — внутри `app-debug.apk`. Установи на телефон (разреши установку из неизвестных источников).

Проверка на ПК: открой `www/index.html` в Chrome (WASD, мышь, пробел, R, 1–5, G, E, B, Tab, Esc).
