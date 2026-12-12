# Balancing

Die JSON-Dateien werden beim Laden der Webseite eingelesen. Beim Entwickeln übernimmt **Entwickleroptionen → Balancing-Dateien neu laden** Änderungen sofort; ein Neuladen der Seite funktioniert ebenfalls. Der Fiesta-Ordner muss dafür nicht erneut importiert werden. Auf GitHub Pages wird das Verzeichnis gemeinsam mit der Anwendung veröffentlicht.

## Schemas und Feldbeschreibungen

JSON unterstützt keine Kommentare. Deshalb stehen die verbindlichen Feldbeschreibungen in JSON-Schema-Dateien nach Draft 2020-12. Die `description`-Texte erklären Zweck, Einheit und Auswirkung eines Feldes und werden von JSON-fähigen Editoren angezeigt. Für alle Karten wird dasselbe Schema pro Dateityp verwendet:

| Balancing-Datei | Schema | Inhalt |
| --- | --- | --- |
| `character.json` | [`schemas/character.schema.json`](schemas/character.schema.json) | Erfahrungsbedarf und Grund-HP je Stufe |
| `player.json` | [`schemas/player.schema.json`](schemas/player.schema.json) | Klassen, Bewegung, Kampf, Fertigkeiten, Waffen, Rüstung und Verstärkung |
| `roumen/mob.json`, `bay/mob.json`, `specialization/mob.json`, `moon/mob.json` | [`schemas/mob.schema.json`](schemas/mob.schema.json) | Gegner-Grundwerte, Wellen, Spawnregeln und XP-Multiplikator |
| `roumen/loot.json`, `bay/loot.json`, `specialization/loot.json`, `moon/loot.json` | [`schemas/loot.schema.json`](schemas/loot.schema.json) | Item-Drops, Chancen, Kategorien und Dropgruppen |

Die Schemas dokumentieren auch optionale Werte und zulässige Einheiten. IDs bleiben die bestehenden internen Klassen-, Fertigkeits-, Gegner- und Item-IDs. Die bestehende Schreibweise `hp_modifer_end` und `dmg_modifer_end` wird aus Kompatibilitätsgründen beibehalten.

* `character.json`: Für jede Charakterstufe sind `xp_needed` (Erfahrung bis zur nächsten Stufe) und `hp` hinterlegt. Die bisherigen Grund-Lebenspunkte bleiben auf allen Stufen 80; der Klassenfaktor des Jägers steht in `player.json`.
* `player.json`: Klassen, Kampf, Fertigkeiten, Waffen, Rüstungsverteidigung und Verstärkung. Vorhandene interne Item- und Skill-IDs bleiben dabei unverändert.
* `roumen/`, `bay/`, `specialization/`, `moon/`, `goblin/`, `scaffold/`: Balancing für Roumen, die Bucht der Gier, das Schattenverlies und das Mondscheingrab.

Jede `mob.json` führt die Gegner über ihre internen IDs mit `name` (Anzeigename), `portrait` (importierter MobPortrait-Dateiname ohne Endung oder `player` für das klassenspezifische Spiegelbild), `base_hp`, `base_dmg`, `speed` und `xp` auf. `spawn` definiert Boss, Spawnintervalle und Gegnerauswahl. Der Boss erscheint nach Ablauf der letzten Welle; sein Zeitpunkt ergibt sich aus den Wellendauern. `wave_scaling` ist zeitlich geordnet; `duration` ist die Länge in Sekunden. Die Felder `hp_modifer_end`, `dmg_modifer_end`, `loot_modifier_end` und `loot_progress_end` enthalten jeweils den Zielwert am Ende der Welle. Der Startwert der ersten Welle ist 1 für HP, Schaden und Beute sowie 0 für Loot-Fortschritt. Jede weitere Welle startet beim `*_end`-Wert ihrer Vorgängerin. Die Engine interpoliert zwischen Start und Ziel gleichmäßig über `duration`; dadurch bleiben Übergänge stetig, ohne doppelte Startfelder. `speed_modifier` gilt konstant über die jeweilige Welle. Die letzte Welle behält nach ihrer Dauer ihre Zielwerte bei. Boss-Grundwerte werden nicht durch Wellen verstärkt.

In `loot.json` liegen Einträge für Waffen, Rüstung, Materialien, Haustiere und Erfahrungskristalle. `_groups.<name>.base_chance` bestimmt die Gesamtchance für einen Drop aus der Gruppe und wird mit dem Loot-Modifikator der aktuellen Welle multipliziert. Nach erfolgreichem Wurf wird ein verfügbares Item proportional zu seiner `base_chance` ausgewählt: Das Gewicht 1 ist Standard, 2 ist doppelt so wahrscheinlich wie 1. `boss_only` und `available_after` filtern die Auswahl; bereits besessene oder liegende Rüstung wird ausgeschlossen. Items ohne Gruppe verwenden `base_chance` weiterhin als direkte Wahrscheinlichkeit. `end_chance` und `roll_below` werden nicht mehr benötigt.

[mine-jewelry.json](mine-jewelry.json) enthält Schmuckwerte und zwei getrennte Begegnungswürfe (Eiscitra und Sturmcitra). Eiscitra kündigt ab 60 % Leben einen zweiten Eismeteor an. Sturmcitra legt ab 70 % nach dem verfolgenden Tornado einen querenden Tornado nach und verkürzt unter 35 % die Angriffspausen. Jeder erfolgreiche Wurf vergibt ein gleich gewichtetes, noch fehlendes Teil. Die Verbesserung verwendet die Tier-2-Rüstungsraten und einen Tier-2-Stein. `damage` gilt in Prozentpunkten, `hp` als maximale Lebenspunkte. Ab zwei angelegten Teilen erhöht `extra_jumps` nur für den Magier die Zahl der Blitz-Übersprünge über das normale Limit hinaus. Ab drei Teilen pulsieren getroffene lebende Gegner `pulse_duration` Sekunden lang alle `pulse_interval` Sekunden; jeder Puls trifft sie selbst und Gegner innerhalb von `pulse_radius` mit `pulse_damage_modifier` des direkten Blitzschadens vor Schmuck- und Kritmultiplikatoren. Aktuell sind das zwei zusätzliche Sprünge, drei Pulse im Sekundentakt, Radius 2 und 25 % Schaden. Pulse verwenden die isolierte Originalwolke aus `LightningBoltLEA1_CS`, durchdringen keine geschlossenen Tore und erzeugen keine weiteren Pulse oder Sprünge; erneuter direkter Treffer erneuert die Dauer. Feuerblitz und Magieexplosion behalten ihre regulären Abklingzeiten.

Unabhängige Waffenwürfe beim Bosssieg verwenden die Chance jedes einzelnen Eintrags. `boss_weapon` kennzeichnet die seltene Zusatzwaffe. Materialdrops können ihr Item-Tier über `tier` angeben.

Die bisherige Erfahrungskurve ist vollständig ausgeschrieben. Ab Stufe 20 endet der Stufenaufstieg. Zur Vermeidung versteckter Fallbackwerte müssen alle aufgeführten JSON-Dateien erreichbar und syntaktisch korrekt sein.

Die Verstärkung wird unter `player.enhancement.tiers` je Item-Tier und getrennt für `weapon` und `armor` konfiguriert. `success_rate` und `downgrade_rate` enthalten Wahrscheinlichkeiten von 0 bis 1 pro Versuch auf +1, +2 usw. Die Rückstufung wird nur bei Fehlschlag separat gewürfelt; ohne Rückstufung bleibt die Stufe erhalten. Materialarten richten sich weiterhin nach der Verstärkungsstufe, ihr Item-Tier muss zum Ausrüstungsgegenstand passen. Bestehende Gegenstände und Materialien ohne Tier gelten als Tier 1.

Die Höchststufe ist +12. Für +11 und +12 gelten zunächst dieselben separat konfigurierbaren Chancen und Boni wie für +10; als Material wird Karis des jeweiligen Item-Tiers verwendet. Ein Doppelerfolg endet spätestens bei +12.

Fertigkeiten verursachen ausschließlich einen Anteil des tatsächlichen Waffenschadens einschließlich Verstärkung. Der erste Rang nutzt `weapon_modifier`; jeder weitere Rang erhöht diesen Schaden relativ um `rank_damage_modifier`. Gift und Blutung verwenden je Tick `dot_weapon_modifier` und denselben Rangzuwachs. Für Magiegeschoss und Standardschuss heißen die Faktoren `power_weapon_modifier` beziehungsweise `basic_weapon_modifier`; für jedes Magiegeschoss-Upgrade wirkt zusätzlich `power_rank_modifier`. `cooldown_rank_reduction` reduziert bei offensiven Fertigkeiten die Abklingzeit pro zusätzlichem Rang um die angegebene Zahl Sekunden, mindestens auf 0,01 Sekunden. Feuer-Flächenschaden skaliert mit dem fertigen Trefferschaden.

`enhancement.weapon_bonus_per_level` enthält für jede Verstärkungsstufe den additiven Anteil des jeweiligen Waffengrundschadens. Beispiel: Bei 100 Grundschaden und `[0.1, 0.2]` ergibt +2 insgesamt 130 Schaden. Die Summe wird auf ganze Schadenspunkte gerundet. `bonus_per_level` bleibt für Rüstungsverstärkung zuständig.

### Krieger und Kleriker

Todeshieb und Dreifachschlag treffen bei jeder Treffermarke alle Ziele im Frontkegel (Halbwinkel `cone_half_angle`, Radius `fighter.range`). Spöttischer Tritt verursacht skalierenden Waffenschaden und stößt normale Gegner um bis zu `knockback` Weltmeter zurück. Bosse behalten ihre Position. Der Dreifachschlag heilt um `life_steal` des am Hauptziel tatsächlich entzogenen Lebens. Überzähliger Schaden und zusätzliche Schmuckziele zählen dabei nicht.

**Segnung** trifft beim Aktivieren und danach alle 0,5 Sekunden im eingestellten Radius. Vier Ticks teilen sich je Ziel einen Kritwurf und den gerundeten Schaden aus `Waffenschaden × weapon_modifier × Rangfaktor` samt Trefferboni. Jeder Tick zahlt die Differenz zum bisher gerundeten Anteil. So ergeben 24 Ticks in zwölf Sekunden denselben Gesamtschaden wie sechs volle Treffer. Außerhalb des Radius oder hinter einem geschlossenen Tor entsteht kein Anteil. **Standhalten** reflektiert nach einem erlittenen und überlebten Treffer `Waffenschaden × weapon_modifier × Rangfaktor + Verteidigung × defense_modifier` auf dessen Verursacher. Für beide gilt `Rangfaktor = 1 + (Rang − 1) × rank_damage_modifier`. Waffenverstärkung fließt über den tatsächlichen Waffenschaden ein. Treffer verwenden die gewöhnlichen Schadensboni, kritischen Treffer und Rundung.

### Monster-Spawns

In jeder Gebietsdatei steuert `spawn.speed_multiplier` die Spawngeschwindigkeit: `1` erhält das bisherige Intervall, `2` halbiert es und `0.5` verdoppelt es. `interval_start`, `interval_per_second` und `interval_min` bestimmen weiterhin den zeitlichen Verlauf. `max_enemies` begrenzt die gleichzeitigen regulären Gegner. Ab dem Bossauftritt endet der reguläre Spawn. Startgegner, Boss und feste Raumwachen sind davon unabhängig.

`spawn.pool` enthält pro Monster `mob`, `after` (Freischaltung nach Run-Sekunden) und `weight` (relatives Gewicht). Beispiel: Gewichte 1 und 3 ergeben bei zwei freigeschalteten Monstern 25 % und 75 %. Gewicht 0 deaktiviert den Eintrag; sind alle freigeschalteten Gewichte 0, erscheint bis zur nächsten Freischaltung kein reguläres Monster. Die Gewichte werden nach jeder Freischaltung neu auf die verfügbaren Monster normiert. Die bisherigen Werte entsprechen der früheren Verteilung nach Freischaltung aller Monster; davor ändern sich die relativen Anteile.

Jede Welle in `wave_scaling` hat zusätzlich `spawn_speed_multiplier` und `spawn_rarity`. Beide verwenden 1 als neutralen Standard: Der Geschwindigkeitswert multipliziert die gebietsweite Spawnfrequenz; `spawn_rarity` multipliziert für jede Mob-ID das Basisgewicht im Spawn-Pool. Zum Beispiel ergeben Basisgewichte 1 und 3 mit Wellenfaktoren 2 und 1 die relativen Gewichte 2 und 3. Ein Faktor 0 verhindert reguläre Spawns dieses Monsters in der Welle; `after` muss weiterhin erfüllt sein. Fehlende Wellenwerte gelten als 1. Bei einem Wellenwechsel gelten die neuen Gewichte für die nächste Auswahl; die neue Geschwindigkeit wird beim nächsten regulären Spawn für dessen folgendes Intervall übernommen. Im Schattenverlies bestimmt der aktuelle Raum die Welle.

## Aufstiegsquest

In `promotion/mob.json` enthält `trial` die Startstufe, die Ränge der Klassenfertigkeiten, die Lebenspunkte der beiden Verbündeten und das Trefferintervall der Verteidigungsgegner. Die Dauer der Verteidigung ergibt sich aus der Summe der `wave_scaling`-Dauern. Die erste Spezialisierung schaltet den Zugang zur Quest frei. Die Prüfung hat keine Beutetabelle.
