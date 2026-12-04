# Kroniki Półki 3.2 — 3D World

Autorska, mobilna gra PWA z sześcioma krainami, proceduralną sceną Three.js, minigrami, kampanią i pokojami multiplayer.

## Funkcje

- Proceduralny świat 3D: sześć unoszących się wysp, centralna biblioteka, świątynie, mosty i świecące portale.
- Kamera perspektywiczna z obrotem, zoomem, obsługą dotyku i animacją unoszących się wysp.
- Portale 3D prowadzą do krain i przypisanych minigier; zablokowane regiony są oznaczone i nie otwierają się przed spełnieniem progu kampanii.
- Dostępna lista przycisków regionów i mapa 2D jako tryb zgodności, gdy WebGL lub CDN jest niedostępny.
- 12 tematycznych minigier, kampania 12 rozdziałów, profil i lokalna Liga.
- World Online 3.1: pokoje 2–6 osób przez WebSocket, gotowość, zsynchronizowane rundy, punktacja serwerowa i wznowienie sesji.

## Technologia 3D

- Three.js `0.187.0`, przypięty w `package.json` i import map.
- Oficjalne moduły ESM i dodatek OrbitControls pobierane z jednego źródła jsDelivr.
- Geometria świata tworzona proceduralnie z podstawowych brył Three.js; nie wymaga zewnętrznych modeli 3D.
- Renderowanie ogranicza pixel ratio do 1.35 i wyłącza kosztowne cienie, aby zachować rozsądną wydajność urządzeń mobilnych.
- Three.js jest biblioteką na licencji MIT. Źródło i wydanie: https://github.com/mrdoob/three.js oraz https://www.npmjs.com/package/three.

## Uruchomienie

Wymagany Node.js 26 LTS lub 24 LTS.

```bash
npm install
npm test
npm start
```

Dla samego interfejsu PWA można uruchomić prosty serwer statyczny:

```bash
python3 -m http.server 8080
```

Otwórz `http://localhost:8080`. Import modułu Three.js pobiera bibliotekę z jsDelivr, więc pierwsze uruchomienie sceny 3D wymaga dostępu do Internetu. Gdy moduł lub WebGL jest niedostępny, użytkownik zachowuje dostęp do mapy 2D i przycisków krain. Po udanym pobraniu Service Worker może przechowywać zasoby modułów w cache przeglądarki.

## Sterowanie

- Przeciąganie jednym palcem lub myszą — obrót kamery.
- Gest szczypania / kółko myszy — przybliżanie i oddalanie.
- Przycisk Reset kamery — przywrócenie początkowego widoku.
- Dotknięcie świecącego portalu lub przycisku regionu — otwarcie krainy.

## Multiplayer

Uruchom serwer WebSocket przez `npm start`. W zakładce Online podaj adres `ws://localhost:8787/ws` dla testów lokalnych albo adres `wss://...` hostowanego serwera. Publiczne pokoje wymagają TLS/WSS i poprawnego `ALLOWED_ORIGINS`. Pokoje są tymczasowe i przechowywane w pamięci serwera.

## Testy

```bash
npm test
```

Testy sprawdzają start PWA, migrację zapisów, sześć krain, dostępny fallback 2D, spójność geometrii 3D, przepływy ligi i integracyjny przepływ WebSocket.

## Ograniczenia wydania 3.2

- Świat jest proceduralną sceną 3D z podstawowych brył, nie pełnym artystycznym zestawem modeli, animowanych postaci lub gotowych assetów.
- Nie ma jeszcze interakcji awatara poruszającego się po wyspach ani osobnych fizycznych plansz 3D dla każdej minigry.
- Rendering 3D wymaga WebGL i pobrania modułów Three.js; mapa 2D pozostaje rozwiązaniem awaryjnym.
- Pokoje online nadal działają w RAM. Konta, trwała baza, matchmaking i globalne rankingi pozostają poza zakresem MVP.
- Publiczne wdrożenie WebSocket wymaga hostingu serwera i konfiguracji TLS/WSS.
