# Recherche: Samsung-/Tizen-Entwicklung für den GQ65Q95TCTXZG (Stand 13.12.2026)

Abgerufen am 13.12.2026. **Dokumentiert** = steht so auf der genannten Samsung-Seite. **Annahme/ungeprüft** = abgeleitet, aus Drittquellen oder noch am TV zu prüfen.
Nichts davon wurde praktisch am Fernseher getestet.

## 1. Entwicklungsweg für 2020er-TVs (Tizen 5.5)

**Dokumentiert**
- Samsung TV SDK = Tizen Studio (IDE) + **Samsung TV Extensions** + **Samsung Certificate Extension** (Package Manager, Reiter „Extension SDK“). Bestandteile: TV Simulator, TV Emulator, Web Inspector.
  Quelle: https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/installing-tv-sdk.html
- „Certificate creation will not be possible in Samsung Certificate Extension versions prior to **2.0.73** after September 2025.“ (gleiche Seite) → aktuelle Certificate Extension nötig.
- Alternative: **VS Code-Erweiterung „Tizen TV“** (`tizensdk.tizentv`): Projekt aus Vorlage, signiertes Paket bauen, auf TV/Emulator/Simulator starten, Debuggen mit Chrome Web Inspector, Certificate Manager, „Wits“ (Live-Reload, ab 2017er-Modellen). Einstellungen u. a. `tizentv.targetDeviceAddress` (TV-IP), `tizentv.hostPCAddress` (PC-IP). Die Atom-Erweiterung ist eingestellt.
  Quelle: https://developer.samsung.com/smarttv/develop/tools/additional-tools/vscode-extension.html
- Installation auf dem TV: Developer Mode am TV, PC und TV im selben Netz, Zertifikatsprofil; Start aus Tizen Studio (Device Manager) oder per VS-Code-Befehl. Installation per USB-Stick wird „aus Sicherheitsgründen nicht mehr unterstützt“. Eine neuere Version überschreibt/deinstalliert die alte automatisch. Fehlercodes u. a. 1010 (Installation fehlgeschlagen, oft Zertifikat), 1013.
  Quelle: https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html
- Seit TV Extension 7.0.1 nur noch mit Samsung-Zertifikat signierte Apps auf dem **Emulator** installierbar.
  Quelle: https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-emulator/application-install-policy.html

**Annahme / ungeprüft**
- Dass ein Paket „TV Extensions“ der Plattformversion 5.5 für 2020er-Modelle existiert und im Package Manager auswählbar ist, wurde nicht geprüft.
- Ob die VS-Code-Erweiterung ohne installiertes Tizen Studio vollständig (inkl. sdb und Certificate Manager) funktioniert, ist **nicht belegt**. Wahrscheinlich bringt oder erwartet sie dieselben Werkzeuge – im Phase-8-Schritt vor der Installation klären.
- Ein Drittartikel (WebDevStream, 01.08.2026, kein Samsung-Dokument) behauptet, Tizen Studio sei ab Plattform 10/SDK 6.5 „deprecated“ und VS Code der bevorzugte Weg; TV Extensions würden weiter für Tizen Studio ausgeliefert. Samsungs TV-Seiten beschreiben weiterhin Tizen Studio. Nicht von Samsung bestätigt.
- Es gibt vermutlich eine schlankere Kommandozeilen-Variante des Tizen-Studio-Installers (ohne IDE) – nicht geprüft.

## 2. Zertifikat

**Dokumentiert** (https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/creating-certificates.html)
- Alle Apps müssen mit gültigem Zertifikat signiert sein, sonst keine Installation. Zertifikatsprofil = Autor- + mind. 1 Distributor-Zertifikat, erstellt im **Certificate Manager** (Profil „Samsung“ → „TV“).
- Voraussetzungen: Samsung Certificate Extension, **Samsung-Entwicklerkonto (Samsung Developers Portal)**, **Device-ID (DUID)** des TV (am TV: Menü → Support → Samsung kontaktieren → **Eindeutige Geräte-ID**; im Gerätemanager kann sie bei verbundenem TV übernommen werden).
- Autorzertifikat (`author.p12`) sicher sichern; Updates müssen mit demselben Autorzertifikat signiert sein.
- Privilegien: für sicherheitsrelevante APIs müssen Privilegien in der `config.xml` stehen **und** das Zertifikat die passende Stufe (public/partner) haben. Partner-Privilegien erfordern ein Partner-Distributorzertifikat (zum Testen mit DUID möglich), Veröffentlichung nur für Mitglieder der Seller-Office-Partnergruppe.
  Quelle: https://developer.samsung.com/smarttv/develop/faq/privileges.html

**Offen:** Gültigkeitsdauer des Distributor-Zertifikats für TV und Verhalten der installierten App nach Ablauf – auf den gelesenen Samsung-TV-Seiten **nicht angegeben** (Seiten für Galaxy Watch nennen eine Ablauf-/Verlängerungslogik; nicht übertragbar). Im Test ermitteln.

## 3. Entwicklermodus am TV

**Dokumentiert** (tv-device.html, siehe oben): Smart Hub → Panel „Apps“ → nach unten zu „App Settings“ → dort **12345** eingeben (Fernbedienung oder Bildschirm-Ziffernblock) → Popup → „Developer mode“ auf **On** → **IP-Adresse des PCs** eintragen → OK → **TV neu starten**. Danach ist im Apps-Panel oben „Develop Mode“ markiert. Voraussetzung: aktuellste TV-Firmware, PC und TV im selben Netz.
Quelle der Praxis-Details (Drittquelle, Apps2Samsung-Wiki): Bei Systemsprache mit Rechts-nach-links kann die IP rückwärts gespeichert werden – für Deutsch irrelevant.

## 4. USB/Dateisystem für Web-Apps

**Dokumentiert** (https://developer.samsung.com/smarttv/develop/guides/data-handling/handling-usb-storages.html und .../managing-file-operations.html)
- `tizen.filesystem.listStorages()` listet Speicher; USB-Speicher haben das Label-Präfix **`removable_`** (z. B. `removable_sda1`, `removable_sdb1`; `type: EXTERNAL`, `state: MOUNTED`). Zwei gleichzeitig angeschlossene Speicher werden in der Doku als Beispiel gezeigt.
- Zugriff: `tizen.filesystem.resolve('<label>', …, 'rw')` liefert ein Datei-Handle; `addStorageStateChangeListener()` meldet Ein-/Ausstecken.
- Privilegien in den Samsung-Beispielen: `http://tizen.org/privilege/filesystem.read` **und** `…/filesystem.write`. Der Modus-Parameter von `resolve` ist ein Argument; die Beispiele verwenden `'rw'`.
- Virtuelle Wurzeln: `documents`, `wgt-package` (nur lesen), `wgt-private` (wird bei Deinstallation gelöscht), `wgt-private-tmp`. Für <5 MB empfiehlt Samsung Web Storage.

**Ungeprüft / im Systemtest zu klären**
- Ob `filesystem.read` allein genügt und `resolve(…, 'r')` auf `removable_*` funktioniert (Samsungs Beispiele fordern auch Schreibrecht – für dieses Projekt unerwünscht; Auftrag verlangt reines Lesen).
- Ob `filesystem.read` public- oder partner-stufig ist: auf den gelesenen Seiten **nicht** angegeben. Ebenso ob eine Entwickler-App ohne Partnerzertifikat USB lesen darf.
- Ob die Plattennamen (Labels) stabil bleiben und ob Datenträgerbezeichnungen („Filme“, „SerienSSD“) verfügbar sind (die Doku-Beispielausgabe zeigt nur `removable_sdXN`).
- Verzeichnis-Auflistungsgeschwindigkeit bei ~3500 Dateien und große Verzeichnisse.

## 5. AVPlay und lokale Dateien

**Dokumentiert** (https://developer.samsung.com/smarttv/develop/guides/multimedia/media-playback/using-avplay.html): AVPlay-`open()` unterstützt **absolute lokale Pfade** und Netz-URIs; **relative lokale Pfade nicht**. Das Privileg `…/avplay` wird seit 2015er-Modellen nicht mehr verwendet. Suchen mit festen Faktoren u. a. bei HTTP(S).
**Ungeprüft:** wie der absolute Pfad einer Datei auf `removable_*` lautet (z. B. `file.toURI()`/`fullPath`), welche Containerformate/Codecs die Dateien des Benutzers abspielbar machen, Verhalten von Tonspur-/Untertitelwahl.

## 6. Wie lange bleiben per Entwicklermodus installierte Apps?

**Dokumentiert:** nur, dass neuere Versionen die alten ersetzen und dass USB-Installation nicht mehr geht.
**Nicht dokumentiert/ungeprüft:** Gültigkeitsdauer, Verhalten nach Neustart/Standby/Abschalten des Entwicklermodus, Sichtbarkeit im Smart Hub/Startbildschirm, Betrieb bei ausgeschaltetem Entwicklungs-PC. Hinweise aus Drittquellen (Foren) sind widersprüchlich und gelten für andere Plattformen (z. B. webOS). → Phase 13.
Samsungs offizieller Weg für dauerhafte Verteilung ist das Seller-Office/Store-Verfahren (Partner/Veröffentlichung) – für ein privates Projekt vermutlich nicht vorgesehen; nur als Alternative zu klären, falls die Dev-Installation nicht dauerhaft hält.

## 7. Quellenliste

- https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/installing-tv-sdk.html
- https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/creating-certificates.html
- https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html
- https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-emulator/application-install-policy.html
- https://developer.samsung.com/smarttv/develop/tools/additional-tools/vscode-extension.html
- https://developer.samsung.com/smarttv/develop/guides/data-handling/handling-usb-storages.html
- https://developer.samsung.com/smarttv/develop/guides/data-handling/managing-file-operations.html
- https://developer.samsung.com/smarttv/develop/guides/multimedia/media-playback/using-avplay.html
- https://developer.samsung.com/smarttv/develop/faq/privileges.html
- Drittquelle: https://webdevstream.com/tizen-development/tizen-studio-is-deprecated-what-samsung-tv-developers-need-to-know/
- Drittquelle: https://github.com/Apps2Samsung/Apps2Samsung/wiki/FAQ
- Hinweis: docs.tizen.org wurde nicht ausgewertet; developer.tizen.org meldet, dass Tizen Forum und Docs geschlossen sind.
