# Kroniki Półki 3.2 — World 3D

## Scena

Wydanie 3.2 dodaje renderowaną scenę 3D opartą o Three.js 0.187.0. Wszystkie obiekty sceny są tworzone proceduralnie z podstawowych geometrii, bez plików GLB/GLTF i bez tekstur zewnętrznych.

## Elementy świata

- sześć wysp przypisanych do katalogu REALMS;
- centralna Biblioteka Centralna z budynkiem i wieżami;
- świątynie na pozostałych wyspach;
- kamienne bryły podłoża, platformy i obrzeża;
- mosty łączące krainy z centrum;
- świecące portale oraz raycasting wyboru krainy;
- dekoracyjne drzewa i tło gwiezdne.

## Sterowanie

`OrbitControls` zapewnia obrót, zoom i gesty dotykowe. Kamera ma ograniczony zakres odległości i kąta, a przycisk resetu przywraca widok początkowy. Wyspy mają lekką animację unoszenia.

## Integracja

`js/app-core.js` udostępnia `window.KronikiWorldAPI` z listą regionów, stanem odblokowania i funkcją openRealm. `js/world-3d.mjs` pobiera ten interfejs, tworzy scenę i obsługuje interakcje. Lista przycisków regionów w DOM zapewnia alternatywę dostępną oraz sterowanie bez raycastingu.

## Wydajność

- WebGLRenderer z `powerPreference: low-power`;
- pixel ratio ograniczony do 1.35;
- wyłączone kosztowne cienie;
- mała liczba segmentów geometrii;
- brak post-processingu i ciężkich modeli;
- ResizeObserver dopasowuje renderer do kontenera;
- scena jest zwalniana po opuszczeniu widoku świata.

## Fallback i offline

Mapa CSS 2D pozostaje widoczna, dopóki scena WebGL nie zostanie pomyślnie uruchomiona. W przypadku braku WebGL, niedostępności CDN lub braku obsługi modułów użytkownik nadal może otwierać krainy przyciskami. Service Worker cache'uje plik modułu aplikacji i może przechowywać zasoby CDN po pierwszym udanym pobraniu.

## Ograniczenia

Wydanie nie zawiera jeszcze modeli postaci, animacji szkieletowej, fizycznego sterowania awatarem, niezależnych plansz 3D dla minigier ani własnego silnika asset streaming. Jest to proceduralna scena świata 3D, nie pełna produkcja klasy AAA.
