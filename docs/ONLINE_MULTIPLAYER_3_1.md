# Kroniki Półki 3.1 — World Online

## Status

Wersja 3.1 dostarcza działający, minimalny serwer WebSocket do pokoi i wspólnych rund. To nie jest już wyłącznie plan. Zakres MVP jest ograniczony do pokoi tymczasowych i rozgrywek 2–6 osobowych.

## Komponenty

- `server/index.js`: HTTP health endpoint, WebSocket upgrade, walidacja wiadomości, autorytatywny stan pokoju, timery rund i punktacja.
- `js/online-client.js`: ekran Online w PWA, tworzenie pokoju, dołączanie, gotowość, odpowiedzi i wznowienie sesji.
- `tests/server.test.cjs`: test przepływu dwóch graczy i test uprawnień.
- `Dockerfile`: obraz serwera.
- `.env.example`: przykładowa konfiguracja uruchomieniowa.

## Protokół

Klient → serwer:
- `room.create` — utwórz pokój;
- `room.join` — dołącz kodem;
- `room.resume` — wznowienie tokenem;
- `player.ready` — ustaw gotowość;
- `match.start` — rozpoczęcie przez gospodarza;
- `answer.submit` — odpowiedź dla aktywnej rundy;
- `room.leave` — opuszczenie pokoju;
- `ping` — kontrola połączenia.

Serwer → klient:
- `session`, `room.state`, `round.question`, `answer.receipt`, `answer.progress`, `round.result`, `match.finished`, `server.error`, `pong`.

## Reguły autorytatywne

- Kod pokoju jest losowy i ma sześć znaków.
- Maksymalnie sześciu graczy może być w pokoju.
- Gospodarz tworzy pokój i jako jedyny uruchamia mecz.
- Start wymaga co najmniej dwóch połączonych i gotowych graczy.
- Każdy gracz może odpowiedzieć raz na rundę.
- Serwer sam weryfikuje odpowiedź i nalicza 10 punktów za poprawną odpowiedź.
- Odpowiedź po upływie czasu, duplikat i nieaktualny identyfikator rundy są odrzucane.
- Token wznawiania jest generowany kryptograficznie, przechowywany po stronie serwera jako SHA-256 i nie pojawia się w broadcastach stanu pokoju.
- Serwer ogranicza maksymalny rozmiar wiadomości, liczbę wiadomości na połączenie, liczbę prób połączenia z IP i sprawdza Origin.

## Uruchomienie

```bash
npm install
npm test
npm start
```

Health check: `GET /health`. WebSocket: `/ws`.

Na produkcji ustaw `ALLOWED_ORIGINS` na dokładne originy PWA i zakończ TLS na reverse proxy. Serwer musi być dostępny przez `wss://`.

## Ograniczenia

- Pokoje są ulotne i przechowywane w RAM. Restart procesu usuwa pokoje.
- Nie ma kont, globalnego matchmakingu, historii turniejów w chmurze ani trwałej bazy.
- Token sesji jest przechowywany w localStorage przeglądarki; użytkownik może usunąć go przez opuszczenie pokoju. Po rozłączeniu w zakładce Online dostępna jest opcja wznowienia sesji.
- Skalowanie do wielu instancji wymaga wspólnego magazynu stanu i koordynacji (np. Redis) albo trwałej bazy.
