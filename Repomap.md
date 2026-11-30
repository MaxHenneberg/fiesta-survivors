# Repository-Karte · Fiesta Survivors

Fiesta Survivors ist ein WebGL-Spiel für Desktop-Browser. Der Spieler wählt seinen lokal installierten Fiesta-Online-Sprachordner im Browser aus. Der Clientordner mit `reschar/` und `resmap/` dient als Datenquelle. Die Entwicklung einschließlich aller Worktrees erfolgt unter `C:\Development\FiestaSurvivors`. Bedienung und Ersteinrichtung beschreibt die [README](README.md).

Diese Karte wird bei jedem erfolgreichen Aufgabenabschluss gemeinsam mit [AGENTS.md](AGENTS.md) abgeglichen und bei Änderungen an Struktur, Einstiegspunkten oder Abläufen aktualisiert.

## Vom Start bis zum Spiel

| Einstieg | Zuständigkeit |
| --- | --- |
| [Start.cmd](Start.cmd), [server.cjs](server.cjs) | Lokaler Start und statischer HTTP-Server, standardmäßig unter `http://127.0.0.1:43772/`. Host und Port lassen sich mit `FIESTA_HOST` und `FIESTA_PORT` setzen. |
| [index.html](index.html), [boot.js](boot.js) | HTML-Oberfläche, Reihenfolge der klassischen Browser-Skripte und Anwendungsstart. Bei neuen Laufzeitdateien auch die Auslieferung im Pages-Workflow prüfen. |
| [import-files.json](import-files.json), [import-loader.js](import-loader.js), [import-worker.js](import-worker.js), [tools/](tools/), [vendor/](vendor/) | Quellenlisten `world` und `game`, gezielte Ordnerzugriffe und Konvertierung mit bis zu zwei Workern. Der Loader verteilt die Dateien anhand des Manifests und führt die Teilpakete zusammen. Die ausgewählten Originaldateien bleiben lokal. IndexedDB hält die konvertierten Daten für Folgestarts bereit. |
| [character.js](character.js), [worldmap.js](worldmap.js) | Charakterauswahl und Gebietsauswahl. Zugehörige Styles stehen in `character.css` und `worldmap.css`. |
| [game.js](game.js), [balancing.js](balancing.js), [balancing/](balancing/) | Spielsimulation und Balance-Konfiguration. Spieler- und Charakterwerte stehen direkt in `balancing/`, Gegner und Beute in den Gebietsordnern. Format und Schemas sind unter [balancing/README.md](balancing/README.md) dokumentiert. |
| [armor-data.js](armor-data.js), [forge.js](forge.js), [forge-ui.js](forge-ui.js), [pets.js](pets.js) | Rüstungsdaten, Schmiedelogik, Schmiedeoberfläche und Begleiter. Die Schmiede trennt Materialvorräte und Chancen nach Item-Tier sowie Waffen und Rüstung; die Regeln stehen in `balancing/player.json`. |
| [render.js](render.js), [spell-effects.js](spell-effects.js), [ui.js](ui.js) | Darstellung der Spielwelt, Zaubereffekte und Spieloberfläche. Der Bossrahmen nutzt TargetWin.nif und den in mob.json hinterlegten Namen und Porträtverweis. Das Spiegelbild zeigt die ausgewählte Klasse mit dem Schatten-Shader. Allgemeine Styles liegen in `style.css`, spezialisierte unter anderem in `forge.css` und `welcome.css`. |
| [assets/](assets/), [tests/](tests/) | Lokale Ressourcen für Entwicklung und Tests sowie Simulations-, Browser- und Exportprüfungen. Das Modellpaket `assets/roumen.js` lässt sich laut README mit `python tools/export_fiesta.py` erzeugen. |

Die Minimap verwendet Originalrahmen und Gebietskarten aus dem lokalen Client. Die Fähigkeitenleiste zeigt gelernte Fähigkeiten und bestehende Abklingzeiten aus dem Run an.

Der Wellentimer rechts im HUD verwendet die vom Menü-Exporter aus `QuestTime.nif` gelesene Grafik. Wellenanzahl und Restzeit stammen aus `wave_scaling` in der `mob.json` des aktiven Gebiets. Der Boss erscheint nach Ablauf der letzten Welle; im Schattenverlies zählt die Dauer des letzten Raums.

Mit dem Bossauftritt enden die regulären Spawns, auch im Tick des Erscheinens. Lebende Gegner bleiben aktiv. Boss-Timer und Bodenmarkierungen verwenden dieselben Simulationszeitpunkte. Die Timer-Texturen stammen aus CastingBar.nif. Der Renderer projiziert die eingebetteten Warntexturen aus Kazhul_DangerArea.nif in die tatsächlichen Trefferzonen und spielt beim Aufprall die nativen Effekte ab.

Maras Vervielfältigung sperrt die Spielfläche auf vier Korridore mit vier stationären Kopien ein. Farbe und Symbol für die richtige Kopie erscheinen im Spielfeld. Das Dunkle Spiegelbild speichert den letzten geeigneten Spielerangriff mit dessen Position und verwendet die passenden Klassenanimationen. Geistentzug und Grablichter teilen sich einen Verstärkungszustand. Die Standarte des Goblinkönigs löst bis zu ihrer Interaktion ein Echo des Bebens aus. Die Gitter des Folterkönigs verwenden die originale Gittergeometrie des Schattenverlieses und sperren Laufbahnen, bis der Boss einen Gitterbolzen trifft.

Der Boss-Exporter ergänzt die bereits importierten Modelle um Stand- und Fähigkeitsposen der lokalen KF-Dateien. Die Fähigkeiten des Schleimkönigs, Maras, des Zombiekönigs, des Goblinkönigs und des Folterkönigs orientieren sich an den zugehörigen `ressystem/Action/*.dat` und `reschar/*.kf`-Daten. Maras Vervielfältigung greift ihre in der [offiziellen Kingdom-Quest-Beschreibung](https://fiesta.gamigo.com/de/kingdom-quests) genannte Fähigkeit auf und verwendet den vorhandenen zweiten Angriffsclip. Der Renderer richtet die ursprüngliche Trefferpose am tatsächlichen Auslösezeitpunkt aus. `node --test tests/boss-abilities.test.js` prüft Spawn-Grenze, Timer, Trefferzonen und Mechaniken. Der Browserlauf prüft Zeitphasen, Animationen und HUD-Abstände.

Das Damage Meter unter dem Wellentimer erfasst Treffer einschließlich Flächen- und Zeitschaden je Fähigkeit. Schaden pro Sekunde verwendet die aktive Run-Zeit seit Start oder Rücksetzung; der Reset leert nur die Anzeige.

Fertigkeitsschaden verwendet den vollständigen Schaden der angelegten Waffe einschließlich Verstärkung und den je Fähigkeit konfigurierten Waffenfaktor; Details stehen in `balancing/README.md`. Die Simulation würfelt kritische Treffer beim Einschlag pro Gegner aus. Die Basis und der Schadensfaktor stehen in `balancing/player.json`, der Waffenbonus richtet sich nach der Gegenstandsstufe im Schmiedekatalog. Der Renderer projiziert die Schadenszahlen über das getroffene Monster und zeichnet die beim Clientimport aus `reseffect/Number.nif` extrahierten Originalziffern.

Die Bucht der Gier wird in [tools/export_bay.py](tools/export_bay.py) aus `RouCos03` importiert. Der Referenzausschnitt beginnt auf der 512 × 512 Pixel großen Minikarte bei (120, 164) und misst 108 × 95 Pixel. Gelände und Laufhöhe verwenden dieselben HTD-Dreiecke. Materialschichten, Uferwasser und platzierte Objekte stammen aus INI, BMP, NIF und SHMD. Die begehbare Insel ergibt sich aus der SHBD-Kollision und den gesperrten Brückendecks.

Das Schattenverlies verwendet die vier verbundenen Kammern in `Job1_Dn01.shbd`. Der Schatten-Exporter liefert ihre Schwellen, den Verlauf der drei Gänge, das native Fallgitter und den Partikeleffekt `FragranceofPoison_ground`. `game.js` steuert Raumwellen, Kollision der Gitter, Giftfront und Skelettwachen. Die vier Gegnermodelle verwenden ihre eigenen NIF- und KF-Dateien. Nach dem lokalen Asset-Export prüft `node --test tests/shadow-native.cjs` die Geometrie und Kollision der Originalkarte. `node tests/shadow-browser.cjs` prüft die drei Übergangszustände mit der tatsächlichen WebGL-Darstellung in zwei Desktop-Fenstergrößen.

Das Mondscheingrab nutzt in `tools/export_bay.py` das Originalfeld `EldCem01` mit dem zentralen Wegekreuz (Minimap etwa x=208–380, y=158–292). Der Weltkartenpunkt stammt aus dem Knoten `WM08Nor` in `worldmap.nif`. Die Magier-Freischaltung liegt im Ausrüstungsprofil. Die fünf Wellen verwenden die gebietsweite Spawnfrequenz und je Welle konfigurierbare Gewichte für Zombie, Geist und magischen Stab. Gebietsspezifische Gegner, Tier-2-Material und beide unabhängigen Waffenwürfe stehen in `balancing/moon/`. `boot.js` liest die optionale Originalmusik `PK_Horror01.mp3` beim Clientimport.

**Boss-Only** speichert seine Einstellung lokal und startet das gewählte Gebiet direkt mit dem Boss. Die Simulation setzt Stufe 20, volle Klassen-Lebenspunkte und sämtliche Skills des Klassenpools auf Rang 5. Das Schattenverlies startet dafür in der letzten Kammer. Der Übungsrun überspringt Wellen und vergibt keine Beute, Freischaltungen oder Rekorde.

Die Entwickleroption **Unlock-All** in der Charakterauswahl füllt das lokale Profil über die Waffen-, Rüstungs- und Begleiterkataloge. Die Materialvorräte richten sich nach den konfigurierten Schmiedetiers. Die zwei Originaltaschen aus `ChrInv.nif` schalten zwischen festen Sammlungsplätzen für Tier 1 und Tier 2 um. `armor-data.js` ordnet Tutorial- und Finsternisvarianten ihren Plätzen zu. `character.js` zeigt gefundene Varianten mit ihren jeweiligen Verstärkungen an.

## Lokal prüfen

Kommandos aus dem Repository-Stamm ausführen. Für den Browserimport eine Fiesta-Installation bereithalten.

| Prüfung | Kommando und Voraussetzungen |
| --- | --- |
| Simulation und Geometrie | `node --test tests/game.test.js`. Weitere fachliche Tests liegen als `*.test.js` unter `tests/`, etwa für Balancing, Ausrüstung und Klassenfähigkeiten. |
| Spiel im Browser | `node tests/browser.cjs` mit Playwright und Chrome. Der Test liest standardmäßig den deutschen Referenzclient und erstellt seine temporäre Kopie unter `.build-tools/`. Bei Bedarf `PLAYWRIGHT_MODULE` und `FIESTA_CLIENT_DIR` setzen. Spezialisierte Browserläufe umfassen etwa `tests/forge-browser.cjs`, `tests/hud-layout-browser.cjs` und `tests/worldmap-browser.cjs`. |
| Asset-Konvertierung | Die Python-Prüfungen heißen `tests/*_test.py`. Für den lokalen Fiesta-Exporter nennt die README NumPy, Pillow und PyFFI 2.2.3. |

## Deployment und Sprint-Abnahme

[.github/workflows/pages.yml](.github/workflows/pages.yml) führt die portablen Integrationsprüfungen aus und erstellt das statische Pages-Paket für `main` sowie die offenen PRs aus diesem Repository unabhängig vom Zielbranch. Jeder Lauf setzt die Website aus dem aktuellen `main` und allen offenen PR-Heads zusammen; geschlossene PRs entfallen. Der auslösende PR-Head wird vor dem Deployment auf Aktualität geprüft. Die PR-Vorschau liegt unter `pr/<Nummer>/`; ihre `commit.txt` enthält die veröffentlichte SHA. Pages-Artefakte erhalten je Laufversuch einen eindeutigen Namen; vor dem Deployment wartet der Workflow auf die zugehörigen Artefaktmetadaten. Die Deployment-Jobs sind serialisiert; das GitHub-Environment `github-pages` muss Deployments von PR-Branches zulassen. Die PR-Adresse erscheint auch in der Workflow-Zusammenfassung. Fork-PRs werden aus Sicherheitsgründen nicht veröffentlicht. Abnahmebedingungen stehen in [AGENTS.md](AGENTS.md).

Das Goblinlager (`EldGbl01`) und der Schafottplatz (`EldPri02`) verwenden Originalkartenausschnitte, je fünf 30-Sekunden-Wellen und Tier-2-Beute aus `balancing/goblin/` und `balancing/scaffold/`. Die Weltkartenpunkte `WM10Nor` und `WM21Nor` stehen Magiern nach dem Schattenverlies zur Verfügung. `MapViewInfo.shn` weist dem Goblinlager `Field_DARK04.mp3` als erste Hintergrundmusik zu. Beim Goblin-Modell normalisiert der Exporter die teils doppelt summierten Vertexgewichte, damit sich die Kopfgeometrie nicht streckt. `MobViewInfo.shn` verweist für Goblinmagier und Karazan-Templer auf ihre jeweiligen `Attack1Sho`-Projektil-NIFs; `game.js` bewegt sie nach dem Abschuss geradlinig und entfernt sie beim Tod ihres Urhebers. Beide Fernkämpfer spielen beim Angriff ihre originale Attack-KF ab. Der Effekt-Exporter übernimmt die Originalunterscheidung zwischen lokalen und weltgebundenen Partikeln; der Renderer zieht nur weltgebundene Partikel mit der tatsächlichen Projektilgeschwindigkeit nach. Das vordere Templer-Billboard richtet sich an der auf den Bildschirm projizierten Flugrichtung aus.
