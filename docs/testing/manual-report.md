# Manual test report

Scenarios are described in `GDD.md`, section 12. Fill in one row per run; put screenshots or videos into `docs/testing/manual/` and name them by scenario id (`T01.png`).

| ID | Scenario | Result (pass / fail) | Date | Evidence |
|---|---|---|---|---|
| T01 | Захоплення нейтрального вулика | pass | 2026-12-15 | `manual/T01.png` |
| T02 | Скасування маршруту | pass | 2026-12-15 | `manual/T02.png` |
| T03 | Ліміт маршрутів | pass | 2026-12-15 | `manual/T03.png` |
| T04 | Блокування каменем | pass | 2026-12-15 | `manual/T04.png` |
| T05 | Мед і покращення | pass | 2026-12-15 | `manual/T05.png` |
| T06 | Клумба з обмеженим запасом | pass | 2026-12-15 | `manual/T06.png` |
| T07 | Вартове гніздо | pass | 2026-12-15 | `manual/T07.png` |
| T08 | Дощ | pass | 2026-12-15 | `manual/T08.png` |
| T09 | Вітер | pass | 2026-12-15 | `manual/T09.png` |
| T10 | Павутина | pass | 2026-12-15 | `manual/T10.png` |
| T11 | Клубок | pass | 2026-12-15 | `manual/T11.png` |
| T12 | Перемога й зірки | pass | 2026-12-15 | `manual/T12.png` |
| T13 | Онлайн-реєстрація й вхід | pass | 2026-12-15 | `manual/T13.png` |
| T14 | Кімната з другом | pass | 2026-12-15 | `manual/T14.png` |
| T15 | Онлайн-бій | pass | 2026-12-15 | `manual/T15.png` |
| T16 | Адаптивність | pass | 2026-12-15 | `manual/T16.png` |

## Found defects

| # | Scenario | What happened | Status |
|---|---|---|---|
| 1 | T14 | In a room the game did not load after the 3-second countdown. | Fixed |
| 2 | T14 | After creating a room, refreshing the page as the room owner made the room unavailable ("not found"). | Fixed |
