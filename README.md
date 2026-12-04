# Kroniki Półki 3.6 — World Identity

Mobilna gra PWA z eksploracją proceduralnego świata 3D, bohaterem trzecioosobowym, artefaktami, kampanią i pokojami multiplayer.

## Nowości 3.6 — World Identity

- Rejestracja i logowanie konta przez API HTTP.
- Nazwa i adres e-mail konta stają się tożsamością gracza w nowych pokojach online.
- Możliwość podłączenia już istniejącego profilu gościa do konta bez opuszczania lobby.
- Hasła są przechowywane jako skróty scrypt z indywidualną, losową solą.
- Tokeny kont są losowe; serwer przechowuje tylko ich skróty SHA-256.
- Sesje kont mają termin ważności 30 dni i mogą zostać unieważnione przez wylogowanie.
- Osobny, atomowy magazyn kont: `.data/kroniki-polki-auth.json`, konfigurowany przez `GAME_AUTH_FILE`.
- Limit rozmiaru żądań JSON do 4 KB oraz ograniczenie liczby prób logowania/rejestracji na adres IP.
- Zachowano konta gości i zgodność z wcześniejszymi zapisami pokoi.

## API tożsamości

| Metoda | Endpoint | Działanie |
|---|---|---|
| POST | `/api/auth/register` | Rejestracja: `email`, `password`, `displayName` |
| POST | `/api/auth/login` | Logowanie: `email`, `password` |
| GET | `/api/auth/me` | Dane zalogowanego konta |
| POST | `/api/auth/logout` | Unieważnienie bieżącej sesji |

Przykładowa rejestracja:

```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "gracz@example.com",
  "password": "co-najmniej-10-znakow",
  "displayName": "Odkrywca"
}
```

Rejestracja i logowanie zwracają obiekt użytkownika, token sesji oraz czas wygaśnięcia. Token przekazuje się w nagłówku `Authorization: Bearer <token>` do endpointu `/api/auth/me` i `/api/auth/logout`.

### Łączenie konta z multiplayerem

Klient może przekazać token w komunikacie WebSocket `room.create` lub `room.join` jako `accountToken`. Istniejący profil gościa może wysłać `player.account.link` z tym samym polem. Serwer sprawdza token, przypisuje identyfikator konta do gracza i aktualizuje nazwę na nazwę konta.

Powiązanie obejmuje tożsamość gracza online i jego nazwę. **Nie przenosi jeszcze lokalnej kampanii, monet, XP, artefaktów ani zapisów przeglądarki do konta.** To będzie oddzielny etap synchronizacji progresji.

## Bezpieczeństwo i wdrożenie

- Minimalna długość hasła: 10 znaków; maksymalna: 128 znaków.
- Scrypt: sól 16 bajtów i klucz 64 bajty, z parametrami N=16384, r=8, p=1.
- Token sesji ma 256 bitów entropii; zapisany w magazynie jest wyłącznie jego skrót SHA-256.
- Sesja konta wygasa po 30 dniach; wylogowanie usuwa jej skrót z magazynu.
- Ograniczenie liczby prób: 12 prób na adres IP w oknie 15 minut.
- Żądania JSON mają limit 4 KB.
- Magazyn kont jest zapisywany atomowo i otrzymuje uprawnienia pliku ograniczone do właściciela.
- W produkcji używaj HTTPS/WSS, ustaw dokładne domeny w `ALLOWED_ORIGINS` i przechowuj katalog `.data` na trwałym wolumenie, poza publicznym katalogiem serwowania plików.
- Klient PWA zapisuje token sesji i podstawowe dane wyświetlane konta w `localStorage`; skrypt działający w kontekście strony mógłby odczytać token. Wdrożenie powinno mieć restrykcyjną politykę CSP i ochronę przed XSS.
- Nie ma jeszcze potwierdzania adresu e-mail, resetu hasła, MFA ani panelu usuwania konta.
- Magazyn JSON jest przeznaczony dla pojedynczej instancji serwera. Nie jest bazą wielowęzłową ani rozwiązaniem globalnego matchmakingu.

Konfiguracja:

```dotenv
PORT=8787
HOST=0.0.0.0
ALLOWED_ORIGINS=https://twoja-domena.example
GAME_DATA_FILE=.data/kroniki-polki.json
GAME_AUTH_FILE=.data/kroniki-polki-auth.json
```

Jeżeli używasz kontenera, podłącz trwały wolumen obejmujący oba pliki magazynu. Nie publikuj plików danych w repozytorium.

## Nowości 3.5 — Persistent World

- Trwały zapis pokoi i profili graczy w lokalnym magazynie JSON.
- Przywracanie kodów pokoi, identyfikatorów graczy i sesji po restarcie serwera.
- Bezpieczne przechowywanie wyłącznie skrótów tokenów sesyjnych.
- Przywracanie pozycji awatarów 3D i migawki świata po ponownym połączeniu.
- Atomowy zapis przez plik tymczasowy i zmianę nazwy.
- Kontrola stanu trwałego magazynu w endpointzie `/health`.

## Nowości 3.4 — Multiplayer Living World

- Synchronizacja pozycji awatarów 3D przez WebSocket w obrębie jednego pokoju.
- Zdalne awatary aktualizowane płynnie po stronie klienta.
- Migawka obecnych graczy po wejściu do świata 3D.
- Walidacja współrzędnych, ograniczenie prędkości i limit częstotliwości aktualizacji po stronie serwera.

## Nowości 3.3 — Living World

- Sterowalny bohater 3D z proceduralnie zbudowanym modelem.
- Kamera trzecioosobowa podążająca za graczem.
- Sterowanie WASD / strzałkami, joystickiem dotykowym, skokiem i akcją interakcji.
- Ruch ograniczony do platform wysp i korytarzy mostów.
- Sześć kryształów pamięci do zebrania i lokalny zapis artefaktów.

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

## Testy

`npm test` sprawdza smoke test, geometrię 3D, nawigację gracza, granice wysp, nagrody, multiplayer, konta, trwałość sesji i łączenie profilu gościa.

## Ograniczenia ogólne

- Model bohatera jest proceduralny i stylizowany, bez zewnętrznych animacji szkieletowych.
- Ruch i skok są lokalne; pozycje awatarów innych graczy są synchronizowane przez serwer pokoju.
- Fizyka jest uproszczona, bez pełnego silnika fizycznego.
- Brak jeszcze globalnego matchmakingu, list znajomych, gildii i wielowęzłowej bazy danych.
- Nie wykonano jeszcze manualnego testu na REDMAGIC 7 ani pomiarów FPS na fizycznym urządzeniu.
