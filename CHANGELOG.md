# Changelog

## 3.6.0 — World Identity
- Dodano rejestrację, logowanie, weryfikację sesji i wylogowanie przez HTTP API.
- Dodano haszowanie haseł scrypt z indywidualną solą oraz bezpieczne porównywanie skrótów.
- Dodano losowe tokeny sesyjne; w magazynie zapisywane są wyłącznie ich skróty SHA-256.
- Dodano osobny, atomowy magazyn kont z limitem rozmiaru i uprawnieniami pliku ograniczonymi do właściciela.
- Dodano 30-dniowe sesje, limit prób logowania/rejestracji i walidację żądań JSON.
- Dodano konta w pokojach multiplayer oraz łączenie istniejącego profilu gościa z kontem.
- Zachowano możliwość gry jako gość i odtwarzanie starych zapisów świata bez pola accountId.
- Dodano testy rejestracji, logowania, wylogowania, trwałości kont i łączenia profilu.


## 3.5.0 — Persistent World
- Dodano atomowy, lokalny magazyn JSON pokoi i profili graczy.
- Przywracanie sesji za pomocą skrótów tokenów po restarcie procesu.
- Trwały zapis pozycji świata z ograniczeniem częstotliwości zapisu przy ruchu.
- Dodano walidację danych magazynu, limit rozmiaru i raport stanu w `/health`.
- Dodano test integracyjny restartu serwera i wznowienia sesji z pozycją awatara.


## 3.4.0 — Multiplayer Living World
- Dodano protokół world.enter / world.move / world.leave dla przestrzeni 3D.
- Dodano migawki graczy i komunikaty join/move/left ograniczone do pokoju.
- Dodano serwerową walidację pozycji, limit prędkości i ograniczenie częstotliwości aktualizacji.
- Dodano zdalne awatary 3D z interpolacją ruchu.
- Dodano testy integracyjne synchronizacji i izolacji pokoju.
- Zachowano quizowy multiplayer, reconnect i lokalną progresję.



## 3.3.0 — Living World
- Dodano sterowalnego bohatera 3D i kamerę trzecioosobową.
- Dodano joystick dotykowy, WASD, strzałki, skok i akcję interakcji.
- Dodano kontrolę obszaru ruchu na wyspach i mostach.
- Dodano sześć kryształów pamięci, trwałe zapisy i nagrody XP/monet.
- Dodano interakcję z portalami z bliskiej odległości.
- Dodano testy ruchu, granic świata i modelu bohatera.
- Zachowano mapę 2D, minigry i multiplayer z poprzednich wersji.

## 3.2.0 — 3D World
- Dodano scenę Three.js 0.187.0 z sześcioma proceduralnymi wyspami.
- Dodano centralną bibliotekę, świątynie regionów, wiszące mosty i świecące portale.
- Dodano kamerę OrbitControls z obsługą myszy i dotyku, ograniczonym zoomem oraz resetem widoku.
- Dodano animację unoszenia wysp i raycasting do wyboru portalu.
- Dodano dostępne przyciski regionów i mapę 2D jako fallback, gdy WebGL/CDN nie działa.
- Dodano testy struktury sceny 3D i shellu PWA.
- Zachowano lokalną Ligę i World Online 3.1.

## 3.1.0 — World Online
- Dodano serwer Node.js z kanałem WebSocket i endpointem health.
- Dodano pokoje 2–6 osób z kodami zaproszeń, lobby i potwierdzaniem gotowości.
- Dodano pięć zsynchronizowanych rund, odliczanie czasu i serwerowe naliczanie punktów.
- Dodano wznowienie sesji tokenem po chwilowym rozłączeniu.
- Dodano ekran Online w PWA, konfigurację WSS, Dockerfile i przykład zmiennych środowiskowych.
- Dodano testy integracyjne dwóch klientów oraz test uprawnień gospodarza.

## 3.0.0 — Świat Gier
- Dodano mapę 2.5D z sześcioma krainami, kampanią, profilem i Ligą Lokalną.

## 2.0.0 — Multiplayer Edition
- Rozwinięto lokalną Ligę i tryb pass-and-play.

## 1.0.0
- Pierwsza wersja kampanii, galerii minigier i PWA.
