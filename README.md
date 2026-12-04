# Kroniki Półki 3.0 — Świat Gier

Autorska, mobilna gra PWA inspirowana rodzinnymi mechanikami i tytułami widocznymi na fotografii półki z grami.

## Funkcje wersji 3.0

- Interaktywna mapa 2.5D z sześcioma krainami i odblokowywanymi portalami.
- 12 tematycznych minigier-wyzwań oraz kampania z 12 rozdziałami.
- Profil podróżnika, sześć awatarów, XP, poziomy, monety i gwiazdki.
- Liga Lokalna dla 2–6 graczy: 5 pytań na osobę, punktacja, tabela końcowa i historia turniejów.
- Responsywny interfejs dotykowy, manifest PWA, Service Worker i lokalny zapis.

Minigry w tej wersji repozytoryjnej są krótkimi, autorskimi wyzwaniami tematycznymi. Każda ma osobny kontekst i zestaw odpowiedzi; nie odtwarza pełnych komercyjnych zasad ani plansz oryginałów.

## Struktura

- `index.html` — punkt wejścia aplikacji.
- `css/app.css` — interfejs responsywny.
- `js/app-core.js` — katalog gier, regionów, kampania i zapis.
- `js/app-systems.js` — liga, profil, renderowanie i nawigacja.
- `manifest.webmanifest`, `sw.js`, `icon.svg` — PWA i offline shell.
- `tests/smoke.cjs` — test uruchomienia, katalogu świata, nagrody kampanii i ligi.

## Uruchomienie lokalne

Uruchom `python3 -m http.server 8080` w katalogu repozytorium i otwórz `http://localhost:8080`. Instalacja PWA na Androidzie wymaga HTTPS albo localhost.

## Testy

Uruchom `node tests/smoke.cjs` lub `npm test`.

## Ograniczenia i kolejne etapy

Mapa jest widokiem CSS 2.5D, nie sceną WebGL/Three.js ani projektem Unreal Engine. Liga jest lokalna na jednym urządzeniu (pass-and-play). Multiplayer internetowy z pokojami, kontami i synchronizacją jest opisany w `docs/ONLINE_MULTIPLAYER_3_1.md`; nie jest jeszcze wdrożony.

Profil, postęp i wyniki są przechowywane w `localStorage`. Aplikacja nie wysyła ich do serwera. Klucz zapisu `kronikiPolkiSave` zachowuje zgodność z wcześniejszym zapisem przez uzupełnianie brakujących pól wartościami domyślnymi.

Projekt wykorzystuje własne nazwy, teksty i oprawę; nie kopiuje grafik, plansz ani instrukcji komercyjnych gier.
