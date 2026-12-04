# Architektura Kroniki Półki 3.0

## Warstwy aplikacji

1. Presentation — responsywny interfejs HTML/CSS; zakładki Start, Świat, Gry, Kampania, Liga i Profil.
2. World model — katalog REALMS: sześć regionów, pozycje w widoku mapy, przypisane portale i progi odblokowania.
3. Game catalog — katalog GAMES: 12 autorskich wyzwań tematycznych, każde z własnym opisem, pytaniem i zestawem odpowiedzi.
4. Campaign — katalog MISSIONS: 12 rozdziałów przypisanych po kolei do wyzwań.
5. Local league — 2–6 uczestników, pięć pytań na osobę, punktacja i tabela końcowa.
6. Progression — ukończone rozdziały, XP, poziom, awatar, monety, gwiazdki i historia ligi.
7. Persistence — localStorage pod kluczem kronikiPolkiSave; wartości domyślne uzupełniają brakujące pola starych zapisów.
8. Offline shell — manifest.webmanifest, icon.svg, sw.js, CSS i skrypty zapisane w cache Service Workera.

## Przepływ eksploracji

Start → Świat → Portal regionu → Minigra → Wynik → aktualizacja XP i profilu.

## Regiony i progi

| Region | Ukończone rozdziały | Portale |
|---|---:|---|
| Biblioteka Centralna | 0 | Rozmowy przy Półce, Atlas Fauny |
| Szmaragdowa Dolina | 1 | Atlas Fauny, Zielone Żniwa |
| Kolejowe Rubieże | 2 | Szlaki Atlasu, Miasteczko Możliwości |
| Świątynia Kształtów | 4 | Mistrz Układanki, Przesuwany Obraz, Kuźnia Słów |
| Arena Żywiołów | 6 | Wielki Dzwonek, Kamienne Łącza, Kolorowy Pojedynek |
| Wieża Mistrzów | 9 | Wieża Ciszy, Kuźnia Słów |

## Model ligi lokalnej

Każdy uczestnik przechodzi pięć pytań. Serwer nie jest używany; stan turnieju i wyniki istnieją w pamięci sesji przeglądarki, a ukończony wynik trafia do lokalnej historii. To tryb pass-and-play, nie multiplayer sieciowy.

## Ograniczenia wydania 3.0

- Mapa jest widokiem CSS 2.5D, nie sceną WebGL/Three.js.
- Minigry są krótkimi wyzwaniami tematycznymi, a nie pełną implementacją wszystkich zasad fizycznych gier z półki.
- Profil, postęp i wyniki są lokalne; nie ma backendu ani synchronizacji online.
- Liga działa lokalnie na jednym urządzeniu.
- PWA cache'uje pliki aplikacji po pierwszym pobraniu.

## Reguły dalszej ewolucji

- Logika gry powinna pozostać niezależna od dostawcy zapisu.
- Backend musi walidować wyniki i nagrody; nie ufać liczbom przesłanym przez klienta.
- Funkcje online muszą mieć jawne stany offline/niedostępności.
- Odpowiedzi z gier towarzyskich nie mogą być synchronizowane bez jawnej zgody graczy.
