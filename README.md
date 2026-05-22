# UniGuide: Intelligent College Campus Chatbot

UniGuide is a premium, modern college campus assistant chatbot built using a **Python Flask backend** and **Google Gemini AI** integration. It provides students, prospective applicants, and parents with instant answers to common questions about admissions, tuition fees, exam schedules, campus navigation, and support.

---

## 🌟 Key Features

* **Dual Response Processing**: Integrates Google Gemini AI for smart, freeform conversation, and a robust stateful offline rule engine when running without an API key.
* **Assistant Modes (Bot Personalities)**: A dropdown selector dynamically changes the bot's communication tone:
  - **Academic Advisor**: Professional, serious, focus on admissions and exams.
  - **Campus Tour Guide**: Casual, energetic, emoji-rich, focus on campus hotspots.
  - **IT Service Desk**: Direct, troubleshooting-focused step-by-step assistant.
* **Interactive Conversational UI**: Fully responsive frontend featuring premium glassmorphism styling, glowing hover effects, sound cues, and dark/light themes.
* **Interactive Student Tools**: Sidebar widgets calculating details on-the-fly:
  - **GPA Calculator**: Add courses, select grades, and input credit values to get real-time GPA estimates.
  - **Tuition Cost Estimator**: Check/uncheck options for state residency, campus housing, and meal plans to calculate customized cost profiles.
* **Admissions Portal**: Highlights application timelines and steps, and provides direct simulation links.
* **Interactive Campus Mapping**: Renders an inline SVG campus layout with glowing buildings. Clicking on any building automatically queries the chatbot for details.
* **Stateful Support Desk**: Initiates a session state machine to log support tickets directly to a local SQLite database (`tickets.db`), outputting confirmation codes (`TCK-XXXXXX`).
* **Message Utilities**: Hover overlays containing clipboard copying and Web Speech Synthesis (Text-to-Speech) readout features.

---

## 📂 Project Structure

```text
Chatbot/
├── app.py                      # Flask Server (hosts UI, static files, and ticketing API)
├── requirements.txt            # Python dependencies
├── package.json                # npm scripts and Botpress SDK dependencies
├── tsconfig.json               # TypeScript compilation settings
├── bot.definition.ts           # Botpress Bot schema and state definition
├── src/
│   └── index.ts                # Botpress conversation logic & stateful ticket flow
├── static/
│   ├── app.js                  # Frontend client controller (handles local chat & Webchat v2)
│   ├── style.css               # Vanilla CSS design stylesheet
│   └── botpress-custom.css     # Injected CSS stylesheet to hide duplicate Webchat headers
├── templates/
│   └── index.html              # HTML Layout template
└── tickets.db                  # Local SQLite Database (auto-generated)
```

---

## 🚀 Getting Started

### 1. Clone the repository
```bash
git clone https://github.com/Varsharani31/Chatbot.git
cd Chatbot
```

### 2. Install dependencies
* **Python Dependencies**:
  ```bash
  pip install -r requirements.txt
  ```
* **Node.js (Botpress) Dependencies**:
  ```bash
  npm install
  ```

### 3. Run the application
```bash
python app.py
```
By default, the server runs on **[http://localhost:5000](http://localhost:5000)**.

---

## 🤖 Botpress Bots-as-Code Workflow

UniGuide implements a professional **Bots-as-Code** workflow, allowing you to define your chatbot programmatically using TypeScript and deploy it to Botpress Cloud.

### 1. Compile the Bot
Verify the TypeScript bot definition compiles successfully and bundles for deployment:
```bash
npm run build
```

### 2. Deploy to Botpress Cloud
Deploy your bot code directly to your Botpress Cloud workspace:
1. Log in to the CLI:
   ```bash
   npm run login
   ```
2. Deploy the bot:
   ```bash
   npm run deploy
   ```
3. The CLI will output your deployed **Bot ID** and **Client ID**.

### 3. Configure Environment Variables
Create a `.env` file in the root directory and add your Botpress credentials. When these variables are set, the frontend will automatically load the live **Botpress Webchat v2** widget (embedded inline under the custom header) instead of the local rules engine:

```env
# Botpress configuration
BOTPRESS_BOT_ID=your_botpress_bot_id_here
BOTPRESS_CLIENT_ID=your_botpress_client_id_here

# Google Gemini AI (Optional - used in rule-engine fallback mode)
GEMINI_API_KEY=your_gemini_api_key_here
```

---

## 🛠️ SQLite Ticketing API
When your bot is hosted in the cloud via Botpress, it uses web hooks to save and retrieve student support tickets from the local SQLite database. The Flask server exposes two endpoints for the Botpress bot:
* `POST /api/tickets`: Validates and registers a new student support ticket, returning a unique `TCK-XXXXXX` ticket ID.
* `GET /api/tickets/<ticket_id>`: Queries the SQLite database and returns the ticket's registration details, status, and creation date.
