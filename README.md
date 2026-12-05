# Fiesta Survivors – Nacht über Roumen

Die Webadresse von Fiesta Survivors in einem Desktop-Browser mit aktiviertem WebGL öffnen. Zum lokalen Start unter Windows im Projektordner `Start.cmd` ausführen (benötigt Node.js). Beim ersten Besuch auf **Spielordner auswählen** klicken und den Sprachordner wählen, in dem `reschar` und `resmap` liegen, etwa `C:\Program Files (x86)\Glyph\Games\FiestaOnline\DE`. Eine Rückfrage zur Ordnerauswahl im Browser bestätigen.

Mit WASD oder den Pfeiltasten bewegen, mit der Leertaste spurten, mit Esc pausieren. Rubi greift selbstständig an. Seelensplitter schalten neue Fähigkeiten frei. Nach fünf Minuten erscheint der Boss des gewählten Gebiets.

## Fortschritt und Beute

Beide Klassen beginnen mit ihrer Stufe-1-Waffe und ohne angelegte Rüstung. Pro Stufenaufstieg steigt der EXP-Bedarf um 20 %, auf die nächste ganze Einheit aufgerundet; Stufe 20 ist das Maximum. Gegner werden bis zur fünften Minute stärker und lassen häufiger Rüstung und Verstärkungsmaterial fallen. Elrue kann von Anfang an erscheinen, Lix ab 1:30 und Xir in der letzten Minute. Karis kann nur ein Boss hinterlassen.

In Roumen lassen Monster das Novizen- beziehungsweise gewöhnliche Rüstungsset fallen; der Schleimkönig gibt Langstab beziehungsweise Langbogen. In der Bucht der Gier gibt es Magier- beziehungsweise lederverstärkte Rüstung und nach dem Sieg über Mara Magierstab beziehungsweise leichten Bogen. Das Schattenverlies enthält keine Rüstungsdrops; das Spiegelbild gibt Roumenstab beziehungsweise Stahlarmbrust. Mit dem Sieg des Magiers über das Spiegelbild öffnet sich das Mondscheingrab. Zombies, magische Stäbe und Geister bewachen dort die Entzückende Rüstung. Der Zombiekönig gibt den Reizenden Stab und mit 10 % Chance zusätzlich das Zepter der Macht des Zombiekönigs. Die Ausrüstung und Schmiedesteine des Gebiets gehören zu Tier 2. Im Goblinlager kämpfen Goblins und Werbären; der Goblinkönig bewacht den Stab der Macht und mit 10 % Chance das Zepter des Geistes des Goblinkönigs. Dort fällt die Seidene Rüstung. Am Schafottplatz bewachen Gefangene, Folterer und Karazan-Templer die Seelenrüstung; der Folterkönig gibt den Stab des Geistes und mit 10 % Chance ein Feenzepter. Beide Gebiete sind für Magier nach dem Schattenverlies über die Weltkarte zugänglich und verwenden Tier 2. Ihre fünf Wellen dauern jeweils 30 Sekunden. Goblinmagier und Karazan-Templer verschießen ausweichbare Originalprojektile. Jedes Rüstungsteil eines Sets kann nur einmal gleichzeitig im Besitz oder als liegende Beute vorhanden sein. Die ursprünglichen Gegenstandsstufen sind keine Ausrüstungsvoraussetzung.

## Originaldaten

Bei der ersten Auswahl öffnet der Browser die im Manifest `import-files.json` verzeichneten Originaldateien und die vorhandenen Spielsounds. Unter Windows verwendet das Spiel den klassischen Ordnerdialog, weil der direkte Zugriff auf die benötigte INI-Datei dort gesperrt ist. Das Spiel filtert die vom Browser aufgelisteten Dateinamen vor dem Lesen. Auf anderen Desktopplattformen kann es die benötigten Pfade über die direkte Ordnerauswahl öffnen. Der Browser sichert die benötigten Quelldateien beim ersten Auswählen einmalig in IndexedDB. Danach lädt er die Charakterauswahl. Erst beim Betreten eines Gebiets konvertiert ein Worker dessen Karte, Gegner und Gebietseffekte. Dabei erscheint das Original-Ladebild der Karte. Bereits besuchte Gebiete kommen aus dem lokalen Cache. Auch nach einem Browserneustart lassen sich bislang unbesuchte Gebiete ohne Ordnerdialog öffnen. Die gespeicherten Dateien gehören zum Browserprofil und zur Webadresse. Bei gelöschten Websitedaten oder über **Spieldaten neu einlesen** wird der Ordner erneut gewählt. Ein vollständiger Cache der vorherigen Vier-Klassen-Version bleibt nutzbar; dort zeigt der Ladeschirm die bereits vorhandene Gebietskarte statt der zuvor nicht importierten Ladeillustration.

Der Webserver liefert ausschließlich die statische Anwendung samt `import-files.json`, `import-worker.js`, `vendor/` und den Python-Modulen in `tools/` aus. Er kann auf einem anderen Rechner laufen. Die Installation bleibt auf dem Gerät des Spielers, und die ausgewählten Dateien werden nicht hochgeladen. Die Originaldateien gehören zu Fiesta Online.

Für den Start auf einem Server im lokalen Netz im Projektordner in PowerShell ausführen:

```powershell
$env:FIESTA_HOST = "0.0.0.0"
node server.cjs
```

Auf dem Spielgerät `http://<Server-IP>:43772/` öffnen. Standardmäßig lauscht der Server auf `127.0.0.1`. Mit `FIESTA_PORT` lässt sich der Port ändern.

## Entwicklung

Die Entwickleroption **Unlock-All** schaltet die klassenspezifischen Gebiete frei, ergänzt die Ausrüstung beider Klassen und alle Begleiter und setzt den Vorrat jedes Schmiedesteins pro Tier auf 99. Die zwei Taschen im Inventar zeigen feste Sammlungsplätze für Tier 1 und Tier 2. Grau dargestellte Plätze werden mit dem Fund nutzbar. Bei einem Platz mit mehreren Varianten öffnet ein Klick die Auswahl mit ihren Verteidigungswerten und Verstärkungen. Die Auswahl und Verstärkungsstufen der angelegten Gegenstände bleiben erhalten.

Mit Node.js führt `node --test tests/game.test.js` die Integrationstests der Simulation und die Geometrieprüfung aus. Für die Browserprüfung zusätzlich Playwright und Chrome installieren. `node tests/map-loading-browser.cjs` prüft den echten Einmalimport, Browserneustart, Gebietswechsel und Speicherfreigabe. `node tests/browser.cjs` prüft die Spielregressionen mit dem lokal exportierten Gesamtpaket. Optional verweist `PLAYWRIGHT_MODULE` auf eine vorhandene Playwright-Installation.

Für die Simulationstests lässt sich das lokale Modellpaket `assets/roumen.js` aus der benachbarten Installation neu erstellen. Dazu im Projektordner `python tools/export_fiesta.py` mit `numpy`, `Pillow` und `PyFFI==2.2.3` ausführen. Für den Browsertest kann `FIESTA_CLIENT_DIR` auf einen anderen Installationsordner zeigen.
