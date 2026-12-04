# Kroniki Półki 3.0 — Świat Gier

Mobilna, autorska gra PWA inspirowana rodzinnymi mechanikami i tytułami widocznymi na fotografii półki z grami. Wersja 3.0 rozszerza bazę 2.0 o interaktywny świat izometryczny 2.5D, sześć krain, portale do minigier, awatar podróżnika i system XP.

## Funkcje

- 12 autorskich minigier oraz 12 rozdziałów kampanii.
- Sześć regionów: Biblioteka Centralna, Szmaragdowa Dolina, Kolejowe Rubieże, Świątynia Kształtów, Arena Żywiołów i Wieża Mistrzów.
- Portale do minigier i progresywne odblokowywanie krain.
- Sześć awatarów podróżnika, XP, poziomy i lokalne wyzwanie dnia.
- Liga Lokalna dla 2–6 osób na jednym urządzeniu (pass-and-play).
- PWA, Service Worker i lokalny zapis w `localStorage`.
- Zachowany klucz zapisu `kronikiPolkiSave` — poprzedni postęp jest migrowany przez uzupełnienie brakujących pól.

## Zakres techniczny

Mapa jest widokiem izometrycznym 2.5D zrealizowanym w HTML/CSS. To nie jest jeszcze pełna scena WebGL/Three.js ani silnik Unreal Engine. Liga pozostaje lokalna; multiplayer internetowy z serwerem i synchronizacją jest zaplanowany na etap 3.1.

## Uruchomienie

W katalogu repozytorium uruchom:

```bash
python3 -m http.server 8080
```

Otwórz `http://localhost:8080`. Do instalacji PWA na Androidzie potrzebny jest hosting HTTPS albo localhost.

## Testy

```bash
node tests/multiplayer-smoke.cjs
node tests/world-smoke.cjs
```

## Prywatność

Profil, postęp, XP i wyniki pozostają w pamięci lokalnej przeglądarki. Aplikacja nie wysyła ich do serwera.

Minigry są własnymi implementacjami ogólnych mechanik. Projekt nie kopiuje komercyjnych plansz, instrukcji ani grafik.
