**Polski** · [English](README.en.md)

# MargoMeter

Licznik obrażeń do [Margonem](https://www.margonem.pl/): panel nad grą liczy walkę na żywo, a okno
szczegółów rozkłada ją tura po turze. SKADA albo Details!, dla Margonem.

## Zobacz na żywo

**[kamilgrocholski.github.io/margometer][preview]** odtwarza nagraną walkę w przeglądarce, bez gry,
i otwiera się instalacją: co trzeba mieć, przycisk i wersja za nim.

[preview]: https://kamilgrocholski.github.io/margometer/

## Instalacja

1. **Zainstaluj menedżer skryptów** w przeglądarce na komputerze: [Tampermonkey][tampermonkey]
   (Chrome, Edge, Firefox, Safari) albo [Violentmonkey][violentmonkey] (bez Safari).
2. **W Chrome i Edge włącz obsługę skryptów użytkownika** na stronie rozszerzenia, w
   `chrome://extensions`. Bez tego nic się nie uruchomi i nic o tym nie powie. W Safari zamiast tego
   włącz menedżera w ustawieniach rozszerzeń przeglądarki.
3. **Kliknij „Zainstaluj” na [stronie dodatku w Greasy Fork][install]** — menedżer zaproponuje
   instalację. Poprzednie wydania leżą na [stronie wydań][latest].
4. **Wejdź do gry i zacznij walkę.** Panel pojawi się nad grą. Jeśli go nie ma, wróć do kroku 2.

Zainstalowana kopia sama sprawdza, czy jest nowsza wersja.

[install]: https://greasyfork.org/pl/scripts/610629-margometer
[latest]: https://github.com/KamilGrocholski/margometer/releases/latest
[tampermonkey]: https://www.tampermonkey.net/
[violentmonkey]: https://violentmonkey.github.io/

## Panel

Panel liczy od pierwszej tury: kto ile zadał, kto ile oberwał, kto ile wyleczył i czym. Kliknięcie
wiersza pokazuje, z czego się składa, najechanie na postać otwiera jej kartę, a Pomocnik obok mówi,
czyja jest tura i kto szykuje cios specjalny. Zakończone walki zostają na półce.

<table>
<tr>
<td valign="top" align="center">
<img src="screenshots/panel-ranking.png" width="390"
alt="Ranking walczących po otrzymanych obrażeniach, a obok okno Pomocnika">
<br><sub><b>Ranking</b></sub>
<br><br>
<img src="screenshots/panel-deep.png" width="390"
alt="Najgłębszy poziom: co przeszło między tą dwójką">
<br><sub><b>Trzeci poziom</b></sub>
<br><br>
<img src="screenshots/panel-shelf.png" width="390"
alt="Półka z walkami, które są jeszcze zapisane">
<br><sub><b>Półka walk</b></sub>
</td>
<td valign="top" align="center">
<img src="screenshots/panel-opened.png" width="390"
alt="Rozwinięty wiersz: od kogo padły obrażenia">
<br><sub><b>Rozwinięty wiersz</b></sub>
<br><br>
<img src="screenshots/panel-half-named.png" width="390"
alt="Rozwinięty „Nieznany sprawca”: kogo dosięgło i czym poszło">
<br><sub><b>Nieznany sprawca</b></sub>
</td>
</tr>
<tr>
<td colspan="2" align="center">
<img src="screenshots/panel-card.png" width="530"
alt="Karta postaci otwarta obok panelu">
<br><sub><b>Karta postaci</b></sub>
</td>
</tr>
</table>

## Okno szczegółów

Ikona wykresu na pasku panelu albo „Szczegóły” przy walce na półce otwierają walkę w dużym oknie nad
grą — także tę, która jeszcze trwa, i wtedy okno idzie za nią. Na górze stoi linia tur, kreska na
każdą turę obu stron, a kliknięcie przypina turę, więc każda zakładka pokazuje walkę taką, jaka była
po niej. Z prawej strony okno mówi o tym, co wskazane: o postaci, o turze, o umiejętności.
„Wszyscy”, „My” i „Oni” zawężają każdą zakładkę do strony.

### Ranking

Wszyscy walczący po wybranej turze: zadane, otrzymane, leczenie oddane i otrzymane, ile przybyło w
tej turze. Nagłówek sortuje, a kliknięcie wiersza otwiera go tak jak w panelu.

<img src="screenshots/panel-details-ranking.png" width="800"
alt="Zakładka Ranking: tabela walczących po ostatniej turze walki">

### Przebieg

Obrażenia zadane i otrzymane, leczenie i to, co wchłonięte, tura po turze dla obu stron — po turach,
narastająco albo każda postać z osobna.

<img src="screenshots/panel-details-course.png" width="800"
alt="Zakładka Przebieg: słupki obrażeń i leczenia tura po turze, osobno dla obu stron">

### Przegląd

Walka w liczbach — postaci, użycia umiejętności, luki w efektach, umiejętności, które czekały
gotowe, i te, których nikt nie użył — a pod nimi życie każdej postaci przez całą walkę, z jej turami
i umiejętnościami.

<img src="screenshots/panel-details-overview.png" width="800"
alt="Zakładka Przegląd: liczby walki, a pod nimi pasek życia każdej postaci">

### Umiejętności

Wiersz to umiejętność, znak na nim to każde jej użycie, a pod nazwą stoi odnowienie. Kliknięcie
nazwy rozwija umiejętność na postaci, które jej używały.

<img src="screenshots/panel-details-skills.png" width="800"
alt="Zakładka Umiejętności: każde użycie każdej umiejętności na osi walki">

### Efekty

Co na kim stało i przez ile jego własnych tur, a także gdzie efekt zniknął na chwilę i wrócił.

<img src="screenshots/panel-details-effects.png" width="800"
alt="Zakładka Efekty: paski efektów na każdej postaci, z lukami zaznaczonymi ramką">

### Bonusy i stany

Bonusy legendarne, ogłuszenia, zamrożenia, rany i utracone tury — kto dał, na kim, ze strony na
stronę i na sobie. Kliknięcie wiersza pokazuje każde odpalenie.

<img src="screenshots/panel-details-bonuses.png" width="800"
alt="Zakładka Bonusy i stany: tabela odpaleń z wyborem, kto dał i na kim">

### Tury

Dziennik każdej tury walki: kto, czym, w kogo i ile. Najechanie pokazuje całą turę, a kliknięcie ją
przypina.

<img src="screenshots/panel-details-turns.png" width="800"
alt="Zakładka Tury: dziennik walki, wiersz na każdą turę">

### Postać

Jedna postać przez jej własne tury: życie, każda umiejętność z odnowieniem, a dla twojej postaci
także odnowienia, które podała gra, i każdy status, który na niej stał.

<img src="screenshots/panel-details-person.png" width="800"
alt="Zakładka Postać: życie, tury, umiejętności i statusy jednej postaci">

## Wsparcie

Jeśli MargoMeter ci się przydaje, możesz [postawić mi kawę na buycoffee.to][coffee], także BLIKiem.

[coffee]: https://buycoffee.to/kamil-grocholski
