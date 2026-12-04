# Kroniki Półki 3.1 — World Online

Autorska, mobilna gra PWA z kampanią, sześcioma krainami, minigrami, Ligą Lokalną i pokojami multiplayer przez Internet.

## Funkcje

- Mapa 2.5D z sześcioma krainami i odblokowywanymi portalami.
- 12 autorskich tematycznych wyzwań oraz kampania z 12 rozdziałami.
- Profil podróżnika, awatary, XP, poziomy, monety i gwiazdki.
- Liga Lokalna dla 2–6 osób na jednym urządzeniu.
- **World Online 3.1:** pokoje z kodem zaproszenia, 2–6 graczy, gotowość, wspólne rundy, limit czasu, synchronizacja postępu, ponowne dołączenie tokenem i serwerowa punktacja.
- PWA, Service Worker i lokalny zapis profilu.

Minigry są autorskimi, krótkimi wyzwaniami tematycznymi. Nie kopiują komercyjnych plansz, instrukcji ani grafik.

## Wymagania

- Node.js 26 LTS (wspierane jest również Node.js 24 LTS).
- npm.
- Przeglądarka z obsługą PWA i WebSocket.

## Instalacja i uruchomienie

Zainstaluj zależności i uruchom testy. Do konfiguracji produkcyjnego originu skopiuj `.env.example` do `.env` i wpisz właściwą domenę PWA (lokalnie możesz pominąć `.env`):

```bash
npm install
npm test
```

Uruchom serwer pokoi:

```bash
npm start
```

Serwer domyślnie nasłuchuje na porcie 8787 i udostępnia:
- `GET /health` — status usługi,
- `GET /` — informacje o WebSocket,
- `/ws` — połączenie WebSocket.

W PWA otwórz zakładkę **Online** i wpisz `ws://localhost:8787/ws` podczas testów na tym samym komputerze. Na telefonie wpisz adres IP komputera w lokalnej sieci, np. `ws://192.168.1.10:8787/ws`, o ile sieć pozwala na takie połączenie.

## Wystawienie serwera do Internetu

W produkcji używaj HTTPS/WSS. Umieść serwer za reverse proxy TLS, które przekazuje WebSocket na port 8787 i zachowuje nagłówki Upgrade/Connection. Ustaw zmienną środowiskową `ALLOWED_ORIGINS` na dokładne originy hostujące PWA, rozdzielone przecinkami, np. `https://gry.example.pl`.

Przykładowe ustawienia znajdują się w `.env.example`. Dockerfile pozwala uruchomić usługę w kontenerze.

## Jak działa pokój

1. Gospodarz tworzy pokój i otrzymuje sześci znakowy kod.
2. Pozostali gracze dołączają kodem; maksymalnie sześć osób.
3. Każdy uczestnik oznacza gotowość.
4. Gospodarz uruchamia pięć wspólnych rund.
5. Serwer przyjmuje najwyżej jedną odpowiedź na gracza i rundę, pilnuje limitu czasu oraz przyznaje punkty.
6. Token sesji pozwala wznowić połączenie po chwilowym rozłączeniu.

## Testy

```bash
npm test
```

Testy obejmują uruchomienie PWA, migrację lokalnego zapisu, świat gry, ligę lokalną, tworzenie pokoju, dołączanie, wznowienie połączenia, gotowość, punktację i odmowę akcji nieuprawnionemu graczowi.

## Ograniczenia MVP 3.1

- Pokoje i wyniki online są przechowywane w pamięci procesu. Restart serwera usuwa aktywne pokoje; to nie jest jeszcze trwały backend kont.
- Nie ma logowania kontami, znajomych, publicznego matchmakingu ani globalnych rankingów.
- Do produkcji potrzebne są trwała baza danych, monitoring, limity operacyjne i hosting z TLS.
- Mapa pozostaje widokiem CSS 2.5D; pełna scena WebGL/3D to kolejny etap.
- Profil i postęp kampanii nadal są lokalne w przeglądarce. Token pokoju jest oddzielny i zapisany lokalnie tylko do wznowienia sesji.

## Prywatność i bezpieczeństwo

Serwer przechowuje token wznowienia jako skrót SHA-256, nie przesyła tokenów pozostałym graczom, weryfikuje odpowiedzi i punktację po stronie serwera, ogranicza rozmiar i tempo wiadomości oraz filtruje originy przeglądarek przez `ALLOWED_ORIGINS`. Nie wysyłaj publicznie tokenów wznowienia.
