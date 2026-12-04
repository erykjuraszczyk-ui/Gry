# Architektura Kroniki Półki 3.0

## Warstwy
1. **Presentation** — responsywny interfejs HTML/CSS; Start, Świat, Kampania, Minigry, Kolekcja, Liga i Zasady.
2. **World model** — katalog `REALMS`, pozycje regionów, minigry i progi odblokowania.
3. **Game domain** — katalog `MODES`, rozdziały `MISSIONS`, 12 minigier i logika Ligi Lokalnej.
4. **Progression** — ukończone rozdziały, fragmenty Atlasu, XP, poziom, awatar, monety i gwiazdki.
5. **Persistence** — `localStorage` pod kluczem `kronikiPolkiSave`; brakujące pola profilu są uzupełniane wartościami domyślnymi.
6. **Offline shell** — `manifest.webmanifest`, `icon.svg`, `sw.js` i cache `kroniki-polki-v3`.

## Przepływ eksploracji
`Start → Świat → Portal regionu → Widok regionu → Minigra → Wynik → aktualizacja XP i profilu`.

## Regiony i progi

| Region | Ukończone rozdziały | Portale |
|---|---:|---|
| Biblioteka Centralna | 0 | Rozmowy przy Półce, Atlas Fauny |
| Szmaragdowa Dolina | 1 | Atlas Fauny, Zielone Żniwa |
| Kolejowe Rubieże | 2 | Szlaki Atlasu, Miasteczko Możliwości |
| Świątynia Kształtów | 4 | Mistrz Układanki, Przesuwany Obraz, Kuźnia Słów |
| Arena Żywiołów | 6 | Wielki Dzwonek, Kamienne Łącza, Kolorowy Pojedynek |
| Wieża Mistrzów | 9 | Wieża Ciszy, Kuźnia Słów |

## Ograniczenia
- Mapa jest widokiem CSS 2.5D, nie renderowaną sceną WebGL.
- Profil i wyniki są lokalne; nie ma backendu ani synchronizacji.
- Liga działa lokalnie jako pass-and-play.
- Wyzwanie dnia jest wyznaczane z daty urządzenia i nie używa serwera.

## Reguły dalszej ewolucji
- Logika gry powinna pozostać niezależna od dostawcy zapisu.
- Backend musi walidować wyniki i nagrody; nie ufać liczbom przesłanym przez klienta.
- Funkcje online muszą mieć jawne stany offline/niedostępności.
- Odpowiedzi z gier towarzyskich nie mogą być synchronizowane bez jawnej zgody graczy.
