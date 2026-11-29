# Balancing

Die JSON-Dateien werden beim Laden der Webseite eingelesen. Änderungen nach dem Speichern mit einem Neuladen der Seite übernehmen; der Fiesta-Ordner muss dafür nicht erneut importiert werden. Auf GitHub Pages wird das Verzeichnis gemeinsam mit der Anwendung veröffentlicht.

* `character.json`: Für jede Charakterstufe sind `xp_needed` (Erfahrung bis zur nächsten Stufe) und `hp` hinterlegt. Die bisherigen Grund-Lebenspunkte bleiben auf allen Stufen 80; der Klassenfaktor des Jägers steht in `player.json`.
* `player.json`: Klassen, Kampf, Fertigkeiten, Waffen, Rüstungsverteidigung und Verstärkung. Vorhandene interne Item- und Skill-IDs bleiben dabei unverändert.
* `roumen/`, `bay/`, `specialization/`: Balancing für Roumen, die Bucht der Gier und das Schattenverlies.

Jede `mob.json` führt die Gegner über ihre internen IDs mit `base_hp`, `base_dmg`, `speed` und `xp` auf. `spawn` definiert Boss, Bosszeit, Spawnintervalle und Gegnerauswahl. `wave_scaling` ist zeitlich geordnet; `duration` ist die Länge in Sekunden. `hp_modifer` und `dmg_modifer` multiplizieren die jeweiligen Gegner-Grundwerte. Optionale `_end`-Felder interpolieren während der Welle stufenlos; ohne sie bleibt der Anfangswert konstant. `loot_modifier` multipliziert die Fundchancen, `speed_modifier` die Gegnergeschwindigkeit. `loot_progress` und `loot_progress_end` steuern zusätzlich den bisherigen stetigen Anstieg der Grundchancen; die letzte Welle läuft über ihr Ende hinaus mit ihren Endwerten weiter. Boss-Grundwerte werden nicht durch Wellen verstärkt.

In `loot.json` liegen Einträge für die Waffen, Rüstungsteile, Materialien, Haustiere und Erfahrungskristalle der jeweiligen Karte. `base_chance` ist eine Wahrscheinlichkeit zwischen 0 und 1, `boss_only` kennzeichnet Bossbeute. Rüstungsteile und Materialien verwenden zusätzlich `_groups`: Bei Rüstung wird zuerst die Summe der Einzelchancen geprüft und anschließend ein noch verfügbares Teil proportional zu seinen Einzelchancen gezogen. Bei Materialien legt `_groups.material` die Gesamtchance fest; die Einzelchancen bestimmen die Auswahl und `available_after` die Freischaltzeit. Die Werte `end_chance` bilden die bisherigen mit der Zeit steigenden Chancen ab. Waffen werden bei aktivem `boss_only` als Bossbelohnung direkt gutgeschrieben. Vergebene Rüstungsteile droppen nicht erneut.

Die bisherige Erfahrungskurve ist vollständig ausgeschrieben. Ab Stufe 20 endet der Stufenaufstieg. Zur Vermeidung versteckter Fallbackwerte müssen alle aufgeführten JSON-Dateien erreichbar und syntaktisch korrekt sein.
