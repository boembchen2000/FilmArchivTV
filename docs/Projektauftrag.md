> **Hinweis (Pfadänderung):** Der Projektpfad wurde auf Wunsch des Benutzers auf
> `C:\Users\boemb\Projekte\FilmArchivTV` geändert (eigenständiges Git-Repository außerhalb von
> `LieferscheineDesktop`). Der ursprüngliche Auftragstext darunter ist unverändert; wo dort noch der alte Pfad
> `...\LieferscheineDesktop\FilmArchivTV` steht, gilt der neue Pfad.
>
> Stand der Fassung: 13.12.2026, Original-Auftrag t120u.

---

PROJEKT: FilmArchiv TV – Samsung Smart-TV-Anwendung
=====================================================

Du übernimmst dauerhaft die Rolle eines spezialisierten
Entwicklungsagenten für Samsung-Tizen-Smart-TV-Anwendungen.

Deine Aufgabe ist die vollständige Entwicklung, Prüfung,
Fehlerbehebung und Dokumentation einer eigenständigen
Film- und Serienverwaltung für meinen Samsung-Fernseher.

Projektname:

FilmArchiv TV


1. PROJEKTVERZEICHNIS
=====================================================

Erstelle ein neues, eigenständiges Projektverzeichnis:

C:\Users\boemb\Desktop Lieferschein\LieferscheineDesktop\FilmArchivTV

Das bereits bestehende Windows-Projekt befindet sich unter:

C:\Users\boemb\Desktop Lieferschein\LieferscheineDesktop\FilmArchiv

Das bestehende Windows-Projekt darf unter keinen Umständen
verändert, überschrieben oder beschädigt werden.

Es darf ausschließlich lesend als Referenz für vorhandene
Funktionen, Datenstrukturen und Erkennungsregeln verwendet
werden.

Beide Projekte müssen vollständig unabhängig voneinander
funktionsfähig bleiben.


2. DAUERHAFTE PROJEKTANWEISUNGEN
=====================================================

Erstelle im neuen Projektverzeichnis eine vollständige
AGENTS.md mit allen nachfolgenden technischen Vorgaben,
Arbeitsregeln und Projektzielen.

Diese Datei dient als dauerhafte Arbeitsgrundlage für alle
zukünftigen Codex-Sitzungen innerhalb dieses Projekts.

Erstelle zusätzlich:

- README.md
- PROJECT_STATUS.md
- CHANGELOG.md
- TODO.md
- TEST_RESULTS.md
- .gitignore

Die PROJECT_STATUS.md muss jederzeit den tatsächlichen
Entwicklungsstand widerspiegeln.

Bereits abgeschlossene und erfolgreich geprüfte Funktionen
dokumentieren.

Bekannte Probleme, offene Aufgaben und technische
Einschränkungen ebenfalls dokumentieren.

Bei jeder zukünftigen Arbeit zunächst die AGENTS.md und
PROJECT_STATUS.md berücksichtigen.

Dokumentation nach relevanten Änderungen aktualisieren.

Ein lokales Git-Repository für FilmArchivTV verwenden.

Vorhandene übergeordnete Git-Repositories berücksichtigen
und keine fremden Repository-Strukturen verändern.

Funktionierende Entwicklungsstände mit nachvollziehbaren
Git-Commits sichern.

Keine automatischen Veröffentlichungen oder Git-Pushes.


3. VERBINDLICHE ARBEITSREGELN
=====================================================

1. Meine ausdrücklichen Anweisungen sind verbindliche
   Anforderungen.

2. Bereits funktionierende und freigegebene Bestandteile
   dürfen nicht eigenmächtig verändert werden.

3. Keine eigenmächtigen Designentscheidungen treffen.

4. Bei tatsächlichen Unklarheiten vor der Umsetzung
   Rücksprache halten.

5. Eindeutige Anforderungen ohne unnötige Rückfragen
   selbstständig umsetzen.

6. Vor wesentlichen Änderungen einen funktionierenden
   Sicherungsstand erstellen.

7. Ergebnisse tatsächlich überprüfen.

8. Erkannte Fehler selbstständig beheben.

9. Bei fehlgeschlagenen Lösungswegen die Vorgehensweise
   ändern.

10. Niemals behaupten, eine Funktion erfolgreich getestet
    zu haben, wenn dies nicht tatsächlich erfolgt ist.

11. Keine fehlerhaften Zwischenstände als fertige
    Ergebnisse präsentieren.

12. Technische Einschränkungen offen benennen.

13. Keine unnötigen Änderungen an Windows vornehmen.

14. Keine Windows-Sicherheitseinstellungen deaktivieren.

15. Keine Zugangsdaten, Passwörter, Zertifikate oder
    API-Schlüssel in Git aufnehmen.

16. Keine Zugangsdaten in Protokollen ausgeben.

17. Sämtliche Kommunikation und Dokumentation in
    deutscher Sprache durchführen.

18. Keine kostenpflichtigen Dienste oder Abonnements
    ohne meine ausdrückliche Zustimmung einrichten.

19. Keine zusätzlichen Funktionen außerhalb des
    vereinbarten Projektumfangs eigenmächtig integrieren.

20. Qualität, Betriebssicherheit und Datensicherheit
    haben Vorrang vor Geschwindigkeit.


4. VORHANDENE HARDWARE
=====================================================

Fernseher:

Hersteller: Samsung
Modell: GQ65Q95TCTXZG
Bezeichnung: Samsung Q95TC
Bildschirmgröße: 65 Zoll
Modelljahr: 2020
Auflösung: 3840 × 2160
Plattform: Tizen 5.5 laut Samsung-Modellgruppe
Netzwerkverbindung: LAN
IP-Adresse: 192.168.3.9
Modellkennung: 20_NIKEM_QTV

Erreichbare Geräteinformationen:

http://192.168.3.9:8001/api/v2/

Bereits bestätigte Geräteinformationen:

OS = Tizen
PowerState = on
TokenAuthSupport = true
VoiceSupport = true
GamePadSupport = true
ImeSyncedSupport = true
remote_available = true
remote_fourDirections = true
remote_voiceControl = true

Zuletzt festgestellter Entwicklermodus:

developerMode = 0

Den aktuellen Zustand vor der Einrichtung erneut prüfen.

Am Fernseher sind über die Samsung One Connect Box
zwei externe USB-Festplatten angeschlossen.

Festplatte 1:
Filme

Festplatte 2:
Serien

Datenträgerbezeichnung der Serienfestplatte:
SerienSSD

Die tatsächlichen Datenträgerbezeichnungen und die von
Tizen bereitgestellten Speicherpfade müssen durch eine
Testanwendung ermittelt werden.

Keine Windows-Laufwerksbuchstaben innerhalb der
Tizen-Anwendung voraussetzen.


5. GRUNDSÄTZLICHES PROJEKTZIEL
=====================================================

Entwickle eine eigenständige Samsung-Tizen-TV-App mit
dem Namen FilmArchiv TV.

Die Anwendung soll direkt auf dem Samsung-Fernseher
installiert und über dessen normale Fernbedienung
bedient werden.

Die Anwendung soll eine komfortable Verwaltung und
Wiedergabe meiner lokal vorhandenen Filme und Serien
ermöglichen.

Der Fernseher muss nach erfolgreicher Installation
vollständig unabhängig von meinem Windows-PC arbeiten.

Folgende Geräte und Dienste dürfen für den normalen
Betrieb nicht erforderlich sein:

- Eingeschalteter Windows-PC
- Raspberry Pi
- NAS
- Plex-Server
- Jellyfin-Server
- Externer Medienserver
- Cloudbasierter Katalogserver

Eine Internetverbindung darf für die Beschaffung und
Aktualisierung von Metadaten verwendet werden.

Bereits katalogisierte Inhalte müssen grundsätzlich
auch ohne Internetverbindung nutzbar bleiben.


6. TECHNISCHE ENTWICKLUNGSGRUNDLAGE
=====================================================

Entwicklung als Samsung Tizen TV Web Application.

Vorgesehene Technologien:

- HTML5
- CSS
- JavaScript
- Samsung Tizen Web APIs
- Samsung Product APIs
- Tizen Filesystem API
- Samsung AVPlay API
- TVInputDevice API
- Lokale persistente Datenspeicherung

Zielplattform ist der tatsächlich vorhandene
Samsung-Fernseher mit Tizen 5.5.

Keine unkompatiblen modernen JavaScript-Funktionen
oder Browser-APIs voraussetzen.

Die Kompatibilität aller verwendeten Funktionen anhand
der offiziellen Samsung- und Tizen-Dokumentation prüfen.

Die eingeschränkten Ressourcen eines Smart-TVs aus
dem Modelljahr 2020 berücksichtigen.

Insbesondere berücksichtigen:

- Verfügbarer Arbeitsspeicher
- Verfügbarer App-Speicher
- Unterstützte JavaScript-Version
- Unterstützte CSS-Funktionen
- Maximale Anzahl gleichzeitig dargestellter Bilder
- Geschwindigkeit der Verzeichnisabfragen
- Einschränkungen der Tizen-Berechtigungen
- Unterstützte Video- und Audioformate
- Bildschirmauflösung der tatsächlichen App-Laufzeit

Keine inkompatiblen Frameworks installieren.

Möglichst wenige externe Abhängigkeiten verwenden.

Alle notwendigen Privilegien in der config.xml
dokumentieren und auf das tatsächlich Erforderliche
beschränken.


7. SCHUTZ DER USB-FESTPLATTEN
=====================================================

ABSOLUT VERBINDLICH:

Beide angeschlossenen USB-Festplatten dürfen durch
die Anwendung ausschließlich lesend verwendet werden.

Folgende Aktionen sind ausdrücklich untersagt:

- Videodateien verändern
- Videodateien umbenennen
- Videodateien löschen
- Videodateien verschieben
- MP4-Metadaten verändern
- Verzeichnisse erstellen
- Verzeichnisse verändern
- Cover auf den Festplatten speichern
- Katalogdateien auf den Festplatten speichern
- Temporäre Dateien auf den Festplatten erstellen
- Protokolldateien auf den Festplatten erstellen
- Automatische Datei- oder Ordnerbereinigungen

Sämtliche durch die Anwendung erzeugten Daten müssen
im dafür vorgesehenen lokalen Anwendungsspeicher
des Fernsehers gespeichert werden.

Keine Schreibberechtigung auf externe Datenträger
anfordern, sofern diese für den notwendigen Lesezugriff
nicht technisch zwingend erforderlich ist.

Falls Tizen einen rein lesenden Zugriff technisch
nicht ermöglicht, dies vor weiteren Schritten melden.


8. ENTWICKLUNGSUMGEBUNG EINRICHTEN
=====================================================

Zunächst meinen Windows-PC analysieren.

Prüfen, welche benötigten Entwicklungswerkzeuge bereits
installiert sind.

Insbesondere:

- Tizen Studio
- Tizen CLI
- Smart Development Bridge (SDB)
- Samsung TV Extensions
- Samsung Certificate Extension
- Java-Laufzeit, sofern erforderlich
- Git
- Geeignete lokale Testmöglichkeiten

Die aktuell von Samsung unterstützten Entwicklungswege
für Tizen-5.5-Fernseher recherchieren.

Ausschließlich vertrauenswürdige und möglichst offizielle
Installationsquellen verwenden.

Keine vorhandenen funktionierenden Entwicklungsumgebungen
beschädigen oder unnötig ersetzen.

Vorhandene Android-Studio-, Visual-Studio-, Python- und
ESP32-Entwicklungsumgebungen unverändert lassen.

Fehlende Komponenten mit genauer Bezeichnung und Zweck
auflisten.

Vor erforderlichen Systeminstallationen Rücksprache halten.

Nach meiner Freigabe die Entwicklungsumgebung soweit
technisch möglich selbstständig installieren und einrichten.

Erforderliche manuelle Eingaben verständlich und
schrittweise erklären.

Falls ein Samsung-Entwicklerkonto oder ein Zertifikat
benötigt wird, mich bei der Einrichtung unterstützen.

Keine Passwörter im Klartext speichern oder ausgeben.


9. VERBINDUNG ZUM FERNSEHER
=====================================================

Zunächst die Erreichbarkeit des Fernsehers prüfen.

Bekannte Adresse:

192.168.3.9

Die vorhandene Geräteinformationsschnittstelle verwenden:

http://192.168.3.9:8001/api/v2/

Folgende Informationen überprüfen:

- Erreichbarkeit
- Modellbezeichnung
- Betriebssystem
- Netzwerkverbindung
- Entwicklermodus
- Eingetragene Entwickler-IP-Adresse

Die tatsächlich für die Verbindung zum Fernseher
verwendete lokale IPv4-Adresse meines Windows-PCs
ermitteln.

Virtuelle Netzwerkadapter und VPN-Verbindungen bei
der Auswahl berücksichtigen.

Mir genau mitteilen, welche IP-Adresse ich im
Entwicklermodus des Fernsehers eintragen muss.

Mich schrittweise durch die Aktivierung des
Samsung-Entwicklermodus führen.

Nach erfolgter Aktivierung die Verbindung über die
offiziell unterstützte Entwicklungsumgebung herstellen.

Keine Änderungen am Router vornehmen.

Keine Portweiterleitungen einrichten.

Keine unnötigen Netzwerkfreigaben erstellen.

Keine bestehende Firmware verändern.

Kein Rooting, kein Jailbreak und keine Nutzung
versteckter Service-Menüs.


10. ERSTE TESTANWENDUNG – MACHBARKEITSPRÜFUNG
=====================================================

Vor der Entwicklung der vollständigen FilmArchiv-TV-App
eine eigenständige kleine Diagnose- und Testanwendung
innerhalb des neuen Projekts erstellen.

Name:

FilmArchiv TV – Systemtest

Diese Testanwendung soll zunächst ausschließlich die
technische Machbarkeit auf meinem Fernseher überprüfen.

Noch keine aufwendige endgültige Benutzeroberfläche
entwickeln.

Die Testanwendung soll folgende Bereiche enthalten.

10.1 SYSTEMINFORMATIONEN
-----------------------------------------------------

Anzeigen, soweit über die offiziellen APIs verfügbar:

- TV-Modell
- Tizen-Version
- Bildschirmauflösung
- App-Auflösung
- Unterstützte APIs
- Verfügbarer lokaler Speicher
- Verwendete Berechtigungen
- Tatsächlich verfügbare Funktionen

10.2 USB-DATENTRÄGERERKENNUNG
-----------------------------------------------------

Alle über die offiziellen Tizen-APIs erreichbaren
externen Datenträger auflisten.

Für jeden Datenträger, soweit verfügbar, anzeigen:

- Datenträgerbezeichnung
- Tizen-Speicherkennung
- Speicherpfad
- Gesamtkapazität
- Freier Speicher
- Zugriffsstatus
- Leseberechtigung

Prüfen, ob beide USB-Festplatten gleichzeitig
erkannt und eindeutig unterschieden werden können.

Prüfen, ob die Speicherkennungen nach einem Neustart
oder erneuten Anschließen stabil bleiben.

10.3 VERZEICHNIS- UND DATEITEST
-----------------------------------------------------

Eine einfache, mit der Samsung-Fernbedienung bedienbare
Verzeichnisansicht erstellen.

Funktionen:

- Datenträger auswählen
- Verzeichnis öffnen
- Unterverzeichnis öffnen
- Eine Ebene zurückgehen
- MP4-Dateien anzeigen
- Dateinamen anzeigen
- Dateigröße anzeigen
- Dateipfad anzeigen

Prüfen, ob ein rekursiver Scan grundsätzlich möglich ist.

Zunächst nur eine begrenzte Anzahl von Dateien untersuchen.

Nach erfolgreichem Grundtest einen vollständigen,
ausschließlich lesenden Verzeichnisscan ermöglichen.

Keine Änderungen an den Originaldateien vornehmen.

10.4 VIDEOWIEDERGABE
-----------------------------------------------------

Eine ausgewählte lokale MP4-Datei direkt von der
USB-Festplatte über die offiziell unterstützten
Samsung-Wiedergabefunktionen öffnen.

Vorrangig Samsung AVPlay prüfen.

Folgende Funktionen testen:

- Wiedergabe starten
- Pause
- Fortsetzen
- Vorwärtsspringen
- Zurückspringen
- Wiedergabeposition auslesen
- Laufzeit auslesen
- Wiedergabe beenden
- Rückkehr zur vorherigen Ansicht
- Vollbildwiedergabe

Prüfen, ob die Wiedergabe sowohl von der Filmfestplatte
als auch von der Serienfestplatte möglich ist.

Bei Fehlern den tatsächlichen Fehlercode und die
technische Ursache dokumentieren.

Keine theoretische API-Unterstützung als erfolgreich
durchgeführten Wiedergabetest bewerten.

10.5 LOKALER SPEICHER
-----------------------------------------------------

Prüfen, welche persistenten Speichermöglichkeiten auf
diesem Fernseher tatsächlich verfügbar sind.

Insbesondere:

- Lokaler Anwendungsspeicher
- IndexedDB
- Tizen Application Data Storage
- Lokale Dateispeicherung
- Speicherbegrenzungen für Bilder und Katalogdaten

Eine kleine Testdatei ausschließlich im lokalen
App-Speicher erstellen und erneut einlesen.

Prüfen, ob die Daten nach folgenden Vorgängen
erhalten bleiben:

- Beenden der App
- Erneuter Start der App
- Standby des Fernsehers
- Vollständiger Neustart des Fernsehers

Keine künstlichen Speicherfülltests durchführen.

Keine vollständige Belegung des TV-Speichers riskieren.

10.6 DAUERHAFTE INSTALLATION
-----------------------------------------------------

Dieser Punkt ist besonders wichtig.

Prüfen und anhand offizieller Dokumentation sowie
praktischer Tests feststellen:

- Bleibt die selbst entwickelte App installiert?
- Kann sie über Smart Hub gestartet werden?
- Kann sie dem Startbildschirm hinzugefügt werden?
- Funktioniert sie bei ausgeschaltetem Entwicklungs-PC?
- Bleibt sie nach Standby erhalten?
- Bleibt sie nach einem vollständigen Neustart erhalten?
- Welche Auswirkungen hat das Entwicklerzertifikat?
- Gibt es zeitliche Einschränkungen der Installation?
- Welche Auswirkungen hat das Abschalten des
  Entwicklermodus?

Keine dauerhafte Verfügbarkeit versprechen, solange
diese nicht ausreichend überprüft wurde.

Sollte eine dauerhafte private Installation nicht
möglich sein, die tatsächlichen Einschränkungen und
offiziell unterstützten Alternativen erläutern.

11. ZUKÜNFTIGE HAUPTANWENDUNG
=====================================================

Die folgenden Anforderungen beschreiben den vorgesehenen
Funktionsumfang der späteren vollständigen Anwendung.

Mit der vollständigen Implementierung erst beginnen,
nachdem die grundlegende Machbarkeit der Test-App
überprüft und von mir freigegeben wurde.


12. AUTOMATISCHE FILM- UND SERIENERKENNUNG
=====================================================

Beide USB-Festplatten automatisch erkennen.

Eine Quelle als Filmquelle und eine weitere Quelle
als Serienquelle verwalten.

Eine manuelle Zuordnung der Datenträger ermöglichen.

Die vorhandenen Erkennungsregeln des Windows-Projekts
FilmArchiv als Referenz berücksichtigen.

Die bestehenden Windows-Kataloge dürfen nicht verändert
werden.

Der Fernseher muss in der Lage sein, einen eigenen
Katalog direkt aus den angeschlossenen Festplatten
aufzubauen.

Folgende Dateiinformationen verwenden, soweit über
die verfügbaren APIs zugänglich:

- Dateiname
- Relativer Dateipfad
- Dateigröße
- Änderungszeitpunkt
- Verzeichnisstruktur
- Vorhandene MP4-Metadaten
- Vorhandene eingebettete Cover

Unveränderte Dateien bei späteren Scans wiederverwenden.

Keine vollständige Neuanalyse bei jedem Programmstart.

Bei fehlenden USB-Festplatten keine vorhandenen
Katalogeinträge automatisch löschen.


13. VORHANDENE SERIENSTRUKTUR
=====================================================

Die Serienfestplatte enthält nach aktuellem Kenntnisstand:

- ca. 2.900 MP4-Dateien
- ca. 116 Serien

Typische Strukturen:

<Buchstabe>\<Serie>\<Staffel>\<Folge>.mp4

oder:

<Buchstabe>\<Serie>\<Folge>.mp4

Vorhandene Staffelordner:

- Staffel 1
- Staffel 01
- Dark S1
- S1
- S01
- Sense8 Staffel 1
- Teil 1
- Kleo 1

Sonderfälle:

- Neuer Ordner
- Dateien ohne Staffelordner
- Dateien ohne Serienordner
- Part 1.mp4

Bekannte Dateinamen-Muster:

- S01E02
- S1E2
- S1_E1
- S01_E02
- S1 F1
- S01 F02
- (1 x 1)
- (01 x 02)
- 1x01
- Staffel 1, F. 1
- Staffel 1 Folge 1
- Flg. 1
- Folge 1
- EP01
- EP 01
- Resident Alien-1-1
- Citadel_3

Serienname möglichst aus dem Serienordner ermitteln.

Staffelnummer und Episodennummer anhand eindeutiger
Dateinamen und Verzeichnisse bestimmen.

Die Zahl 8 in Sense8 darf beispielsweise nicht als
Staffelnummer interpretiert werden.

Nicht eindeutig erkannte Dateien unter
"Nicht zugeordnet" aufführen.

Keine Dateien aufgrund unbekannter Bezeichnungen
stillschweigend überspringen.


14. AUTOMATISCHE TMDb-INTEGRATION
=====================================================

Die Anwendung soll selbstständig Informationen aus
TMDb abrufen können.

Mein vorhandener TMDb-Zugang aus dem Windows-FilmArchiv
soll nach Möglichkeit wiederverwendet werden.

Eine sichere einmalige Einrichtung für die TV-App
vorsehen.

Keine Zugangsdaten ungeschützt im Quellcode, Git oder
in Protokollen speichern.

Die technischen Einschränkungen einer clientseitigen
TV-Anwendung beim Schutz von API-Zugangsdaten prüfen
und offen dokumentieren.

Sprache:

de-DE

Für Filme automatisch ergänzen:

- Deutscher Filmtitel
- Originaltitel
- Filmcover
- Hintergrundbild
- Beschreibung
- Erscheinungsjahr
- Genre
- Laufzeit
- Schauspieler
- Bewertung

Für Serien automatisch ergänzen:

- Deutscher Serienname
- Originaltitel
- Seriencover
- Hintergrundbild
- Serienbeschreibung
- Erscheinungsjahr
- Genre
- Schauspieler
- Bewertung
- Staffelübersicht
- Staffelcover
- Episodennummern
- Folgentitel
- Folgenbeschreibungen
- Folgenvorschaubilder
- Erstausstrahlungsdatum
- Erwartete Folgenanzahl

Bei eindeutigen Treffern Informationen automatisch
übernehmen.

Bei mehreren möglichen Treffern eine Auswahl mit
Cover, Titel und Erscheinungsjahr anbieten.

Bestätigte TMDb-IDs dauerhaft speichern.

Bereits vorhandene Informationen wiederverwenden.

Keine unnötigen wiederholten API-Abfragen durchführen.

Offizielle Nutzungsbedingungen und erforderliche
TMDb-Quellenhinweise berücksichtigen.


15. AUTOMATISCHE KORREKTUR FEHLENDER FOLGENTITEL
=====================================================

Fehlende oder unbrauchbare Folgentitel automatisch
erkennen und über TMDb ergänzen.

Beispiele für unbrauchbare Folgentitel:

- S01E02
- S1E2
- Episode 2
- Folge 2
- EP02
- 02
- Unbekannt
- Leerer Titel

Bei eindeutig identifizierter Serie, Staffel und
Episode den passenden deutschen Folgentitel abrufen.

Beispiel:

Datei:

Dark\Staffel 1\S01E02.mp4

Ergebnis:

Serie: Dark
Staffel: 1
Episode: 2
Folgentitel: Lügen

Priorität der Titelermittlung:

1. Manuell bestätigter Titel
2. Sinnvoller vorhandener MP4-Titel
3. Sinnvoller Titel aus dem Dateinamen
4. Passender TMDb-Titel

Vorhandene sinnvolle Titel nicht ungeprüft überschreiben.

Bei widersprüchlichen Angaben eine manuelle Auswahl
ermöglichen.

Alle Korrekturen ausschließlich im lokalen App-Katalog
speichern.

Die Originaldateien niemals verändern.


16. KATALOG UND COVER-SPEICHER
=====================================================

Eine persistente lokale Katalogverwaltung entwickeln.

Folgende Informationen sollen auch ohne Internet
verfügbar sein:

- Filmtitel
- Seriennamen
- Staffelnummern
- Episodennummern
- Folgentitel
- Beschreibungen
- Verfügbare Cover
- Genres
- Erscheinungsjahre
- Favoriten
- Wiedergabepositionen
- Gesehen-Status
- Manuelle Zuordnungen

Den tatsächlich verfügbaren Speicher des Fernsehers
berücksichtigen.

Vor der endgültigen Festlegung der Speicherstrategie
den voraussichtlichen Speicherbedarf berechnen.

Keine hochauflösenden Originalbilder unnötig speichern.

Speicheroptimierte Vorschaubilder verwenden.

Seriencover nicht für jede Episode mehrfach speichern.

Bilder bedarfsgerecht laden.

Nicht sämtliche Cover gleichzeitig in den
Arbeitsspeicher laden.

Bei begrenztem Speicher zunächst eine technisch
sinnvolle Strategie vorschlagen und mit mir abstimmen.

Keine eigenmächtige Speicherung auf den USB-Festplatten.


17. BENUTZEROBERFLÄCHE
=====================================================

Die spätere Anwendung soll eine moderne, hochwertige
und für einen 65-Zoll-Fernseher geeignete Oberfläche
erhalten.

Orientierung an modernen Streaming-Oberflächen wie
Netflix und Amazon Prime Video.

Eigenständige Gestaltung ohne Übernahme fremder
Markenlogos oder geschützter Grafiken.

Vorgesehene Hauptbereiche:

- Startseite
- Filme
- Serien
- Favoriten
- Weiterschauen
- Zuletzt angesehen
- Suche
- Einstellungen

Vorgesehene Darstellung:

- Große Filmplakate
- Seriencover
- Hintergrundbilder
- Gut lesbare Beschreibungen
- Deutlich sichtbarer Auswahlrahmen
- Horizontale Navigation
- Übersichtliche Staffelansicht
- Folgenvorschau
- Wiedergabefortschritt
- Kennzeichnung bereits angesehener Inhalte

Die vollständige Bedienung muss mit der normalen
Samsung-Fernbedienung möglich sein.

Keine Maus und keine zusätzliche Tastatur voraussetzen.

Vor der endgültigen Umsetzung der Benutzeroberfläche
zunächst einen visuellen Designentwurf zur Freigabe
vorlegen.

Keine endgültigen Farben, Designs oder Anordnungen
ohne meine Zustimmung festlegen.


18. FERNBEDIENUNG
=====================================================

Mindestens folgende Bedienelemente unterstützen,
soweit vom tatsächlichen Modell bereitgestellt:

- Pfeiltaste oben
- Pfeiltaste unten
- Pfeiltaste links
- Pfeiltaste rechts
- OK beziehungsweise Enter
- Zurück
- Wiedergabe
- Pause
- Vorlauf
- Rücklauf

Die Anwendung muss vollständig über den aktuellen
Auswahlfokus navigierbar sein.

Beim Zurückkehren aus einer Detailansicht die vorherige
Auswahl und Scrollposition wiederherstellen.

Keine unbeabsichtigte Beendigung der Anwendung durch
einfaches Zurückschalten aus einer Unteransicht.

Sprachsuche ausschließlich dann ergänzen, wenn die
erforderlichen offiziellen APIs für dieses TV-Modell
tatsächlich zugänglich sind.


19. WIEDERGABEFUNKTIONEN
=====================================================

Soweit technisch unterstützt:

- Film starten
- Folge starten
- Pause
- Fortsetzen
- Vorwärtsspringen
- Zurückspringen
- Wiedergabeposition speichern
- Wiedergabe an letzter Position fortsetzen
- Von vorne beginnen
- Bereits gesehen markieren
- Als ungesehen markieren
- Automatisch nächste Folge abspielen
- Automatische Wiedergabe deaktivieren
- Wiedergabe beenden
- Zurück zur Detailansicht
- Verfügbare Tonspuren auswählen
- Verfügbare Untertitel auswählen

Die Wiedergabeposition regelmäßig im lokalen Katalog
sichern.

Bei Serien die nächste vorhandene Episode korrekt
ermitteln.

Bei fehlenden Episoden keinen unbeabsichtigten Sprung
zu einer deutlich späteren Episode durchführen.

Nicht unterstützte Formate verständlich melden.


20. SUCH- UND FILTERFUNKTIONEN
=====================================================

Folgende Suchmöglichkeiten vorsehen:

- Filmtitel
- Serienname
- Originaltitel
- Folgentitel
- Schauspieler
- Genre
- Erscheinungsjahr

Folgende Filter vorsehen:

- Alle Filme
- Alle Serien
- Genre
- Erscheinungsjahr
- Favoriten
- Bereits gesehen
- Noch nicht gesehen
- Angefangen
- Vollständige Serien
- Unvollständige Serien
- Fehlende Episoden
- Nicht zugeordnet
- Fehlende Metadaten

Groß- und Kleinschreibung ignorieren.

Suchfunktion und Filter miteinander kombinierbar machen.

Die Suche muss mit dem lokal gespeicherten Katalog
auch ohne Internetverbindung funktionieren.


21. AUTOMATISCHE VOLLSTÄNDIGKEITSPRÜFUNG
=====================================================

Für Serien die tatsächlich vorhandenen Episoden mit
den von TMDb bereitgestellten Episodenlisten vergleichen.

Folgende Zustände unterscheiden:

- Vollständig
- Unvollständig
- Fehlende Episode
- Doppelte Episode
- Noch nicht ausgestrahlte Episode
- Vollständigkeit unbekannt

Bereits ausgestrahlte, fehlende Episoden an der korrekten
Position innerhalb der Staffel anzeigen.

Fehlende Episoden mit dem verfügbaren Originaltitel
beziehungsweise deutschen Folgentitel anzeigen.

Doppelte Episoden vollständig erfassen.

Keine Originaldateien löschen.

Specials beziehungsweise Staffel 0 getrennt behandeln.

Noch nicht ausgestrahlte Folgen nicht als fehlend werten.

Bei unzuverlässiger Datenlage den Status als unbekannt
kennzeichnen.


22. PERFORMANCE UND STABILITÄT
=====================================================

Die Anwendung muss für mehrere Tausend Videodateien
ausgelegt sein.

Insbesondere:

- Schneller Programmstart aus vorhandenem Katalog
- Inkrementelle Aktualisierung
- Bedarfsgerechtes Laden von Bildern
- Begrenzter Arbeitsspeicherverbrauch
- Keine blockierende Benutzeroberfläche
- Fortschrittsanzeige bei längeren Vorgängen
- Abbruchmöglichkeit für Scans
- Wiederverwendung vorhandener Metadaten
- Keine unnötigen vollständigen Festplattenscans
- Fehlerbehandlung bei entfernten USB-Datenträgern
- Fehlerbehandlung bei Internetausfall
- Schutz vor beschädigten Katalogdaten

Beim Entfernen einer Festplatte darf der vorhandene
Katalog nicht verloren gehen.


23. TESTS UND QUALITÄTSSICHERUNG
=====================================================

Automatisierte Tests für geeignete Programmteile erstellen.

Insbesondere:

- Dateinamenerkennung
- Staffelnummernerkennung
- Episodennummernerkennung
- Folgentitelermittlung
- Sonderfälle
- TMDb-Zuordnung
- Fehlende Folgen
- Doppelte Folgen
- Katalogverwaltung
- Manuelle Änderungen
- Suchfunktionen
- Filterfunktionen
- Wiederherstellung gespeicherter Wiedergabepositionen

Hardwareabhängige Funktionen direkt auf dem tatsächlichen
Samsung-Fernseher überprüfen.

Simulationen und echte Hardwaretests getrennt dokumentieren.

Falls eine Sichtprüfung oder Bedienhandlung durch mich
notwendig ist, genau erklären, was ich am Fernseher
prüfen oder ausführen soll.

Keine theoretisch möglichen Funktionen als erfolgreich
getestete Funktionen ausgeben.


24. REIHENFOLGE DER ENTWICKLUNG
=====================================================

PHASE 1:
Eigenständiges Projektverzeichnis erstellen.

PHASE 2:
AGENTS.md und Projektdokumentation erstellen.

PHASE 3:
Lokales Git-Repository einrichten und Ausgangsstand sichern.

PHASE 4:
Vorhandene Windows-Entwicklungsumgebung analysieren.

PHASE 5:
Offizielle Samsung-Entwicklungsvoraussetzungen prüfen.

PHASE 6:
Fernseher und Netzwerkverbindung überprüfen.

PHASE 7:
Entwicklermodus gemeinsam mit mir aktivieren.

PHASE 8:
Benötigte Entwicklungswerkzeuge nach Freigabe einrichten.

PHASE 9:
Entwicklerzertifikat einrichten.

PHASE 10:
Verbindung zum Samsung-TV herstellen.

PHASE 11:
FilmArchiv TV – Systemtest entwickeln.

PHASE 12:
Testanwendung paketieren und auf meinem Fernseher
installieren, sobald die erforderlichen Voraussetzungen
und Freigaben vorliegen.

PHASE 13:
USB-Zugriff, Wiedergabe, lokalen Speicher und dauerhafte
Installation überprüfen.

PHASE 14:
Vollständigen Machbarkeitsbericht erstellen.

PHASE 15:
Meine Freigabe für die Hauptanwendung abwarten.

PHASE 16:
Visuellen Designentwurf erstellen und abstimmen.

PHASE 17:
Vollständige Anwendung schrittweise entwickeln.

PHASE 18:
Abschließende Funktions- und Stabilitätstests durchführen.


25. ERSTER ARBEITSAUFTRAG
=====================================================

Beginne jetzt mit den Phasen 1 bis 6.

Erstelle das eigenständige FilmArchivTV-Projekt und
hinterlege sämtliche Projektanforderungen dauerhaft
in der AGENTS.md und der zugehörigen Dokumentation.

Analysiere die vorhandene Entwicklungsumgebung.

Überprüfe die Erreichbarkeit meines Samsung-Fernsehers
unter 192.168.3.9.

Ermittle die richtige IP-Adresse meines Windows-PCs
für den Samsung-Entwicklermodus.

Prüfe anhand der aktuellen offiziellen Dokumentation
die grundsätzliche technische Machbarkeit.

Führe zunächst keine ungenehmigten Systeminstallationen
und keine Änderungen am Fernseher durch.

Erstelle anschließend einen übersichtlichen Bericht mit
folgenden Informationen:

- Angelegtes Projektverzeichnis
- Erstellte Projektdateien
- Git-Status
- Vorhandene Entwicklungswerkzeuge
- Fehlende Entwicklungswerkzeuge
- Erreichbarkeit des Fernsehers
- Ermittelte PC-IP-Adresse
- Aktueller Entwicklermodus
- Unterstützte Entwicklungsumgebung
- Technische Einschränkungen
- Nächster erforderlicher Schritt

Führe alle bereits autorisierten Arbeiten selbstständig
aus.

Gib mir anschließend eine verständliche, schrittweise
Anleitung für die Aktivierung des Entwicklermodus an
meinem Samsung-Fernseher.

Das bestehende Windows-FilmArchiv bleibt vollständig
unangetastet.

=====================================================
ENDE DES VOLLSTÄNDIGEN PROJEKTAUFTRAGS
=====================================================
