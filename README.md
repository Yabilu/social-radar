# 📡 Social Radar – 100 % Serverless Personal CRM

**Social Radar** ist eine schlanke, mobile-optimierte Progressive Web App (PWA) für persönliches Beziehungs-Management – komplett ohne eigenen Server oder lokale Installation:

- **Hosting & Build:** 100 % über **GitHub Actions** & **GitHub Pages** (`https://yabilu.github.io/social-radar/`)
- **Single Source of Truth:** Deine bestehende Google-Sheets-Datei **„Social List“**
- **Sicherheit:** Direkter Login im Browser über **Google Identity Services (OAuth 2.0)** – keine Server-Keys im Frontend, nur dein Google-Account hat Zugriff auf dein Sheet
- **Automatisierte Samstags-Erinnerung:** Zeitgesteuerter GitHub-Actions-Workflow (`.github/workflows/weekly-reminder.yml`) mit reinem Lesezugriff über einen Google Service Account (Versand per **Telegram** und/oder **E-Mail**)

---

## 📊 Spalten-Mapping zu „Social List“ (`Tabellenblatt1`)

Bestehende Leerzeilen, Zellenformate und Strukturen im Google Sheet bleiben zu **100 % unangetastet**. Schreibzugriffe aktualisieren ausschließlich die geänderten Einzelzellen über ihre Original-Zeilennummer:

| Spalte | Überschrift im Sheet | Funktion in Social Radar |
| :--- | :--- | :--- |
| **A** | `Name` | Name der Person (optische Leerzeilen dazwischen bleiben erhalten) |
| **B** | `Zuletzt intensiver ausgetauscht` | Datum des letzten Kontakts (`TT.MM.JJJJ`) – per 1-Klick-Button oder Gruppen-Reset aktualisierbar |
| **C** | `Häufigkeit in Wochen` | Kontakt-Rhythmus in Wochen (intern `× 7` Tage für den Dringlichkeits-Score; in der App in Wochen oder Tagen einstellbar) |
| **D** | `Geburtstag` | Unterstützt `04.06.1997` (inkl. Altersberechnung), `08.12` / `05.02.` (ohne Jahr), Freitext wie `Carl am 10.05` sowie `???` |
| **E** | `Kommentare` | Gesprächsaufhänger / Letztes Thema (direkt in der App editierbar) |
| **F** | `Kategorie` | Optionale Gruppierung & Filterung (z. B. *Familie*, *Enge Freunde*, *Studium*) |

---

## 🚀 Einmalige Einrichtung (Schritt für Schritt, ca. 10 Minuten)

Du musst **nichts lokal installieren**. Alle Schritte finden im Browser in GitHub und in der Google Cloud Console statt.

### Schritt 1: GitHub Pages aktivieren (1 Minute)
1. Öffne in diesem Repository **Settings** → links im Menü **Pages**.
2. Wähle unter **Build and deployment** → **Source** die Option **GitHub Actions** aus.
3. Öffne oben den Reiter **Actions**: Falls der erste Workflow-Lauf vor dem Aktivieren von Pages lief, klicke bei *„Deploy Social Radar PWA to GitHub Pages“* einmal auf **Re-run all jobs** (oder **Run workflow**).
4. Nach ~45 Sekunden ist deine App live unter:  
   👉 **`https://yabilu.github.io/social-radar/`**

---

### Schritt 2: Google Cloud Projekt & OAuth Client-ID für die Web-App (5 Minuten)
Damit sich die PWA im Browser sicher mit deinem Google-Konto verbinden darf:

1. Öffne die [Google Cloud Console](https://console.cloud.google.com/) und erstelle ein neues Projekt (z. B. `Social Radar`) oder wähle ein bestehendes aus.
2. **Google Sheets API aktivieren:**
   - Gehe zu **APIs & Dienste** → **Bibliothek**.
   - Suche nach **Google Sheets API** und klicke auf **Aktivieren**.
3. **OAuth-Zustimmungsbildschirm konfigurieren:**
   - Gehe zu **APIs & Dienste** → **OAuth-Zustimmungsbildschirm** (bzw. *Google Auth Platform*).
   - Nutzertyp: **Extern** → **Erstellen**.
   - App-Name: `Social Radar`, Support-E-Mail & Entwickler-Kontakt: deine Gmail-Adresse (`bachluckas@gmail.com`).
   - Unter **Zielgruppe / Testnutzer** (*Test users*): Füge **deine eigene Gmail-Adresse (`bachluckas@gmail.com`)** hinzu! *(So musst du die App nicht öffentlich von Google verifizieren lassen).*
4. **OAuth 2.0 Client-ID erstellen:**
   - Gehe zu **APIs & Dienste** → **Anmeldedaten** → **+ Anmeldedaten erstellen** → **OAuth-Client-ID**.
   - Anwendungstyp: **Webanwendung**.
   - Name: `Social Radar GitHub Pages`.
   - Unter **Autorisierte JavaScript-Quellen** (*Authorized JavaScript origins*) klicke auf **+ URI hinzufügen** und trage **exakt ohne Unterordner und ohne Schrägstrich am Ende** ein:
     ```text
     https://yabilu.github.io
     ```
   - Klicke auf **Erstellen** und kopiere die angezeigte **Client-ID** (endet auf `.apps.googleusercontent.com`).
5. **Client-ID hinterlegen (zwei bequeme Wege):**
   - **Dauerhaft für alle deine Geräte (empfohlen):** Gehe in deinem GitHub-Repo auf **Settings** → **Secrets and variables** → **Actions** → Reiter **Variables** → **New repository variable**:
     - Name: `VITE_GOOGLE_CLIENT_ID`
     - Value: `<Deine kopierte Client-ID>`
     - Danach unter **Actions** einmal *„Deploy Social Radar PWA to GitHub Pages“* → **Run workflow** klicken.
   - **Oder sofort direkt in der App:** Beim ersten Öffnen von `https://yabilu.github.io/social-radar/` kannst du die Client-ID auch direkt ins Feld eintragen (sie wird auf deinem Smartphone gespeichert).

---

### Schritt 3: Wöchentliche Samstags-Erinnerung einrichten (4 Minuten)
Der Workflow `.github/workflows/weekly-reminder.yml` läuft jeden Samstagmorgen automatisch auf GitHub und schickt dir überfällige Kontakte + Geburtstage der nächsten 7 Tage.

1. **Service Account in der Google Cloud Console erstellen:**
   - Gehe im selben Google-Cloud-Projekt auf **APIs & Dienste** → **Anmeldedaten** → **+ Anmeldedaten erstellen** → **Dienstkonto** (*Service Account*).
   - Name: `social-radar-reader` → **Erstellen und fortfahren** → **Fertig** (keine besonderen Projektrollen nötig).
   - Klicke in der Liste auf das neue Dienstkonto (`social-radar-reader@...iam.gserviceaccount.com`) und kopiere dir gleich diese **E-Mail-Adresse**.
   - Wechsle oben auf den Reiter **Schlüssel** (*Keys*) → **Schlüssel hinzufügen** → **Neuen Schlüssel erstellen** → **JSON** → **Erstellen**. Eine `.json`-Datei wird heruntergeladen.
2. **Lesezugriff auf „Social List“ gewähren:**
   - Öffne deine Google-Sheets-Datei **„Social List“** → klicke oben rechts auf **Teilen** (*Share*).
   - Füge die kopierte Dienstkonto-E-Mail (`social-radar-reader@...iam.gserviceaccount.com`) ein, stelle die Rolle auf **Betrachter** (*Viewer*, nur lesend!) und entferne das Häkchen bei *Personen benachrichtigen* → **Freigeben**.
3. **GitHub Secrets eintragen:**
   - Öffne in deinem GitHub-Repo **Settings** → **Secrets and variables** → **Actions** → Reiter **Secrets** → **New repository secret**:

   | Secret-Name | Inhalt / Beschreibung |
   | :--- | :--- |
   | `GOOGLE_SERVICE_ACCOUNT_JSON` | **Pflicht:** Kompletter Textinhalt der heruntergeladenen `.json`-Schlüsseldatei |
   | `TELEGRAM_BOT_TOKEN` | **Option A (Telegram):** Bot-Token deines bestehenden Telegram-Bots (z. B. aus deinem Job-Bot) |
   | `TELEGRAM_CHAT_ID` | **Option A (Telegram):** Deine Telegram Chat-ID |
   | `SMTP_USER` | **Option B (Optional E-Mail):** Deine E-Mail-Adresse (z. B. Gmail) |
   | `SMTP_PASSWORD` | **Option B (Optional E-Mail):** 16-stelliges Google App-Passwort |
   | `REMINDER_EMAIL_TO` | *(Optional)* Ziel-E-Mail-Adresse (falls leer, wird an `SMTP_USER` gesendet) |

4. **Sofort testen:**
   - Öffne in GitHub **Actions** → links **Weekly Social Radar Reminder** → **Run workflow** → **Run workflow**.
   - Nach wenigen Sekunden erhältst du deine erste Wochen-Übersicht auf Telegram (bzw. per Mail) und siehst sie auch direkt in der GitHub-Actions-Zusammenfassung!

---

## 📱 Installation als App auf dem Smartphone (PWA)
- **Android (Chrome):** Öffne `https://yabilu.github.io/social-radar/` → Menü (`⋮`) → **App installieren** / **Zum Startbildschirm hinzufügen**.
- **iPhone / iOS (Safari):** Öffne `https://yabilu.github.io/social-radar/` → **Teilen-Symbol** unten in der Mitte → **Zum Home-Bildschirm**.
