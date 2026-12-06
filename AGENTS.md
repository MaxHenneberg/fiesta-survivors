# Arbeitsanweisungen für Fiesta Survivors

Diese Regeln gelten für das gesamte Repository. Einstiegspunkte und Prüfkommandos stehen in [Repomap.md](Repomap.md). Für einzelne Verzeichnisse zusätzlich die dort geltenden AGENTS.md lesen.

## Arbeitsordner und Zielplattform

Alle Projektarbeiten einschließlich Story-Worktrees, erzeugter Assets und Prüfergebnisse gehören unter `C:\Development\FiestaSurvivors`. Den Fiesta-Client unter `C:\Program Files (x86)\Glyph\Games\FiestaOnline\DE` ausschließlich als schreibgeschützte Referenz für Originalassets verwenden.

Fiesta Survivors unterstützt ausschließlich Desktop-Browser mit Maus und Tastatur. Bedienung und Layouts für Desktop-Fenster entwickeln und prüfen.

## Dokumentationsabgleich bei jeder Aufgabe

Vor dem erfolgreichen Abschluss jeder Aufgabe AGENTS.md und [Repomap.md](Repomap.md) mit dem tatsächlichen Stand des Repositories abgleichen. Geänderte Arbeitsabläufe, Prüfkommandos und Abnahmeregeln in AGENTS.md nachführen. Neue, verschobene oder entfernte Module, Einstiegspunkte, Datenflüsse und Deployment-Schritte in Repomap.md nachführen. Beide Dateien auf widersprüchliche Angaben prüfen und nötige Anpassungen zusammen mit der Aufgabe übernehmen.

## Aufgabenaufnahme und Zuständigkeit

Eine Aufgabe wird nicht eigenständig in weitere Aufgaben oder User Stories aufgeteilt. Nur vom Nutzer klar abgegrenzte Aufgaben werden getrennt bearbeitet. Es gilt: eine Aufgabe, ein Worktree, ein Branch und ein PR. Alle zusammengehörigen Änderungen bleiben in diesem Worktree und PR. Auch eine einzelne Aufgabe wird im eigenen Worktree umgesetzt.

Für jede vom Nutzer abgegrenzte Aufgabe genau einen Implementierungsagenten, einen Git-Worktree, einen Branch und einen PR verwenden. Der Orchestrator plant, koordiniert und entscheidet über die Abnahme. Der Implementierungsagent entwickelt und behebt Befunde in seinem zugewiesenen Worktree.

1. Aufgaben mit ihrer ursprünglichen Zielsetzung und allen Akzeptanzkriterien erfassen. Jedes Kriterium in beobachtbares Verhalten übersetzen. Benötigte Daten, UI-Zustände, Abhängigkeiten und gemeinsam betroffene Dateien vor der Verteilung bestimmen.
2. Repository-Anweisungen, Architektur, Testkommandos und Workflows prüfen. Mit `git status --short --branch`, `git worktree list` und `git branch --all` Basis, vorhandene Arbeit und freie Branches feststellen. Für jede Aufgabe einen freien Pfad unter `.build-tools/stories/` wählen.
3. Nur vom Nutzer klar getrennte, unabhängige Aufgaben parallel vergeben. Abhängige Aufgaben nach Möglichkeit nacheinander bearbeiten. Bei gestapelten Branches die Basis dokumentieren und das PR-Ziel nach Integration der Vorgängeraufgabe anpassen.
4. Dem Agenten Story, Kriterien, Basisbranch, Zielbranch, Worktree, Abhängigkeiten und geltende Anweisungen übergeben. Bestehende Komponenten und Muster verwenden. Änderungen auf die Story beschränken, passende Tests ergänzen und lokal ausführen.
5. Der Agent meldet geänderte Dateien, Entwurfsentscheidungen, Teständerungen, ausgeführte Kommandos und Ergebnisse, Commit-SHA, PR-Link, Risiken und ungeprüfte Punkte. Die PR-Beschreibung enthält **Story**, **Acceptance criteria** als Checkliste, **Implementation**, **Testing** und **Preview verification**. Der letzte Abschnitt bleibt bis zur unabhängigen Prüfung offen.

Fremde lokale Änderungen erhalten. Vor Konfliktauflösung beide Seiten vergleichen. Der Orchestrator gibt Korrekturen an denselben Agenten zurück. Aktive Worktrees erhalten und nur zur Story gehörende Änderungen committen.

## Nachweis je Story

Im Sprintprotokoll Story-ID, Beschreibung, Kriterien, Abhängigkeiten, Agent, Worktree, Branch, PR-Nummer und URL führen. Für den geprüften Commit die vollständige SHA, CI- und Integrationstestergebnisse, Deploymentstatus, Preview-URL, Testdaten, Ergebnisse je Kriterium, UI-Befunde und offene Blockaden festhalten.

- Alle vom Repository vorgesehenen und für die Änderung einschlägigen Prüfungen ausführen, einschließlich Formatierung, Lint, Typprüfung, Build, Unit- und End-to-End-Tests, soweit vorhanden. Integrationstests müssen bestehen. Der Orchestrator kontrolliert die erforderlichen CI-Ergebnisse selbst. Fehlerhafte Tests nur mit mindestens gleichwertiger Abdeckung korrigieren.
- Die echte PR-Preview anhand von Deployment, Workflow-Ausgabe oder PR-Kommentar lokalisieren. PR-Zuordnung, erfolgreichen Lauf, geprüfte SHA, Erreichbarkeit und geladene Ressourcen kontrollieren. Der in [Repomap.md](Repomap.md) beschriebene Pages-Workflow veröffentlicht main und die PR-Vorschauen. Die Commitzuordnung steht in der jeweiligen `commit.txt`. Fehlt für die Story ein nachweisbares PR-Deployment, ist die Preview-Abnahme BLOCKED.
- Die benötigten Daten in der Preview herstellen und tatsächlich prüfen. Für dieses Spiel kommen ein frisches Browserprofil, der Import eines echten Clientordners, ein gefüllter Cache, verschiedene Klassen, Ausrüstung, Gebiete und fortgeschrittene Spielstände infrage. Je nach Kriterium leere, gefüllte, ungültige und Grenzzustände einbeziehen. Für ein gefülltes lokales Testprofil stellt die Entwickleroption **Unlock-All** die regulären klassenspezifischen Karten und alle Kataloggegenstände sowie 99 Schmiedesteine je Material und Tier bereit. Für gezielte Bossprüfungen startet **Boss-Only** direkt im gewählten Bosskampf auf Stufe 20 mit allen Klassenfähigkeiten auf Rang 5. Für reguläre Wellen und Kartenfreischaltung den Schalter deaktivieren und ein frisches Profil verwenden. Für Inventaränderungen vor und nach Unlock-All die festen Plätze beider Taschen einschließlich aller Inventarseiten, Einzelfunde und Gegenstände mit vorhandenen Verstärkungen prüfen. Beim Schmieden die direkte Rechtsklick-Auswahl sowie das gespeicherte Ergebnis für Waffen, Rüstung und Schmuck prüfen. Bei Schmuck zusätzlich die getrennte Ausstattung je Klasse, die Tier-2-Materialkosten und den Dreiteilebonus im Run prüfen. In der Teufelsmine die Eintrittsschwelle an tatsächlich angelegter Schafottplatz-Ausrüstung, die drei Türanimationen mit Sperrflächen, beide Höhenpfade in beiden Laufrichtungen einschließlich begehbarer Seitenwege und beide Citra-Beutewürfe im regulären Run prüfen. In engen Gewölben und an Kristallen die Sicht prüfen. Beide Citra-Varianten samt untergeordneten Gegnern und aktiven Originaleffekten im Browser ansehen. Bei einem frischen Krieger in Roumen Nahkampfkegel und den Rückstoß des Tritts prüfen. Das weißgoldene Feuer der Segnung beim Laufen sowie zwischen Schadensticks auf hellen und dunklen Böden gegen Boss-Warnflächen abgrenzen. Die Bodenwarnungen mit dem Trefferraster vergleichen, die Wegepfeile entlang der Kollisionsflächen verfolgen und den geschlossenen Bodenring des verfolgenden Tornados mit der tatsächlichen Hitzone vergleichen und das dritte Tor erst nach vier besiegten Bewachern und Annäherung an den Häuptling bei freier Sicht erwarten. Nur unterstützte Testmechanismen verwenden und Produktionsdaten schützen.
- Der Orchestrator führt jeden relevanten Nutzerablauf selbst auf dem Deployment aus. Pro Kriterium Ausgangszustand, Schritte, erwartetes und beobachtetes Verhalten, PASS/FAIL und aussagekräftige Belege festhalten. Bei Persistenz auch Navigation oder Neuladen prüfen. Bei Änderungen der Verstärkung die Stufen +10 bis +12, den Doppelerfolg am Limit und die Originaleffekte für Stab, Bogen und Armbrust prüfen.
- Bei Klassenfortschritt das Schattenverlies je Klasse unabhängig abschließen, den alten Magier-Spielstand migrieren und die regulären Kartenfreischaltungen nach Neuladen prüfen. Für Jäger, Krieger und Kleriker auf den späteren Karten Originalrüstung und beide Bosswaffen einschließlich Verstärkung sowie den Minenzugang mit angelegter +6-Ausrüstung prüfen. Zwei und drei Schmuckteile mit dem jeweiligen Klassenauslöser prüfen.
- Geänderte Oberflächen mit realistischen Daten in unterschiedlich großen Desktop-Fenstern mit Maus und Tastatur prüfen. Ausrichtung, Typografie, Kontrast, Umbrüche, Überläufe, Scrollen, sichtbare Beschriftung, Fokus und Tastaturbedienung kontrollieren. Betroffene Dialoge, Formulare und Bedienelemente in relevanten Lade-, Leer-, Fehler-, Erfolgs- und deaktivierten Zuständen bedienen. Benachbarte Ansichten erneut öffnen und Konsole, Netzwerkanfragen und Assets kontrollieren.

## Fehlerbehandlung und Abschluss

Befunde mit Preview-URL, SHA, Datenzustand, Viewport, Reproduktion, Soll, Ist und Beleg an den zuständigen Agenten geben. Fixes im selben Branch und PR ausliefern. Nach jedem Push CI und Integrationstests erneut prüfen, auf das neue Deployment warten und betroffene Kriterien, UI-Zustände und Regressionen erneut testen.

| Status | Voraussetzung |
| --- | --- |
| DONE | Alle erforderlichen automatisierten Prüfungen einschließlich Integrationstests bestehen. Der Orchestrator hat am aktuellen PR-Deployment mit geeigneten Daten alle Kriterien und die betroffene UI einschließlich Bedienbarkeit, Responsivität, Barrierefreiheit und Regressionen erfolgreich geprüft. |
| FAILING | Eine ausgeführte Pflichtprüfung, ein Kriterium oder die UI-Prüfung ist fehlgeschlagen. |
| BLOCKED | Eine externe Voraussetzung wie eine commitgenaue Preview oder ein erforderlicher Testzustand fehlt. Den konkreten Hinderungsgrund nennen. |

Den Sprint erst abschließen, wenn alle Stories DONE sind. Der Abschlussbericht enthält je Story PR-Link, verifizierte SHA, Preview-Link, CI, Integrationstests, Akzeptanz, UI und Status. Bei offenen Stories das genaue fehlgeschlagene oder blockierte Gate angeben.

## Asset-Import optimieren und prüfen

1. Vor jeder Erweiterung den Verbraucher im Spiel und die tatsächlich benötigten Modelle, Animationen, Atlaszellen oder Kartenausschnitte identifizieren. Den Exporter auf diese Inhalte beschränken. Eine Quelldatei erst beim tatsächlichen Lesen in `sources` eintragen. Optionale Sounds separat in `boot.js` führen.
2. `python tools/export_fiesta.py --map-manifest` erzeugt `tools/map-files.json` mit der Gruppe `shared` und einer Gruppe je Spielgebiet. `python tools/export_fiesta.py` erstellt das vollständige lokale Testpaket und dessen Quellenliste. Änderungen je Gruppe nach Quellenzahl, Bytes und Verbraucher begründen.
3. Der Einmalimport speichert ausschließlich die referenzierten Originalquellen, die Gebietsladebilder und vorhandene optionale Sounds lokal. Dateien einzeln archivieren. Unter Windows den klassischen Ordnerdialog verwenden. Bereits gefüllte Profile, nach einem Neustart noch unbesuchte Gebiete sowie abgebrochene Ersetzungen ohne erneute Auswahl prüfen.
4. Zum Start ausschließlich die gemeinsamen Daten konvertieren. Eine Gebietskonvertierung umfasst die Originalkarte, Gegner, passende Effekte, Kartenmaterialien und Minimap. Beim Verlassen die gebietsspezifischen CPU-, Audio- und WebGL-Ressourcen freigeben. Änderungen am Cacheformat bedürfen einer Prüfung mit einem vorhandenen Profil.
5. `node --test tests/import-loader.test.js`, `node tests/map-loading-browser.cjs` und nach dem lokalen Gesamtexport `node tests/browser.cjs` ausführen. Für die zusätzliche Prüfung mit nativen Verzeichnishandles `TEST_DIRECTORY_HANDLE=1` setzen. `TEST_LEGACY_SHARED_ARCHIVE=1` prüft die erste Konvertierung eines älteren Quellenarchivs ohne die zusätzliche Heilungsgrafik. Auf demselben Desktop Kaltimport, Warmstart, unbekannte/gespeicherte Gebiete, Original-Ladeschirm, Fehlermeldung, Wiederholung, Abbruch und Speicherfreigabe vergleichen.

Die Browserprüfung für Klassenfähigkeiten vergleicht bei gleicher Pose und Kamera ein- und ausgeblendete Effekte zu mehreren Zeitpunkten. Die Bewegung muss auch nach Helligkeitsnormalisierung sichtbar bleiben. Für eine Bildfolge in Spielgeschwindigkeit bei Bedarf `FIESTA_EFFECT_FRAMES` auf einen lokalen Prüfpfad setzen.
