# Gemini: Argon wird durch Carbon ersetzt

Google leitet `gemini-4-argon` ab 15. Dezember 2026 auf `gemini-4-carbon` um. Garten und Rezepte verwenden den Nachfolger bereits ausdrücklich. Gespeicherte Argon-Modellwahlen werden übernommen. Alte offene App-Versionen können den bisherigen Namen weiter senden; der Server prüft dieselbe Freigabe und sendet ausschließlich Carbon an Google.

Die gemeinsame Modellfreigabe liegt im Gartenprojekt. Ein gesperrtes Argon-Modell wird durch die Migration nicht freigeschaltet. Anbieterwahl, andere Modelle und Stunden-/Tageslimits bleiben erhalten. Abnehmen und Zuhause verwenden keine Argon-Modellwahl; ihre bestehende Flash-Lite-Anbindung bleibt erhalten.

Carbon kann mehr Denktokens verbrauchen und länger brauchen. Für Carbon ist die Obergrenze für Denken und Antwort zusammen auf 32.768 Tokens gesetzt; dies ist keine Zielmenge und kein Eurobudget. Garten verwendet niedrige Denktiefe, Rezepte die gewählte Antworttiefe. Andere Modelle behalten ihre bisherigen Grenzen. Es gibt keinen automatischen kostenpflichtigen Wiederholungsversuch.

Die Anbieteranfrage endet spätestens nach 120 Sekunden; die Oberfläche wartet bis zu 135 Sekunden. Sehr aufwendige Anfragen können weiterhin scheitern. Unvollständige Carbon-Antworten werden nicht als fertige Rezepte übernommen. Dann die Anfrage vereinfachen, die Antworttiefe reduzieren oder Flash wählen.

API-Schlüssel bleiben ausschließlich verschlüsselt auf dem Server. Die Migration liest oder veröffentlicht keine Schlüssel und ändert weder Anmeldung noch Rechte. Tests verwenden erfundene Schlüssel und Anbieterantworten; ein echter kostenpflichtiger Modellaufruf wurde für die Migration nicht ausgeführt.

Quellen, geprüft am 2. Dezember 2026:

- [Google: Abkündigungen](https://aistudio.google.com/docs/deprecations#gemini-4-models)
- [Google: Argon auf Carbon umstellen](https://aistudio.google.com/docs/whats-new-gemini-4-carbon#migrate-from-gemini-4-argon)
- [Google: GenerateContent-Referenz](https://aistudio.google.com/api-reference/generate-content)

Die gemeinsame SQL-Migration und die Garten-Funktion liegen im Garten-Repository unter `supabase/`. Die Rezepte-Funktion liegt hier unter `supabase/functions/recipes-ai/` und wird ebenfalls im gemeinsamen Gartenprojekt bereitgestellt. Beide Funktionskataloge, Modellberechtigungen und Oberflächen müssen zusammen aktualisiert werden. Ungeprüfte Datenbank-Pushes aus Teilprojekten vermeiden.
