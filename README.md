# Karals

Спутниковая разведка полезных ископаемых: реестр участков, минеральные индексы, аномальные зоны, геология, рельеф, сравнение по годам, задачи и пробы. Есть расчёт ресурсов, сравнение участков, своя модель поиска, импорт GeoJSON и KML, экспорт CSV, GeoJSON и GPX.

```bash
npm install
npm run dev
npm test
npm run build
```

Локально ключи и сервер не нужны. Участки, задачи и пробы хранятся в браузере. Перенос на другой компьютер: «Участки» → «Резервная копия» и «Восстановить».

| Данные | Источник |
|---|---|
| Снимки, 20 м (фото 10 м), с 2017 года | Sentinel-2 L2A, Earth Search |
| Рельеф | Terrarium, AWS Open Data |
| Шахты, рудники, карьеры | Wikidata (CC0) и OpenStreetMap (ODbL), обновить: `npm run mines` |
| Коренные породы | Macrostrat |
| Подложка, поиск места | Esri, OpenStreetMap Nominatim |

**Ограничение метода.** Оценка показывает, насколько пиксель отличается от фона участка по отношениям каналов. Это повод для полевой проверки, а не доказательство руды.

`legacy/agro`: фермерская версия. `legacy/src`: старый LinkAgro.

## Сервер

https://karals.bronly-hub.uz, код входа в `server/` (FastAPI), контейнер и nginx в `deploy/`.

```bash
npm run build && deploy/deploy.sh                                              # обновить сайт
ssh -t root@169.58.93.179 docker exec -it karals-web-1 python -m app.password  # задать или сменить пароль
cd server && uv run --no-project --with-requirements requirements-dev.txt python -m pytest
```
