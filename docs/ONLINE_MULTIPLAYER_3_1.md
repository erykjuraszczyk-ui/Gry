# Etap 3.1 — Multiplayer Internetowy (plan)

Ten dokument jest planem architektury. Wersja 3.0 nie zawiera jeszcze działającego multiplayera przez Internet.

## Zakres MVP
- pokoje prywatne tworzone kodem zaproszenia;
- 2–6 graczy;
- synchronizacja stanu pokoju, kolejki i rund;
- ponowne dołączenie po rozłączeniu;
- serwerowa walidacja odpowiedzi, punktów i nagród;
- prywatna tabela wyników pokoju.

## Zalecany podział
- **Klient PWA:** lobby, zaproszenia, gotowość, stan rundy i odzyskanie sesji.
- **API HTTPS:** utworzenie pokoju, dołączenie, profil, historia i token sesji.
- **WebSocket Gateway:** `room.join`, `player.ready`, `round.start`, `answer.submit`, `score.update`, `room.resume`.
- **Game Session Service:** autorytatywny stan turnieju i walidacja limitów czasu.
- **Persistence:** PostgreSQL dla kont, pokoi i wyników; Redis lub rozproszona pamięć krótkotrwała dla aktywnych sesji.

## Minimalny model danych
- `users(id, display_name, avatar_id, created_at)`
- `rooms(id, invite_code_hash, host_user_id, status, game_mode, created_at, expires_at)`
- `room_players(room_id, user_id, seat, ready, connected_at)`
- `matches(id, room_id, state, current_round, started_at, finished_at)`
- `match_events(id, match_id, sequence, player_id, event_type, payload, created_at)`
- `match_results(match_id, player_id, score, placement)`

## Bezpieczeństwo
- Zaproszenia generować kryptograficznie i przechowywać w bazie jako skrót.
- Ograniczać próby dołączania i częstotliwość odpowiedzi.
- Walidować każde zdarzenie po stronie serwera.
- Stosować identyfikatory sekwencyjne i idempotencję.
- Odrzucać wyniki przesłane wyłącznie jako zaufane liczby z klienta.
- Wygaszać nieaktywne pokoje i bezpiecznie obsługiwać ponowne połączenie.

## Kryteria akceptacji
1. Dwóch klientów dołącza do tego samego pokoju.
2. Każdy klient widzi tę samą kolejność i numer rundy.
3. Ponowne przesłanie tej samej odpowiedzi nie przyznaje punktów dwukrotnie.
4. Reconnect nie resetuje wyniku.
5. Nieautoryzowany klient nie dołącza bez prawidłowego zaproszenia.
6. Serwer odrzuca błędne lub spóźnione odpowiedzi.
