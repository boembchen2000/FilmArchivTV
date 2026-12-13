# Creditprotokoll Codex-Aufträge (Vorbereitung V)

| Auftrag | Zeit | Modellaufrufe | Tokens (Eingabe/Cache/Ausgabe) | Credits vorher | nachher | Differenz | Bewertung |
|---|---|---|---|---|---|---|---|
| O-002 | 234 s | – | – | – | – | ca. 30,6 | unter Grenze (40) |
| V-001 | 402 s | 31 | 1.641.608 / 1.576.832 / 11.571 | 780,2338 | 737,2784 | 42,9554 | **über Grenze 40**; weitere Codex-Aufträge gestoppt, Benutzer informiert |

Hinweis: Der Server meldet den Kontostand verzögert und kontoweit; Werte sind Richtgrößen. Auffällig war die hohe Zahl an Modellaufrufen (31) für einen reinen Dokumentenauftrag mit Webrecherche zu Privilegien.
| V-002 | 45 s + 199 s (R1 Rückfrage, R3 Umsetzung) | 6 + 6 | 167.688/139.136/1.084 + 376.845/345.600/9.613 | 737,2784 | 710,553 | 16,6192 + 10,1062 = 26,7254 | über Ziel 20 (Rückfrage zur Freigabe kostete 16,6) |
| V-003 | 298 s | 16 | 620.655/585.344/11.926 | 710,553 | 685,7758 | 24,7772 | über Ziel 20, unter 40 |

Budget Diagnose-App (ohne V-001): 60 Credits; verbraucht 51,50 (V-002 26,73 + V-003 24,78); Rest ca. 8,5. V-004 entfällt (in V-003 zusammengefasst).
