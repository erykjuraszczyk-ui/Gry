# Kroniki Półki 3.5 — Persistent World

Mobilna gra PWA z eksploracją proceduralnego świata 3D, bohaterem trzecioosobowym, artefaktami, kampanią i pokojami multiplayer.

## Nowości 3.5

- Trwały zapis pokoi i profili graczy w lokalnym magazynie JSON.
- Przywracanie kodów pokoi, identyfikatorów graczy i sesji po restarcie serwera.
- Bezpieczne przechowywanie wyłącznie skrótów tokenów sesyjnych.
- Przywracanie pozycji awatarów 3D i migawki świata po ponownym połączeniu.
- Atomowy zapis przez plik tymczasowy i zmianę nazwy, z uprawnieniami pliku ograniczonymi do właściciela.
- Kontrola stanu trwałego magazynu w endpointzie `/health`.
- Konfigurowalna ścieżka danych przez `GAME_DATA_FILE`.

## Nowości 3.4

- Synchronizacja pozycji awatarów 3D przez WebSocket w obrębie jednego pokoju.
- Zdalne awatary aktualizowane płynnie po stronie klienta.
- Migawka obecnych graczy po wejściu do świata 3D.
- Walidacja współrzędnych, ograniczenie prędkości i limit częstotliwości aktualizacji po stronie serwera.
- Komunikaty wejścia, ruchu i wyjścia z przestrzeni 3D.
- Zachowane pokoje quizowe, wznowienie sesji i lokalny zapis profilu.

## Nowości 3.3

- Sterowalny bohater 3D z proceduralnie zbudowanym modelem.
- Kamera trzecioosobowa podążająca za graczem.
- Sterowanie WASD / strzałkami, joystickiem dotykowym, skokiem i akcją interakcji.
- Ruch ograniczony do platform wysp i korytarzy mostów.
- Sześć kryształów pamięci do zebrania, po jednym na każdej wyspie.
- Trwały zapis zebranych artefaktów w profilu, nagrody +10 monet i +15 XP za nowy artefakt.
- Interakcja z portalem po podejściu do niego: przycisk AKCJA lub klawisz E.
- Zachowany fallback 2D i dotychczasowe minigry / pokoje online.

## Uruchomienie

Wymagany Node.js 24+.

```bash
npm install
npm test
npm start
```

Dla samego PWA uruchom serwer statyczny w katalogu projektu:

```bash
python3 -m http.server 8080
```

Otwórz `http://localhost:8080`. Renderowanie 3D wymaga WebGL oraz pobrania Three.js 0.187.0 z jsDelivr. Gdy WebGL nie jest dostępny, użytkownik może nadal korzystać z mapy 2D i listy krain.

## Sterowanie

| Akcja | Sterowanie |
|---|---|
| Ruch | Joystick ekranowy / WASD / strzałki |
| Skok | Przycisk SKOK / spacja |
| Wejście do portalu | Przycisk AKCJA / E / Enter |
| Kamera | Przeciąganie sceny / gest szczypania |

## Artefakty

Każda wyspa zawiera jeden kryształ pamięci. Zbieranie jest zapisywane lokalnie w profilu. Powtórne zebranie tego samego kryształu nie przyznaje kolejnej nagrody.

## Multiplayer

Wersja 3.3 zachowuje pokoje pytań i odpowiedzi z 3.1/3.2. Pozycje awatarów są synchronizowane w obrębie pokoju. Pokoje, identyfikatory graczy, skróty tokenów i ostatnie pozycje świata są odtwarzane z magazynu JSON po restarcie serwera. Nie ma jeszcze rejestracji kont, zewnętrznej bazy danych ani globalnego matchmakingu.

## Testy

`npm test` sprawdza istniejący smoke test, geometrię 3D, nawigację gracza, granice wysp i logikę nagród oraz testy serwera.

## Ograniczenia

- Model bohatera jest proceduralny i stylizowany, bez zewnętrznych animacji szkieletowych.
- Ruch i skok są lokalne; pozycje awatarów innych graczy są synchronizowane przez serwer pokoju.
- Fizyka jest uproszczona, oparta na obszarach wysp i korytarzach mostów, bez pełnego silnika fizycznego.
- Nie wykonano jeszcze pomiarów FPS na fizycznym REDMAGIC 7.
