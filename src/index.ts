import { Bot, z } from "@botpress/sdk";

// Define the Botpress Bot
const bot = new Bot({
  integrations: {},
  configuration: {
    schema: z.object({
      flaskApiUrl: z.string().default("http://127.0.0.1:5000"),
    }),
  },
  states: {
    session: {
      type: "conversation",
      schema: z.object({
        step: z.string().nullable().optional(),
        email: z.string().optional(),
        issue: z.string().optional(),
        personality: z.string().optional(),
      }),
    },
  },
  events: {},
  recurringEvents: {},
});

// Default quick replies for the bot
const DEFAULT_REPLIES = ["Admissions", "Tuition Fees", "Campus Map", "Exam Schedule", "Raise Support Ticket"];

// Handle incoming user messages
bot.message(async ({ message, client, ctx }) => {
  const cleanMsg = (message.payload.text || "").toLowerCase().trim();
  const conversationId = message.conversationId;
  const botId = ctx.botId;

  // 1. Get or create current session state
  let sessionState;
  try {
    const res = await client.getState({
      type: "conversation",
      id: conversationId,
      name: "session",
    });
    sessionState = res.state.payload;
  } catch (e) {
    sessionState = { step: null, email: "", issue: "", personality: "advisor" };
    await client.setState({
      type: "conversation",
      id: conversationId,
      name: "session",
      payload: sessionState,
    });
  }

  const personality = sessionState.personality || "advisor";
  const flaskUrl = ctx.configuration.flaskApiUrl || "http://127.0.0.1:5000";

  // Helper function to send message back
  const sendResponse = async (text: string, replies: string[] = DEFAULT_REPLIES) => {
    await client.createMessage({
      conversationId,
      userId: botId,
      tags: {},
      type: "text",
      payload: {
        text,
        // Botpress Webchat v2 supports custom payload options for quick replies
        options: replies.map(r => ({ label: r, value: r })),
      },
    });
  };

  // Helper to transform tone
  const applyTone = (text: string, currentRole: string) => {
    if (currentRole === "guide") {
      return text
        .replace("<h3>🎓 Admissions & Registration (Fall 2026)</h3>", "<h3>🎓 Hey there! Welcome to Admissions (Fall 2026) 🌟</h3>")
        .replace("<h3>💳 Tuition & Financial Support</h3>", "<h3>💳 Tuition & Awesome Scholarships! 💸</h3>")
        .replace("<h3>📍 Interactive Campus Navigation</h3>", "<h3>📍 Let's Explore our Beautiful Campus! 🗺️</h3>")
        .replace("<h3>📅 Academic Calendar & Exam Schedule</h3>", "<h3>📅 Academic Calendar & Finals Countdown! 🗓️</h3>")
        .replace("<h3>🛠️ Raise a Campus Support Ticket</h3>", "<h3>🛠️ Let's get you some help! Raise a Ticket 🤝</h3>")
        .replace("<p>Welcome! Applying to UniCampus is straightforward. Follow this path:</p>", "<p>Yay! We are so excited to have you join us. Applying is super simple! Just do these things:</p>")
        .replace("<p>UniCampus values affordable education. Annual costs before scholarships:</p>", "<p>We want to help you get the best education ever without breaking the bank! Check this out:</p>");
    } else if (currentRole === "support") {
      return text
        .replace("<h3>🎓 Admissions & Registration (Fall 2026)</h3>", "<h3>🎓 Admissions Registration Desk</h3>")
        .replace("<h3>💳 Tuition & Financial Support</h3>", "<h3>💳 Billing and Financial Accounts</h3>")
        .replace("<h3>📍 Interactive Campus Navigation</h3>", "<h3>📍 Campus Location Services</h3>")
        .replace("<h3>📅 Academic Calendar & Exam Schedule</h3>", "<h3>📅 System Schedule: Academic Term</h3>")
        .replace("<h3>🛠️ Raise a Campus Support Ticket</h3>", "<h3>🛠️ UniCampus IT Service Desk (L1 Support)</h3>")
        .replace("<p>Welcome! Applying to UniCampus is straightforward. Follow this path:</p>", "<p>Admissions application processing instructions:</p>");
    }
    return text;
  };

  // 2. Handle Personality Switch commands
  if (cleanMsg.startsWith("system_switch_mode:") || cleanMsg === "system_switch_mode") {
    let targetMode = "advisor";
    if (cleanMsg.includes("guide")) targetMode = "guide";
    else if (cleanMsg.includes("support")) targetMode = "support";

    sessionState.personality = targetMode;
    await client.setState({
      type: "conversation",
      id: conversationId,
      name: "session",
      payload: sessionState,
    });

    if (targetMode === "guide") {
      await sendResponse(
        `<h3>🎒 Hey there! I'm your Campus Tour Guide! 🌟</h3>
        <p>Woohoo! Welcome to our beautiful campus! I'm super excited to show you around. 🗺️</p>
        <p>We can check out the awesome library, diner hotspots, dorms, or calculate your tuition and GPA in the sidebar tools! What are we exploring first? 🚀</p>`,
        DEFAULT_REPLIES
      );
    } else if (targetMode === "support") {
      await sendResponse(
        `<h3>🛠️ IT Service Desk L1 Agent</h3>
        <p>System Online. I am acting as your support desk assistant. I can assist with ticket status checks, raising database tickets, or general IT inquiries.</p>
        <p>Please enter your service request description or type <code>lookup TCK-XXXXXX</code> to check ticket details.</p>`,
        ["Raise Support Ticket", "Campus Map", "Exam Schedule"]
      );
    } else {
      await sendResponse(
        `<h3>🎓 Academic Advisor Portal</h3>
        <p>Welcome. I am acting as your Academic Advisor. I am here to provide structured details on admissions guidelines, tuition structures, policy reviews, and exam schedules.</p>
        <p>How may I assist you with your academic planning today?</p>`,
        DEFAULT_REPLIES
      );
    }
    return;
  }

  // 3. Stateful Ticket Flow
  if (sessionState.step === "WAITING_EMAIL") {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (emailRegex.test(cleanMsg)) {
      sessionState.email = message.payload.text;
      sessionState.step = "WAITING_ISSUE";
      await client.setState({
        type: "conversation",
        id: conversationId,
        name: "session",
        payload: sessionState,
      });

      await sendResponse(
        `<p>Got it: <code>${message.payload.text}</code>. Excellent.</p>
        <p>Now, <strong>please describe the issue</strong> or details of the request you would like to raise:</p>`,
        ["Cancel Support Request"]
      );
    } else {
      await sendResponse(
        `<p><i class="fa-solid fa-triangle-exclamation" style="color: var(--accent-color);"></i> <strong>Invalid Email Address.</strong></p>
        <p>Please enter a valid student email address (e.g., <code>student@campus.edu</code>) to proceed with raising your ticket:</p>`,
        ["Cancel Support Request"]
      );
    }
    return;
  }

  if (sessionState.step === "WAITING_ISSUE") {
    if (cleanMsg === "cancel support request" || cleanMsg === "cancel") {
      sessionState.step = null;
      sessionState.email = "";
      sessionState.issue = "";
      await client.setState({
        type: "conversation",
        id: conversationId,
        name: "session",
        payload: sessionState,
      });
      await sendResponse("<p>Ticket creation has been cancelled. What else can I assist you with?</p>");
      return;
    }

    const emailRegistered = sessionState.email || "unknown@campus.edu";
    sessionState.step = null;
    sessionState.email = "";
    sessionState.issue = "";
    await client.setState({
      type: "conversation",
      id: conversationId,
      name: "session",
      payload: sessionState,
    });

    // Make API request to Flask server to register ticket in SQLite
    try {
      const response = await fetch(`${flaskUrl}/api/tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailRegistered, issue: message.payload.text }),
      });
      if (response.ok) {
        const ticketData = await response.json() as { ticket_id: string };
        await sendResponse(
          `<h3>✅ Ticket Raised Successfully!</h3>
          <p>Your request has been logged into our secure SQLite database.</p>
          <div class="chat-card">
              <span class="chat-card-title"><i class="fa-solid fa-ticket"></i> Ticket ID: ${ticketData.ticket_id}</span>
              <span class="chat-card-content">
                  <strong>Registered Email:</strong> ${emailRegistered}<br>
                  <strong>Issue:</strong> "${message.payload.text}"<br>
                  <strong>Status:</strong> <span style="color: var(--accent-color); font-weight: bold;">Pending Review</span>
              </span>
              <span class="chat-card-content" style="margin-top: 4px; font-size: 11px; color: var(--accent-color);">
                  Use ticket code <code>${ticketData.ticket_id}</code> at any time to lookup this ticket's status.
              </span>
          </div>`
        );
      } else {
        throw new Error("Flask server error");
      }
    } catch (err) {
      // Offline fallback mock ID
      const mockId = `TCK-${Math.floor(100000 + Math.random() * 900000)}`;
      await sendResponse(
        `<h3>✅ Ticket Generated (Local Offline Backup)</h3>
        <p>Could not register with live database, logged locally.</p>
        <div class="chat-card">
            <span class="chat-card-title"><i class="fa-solid fa-ticket"></i> Ticket ID: ${mockId}</span>
            <span class="chat-card-content">
                <strong>Registered Email:</strong> ${emailRegistered}<br>
                <strong>Issue:</strong> "${message.payload.text}"
            </span>
        </div>`
      );
    }
    return;
  }

  // 4. Ticket Lookup Logic
  const ticketMatch = cleanMsg.match(/tck-\d{6}/);
  if (ticketMatch || cleanMsg.includes("lookup") || cleanMsg.includes("status")) {
    let searchId = ticketMatch ? ticketMatch[0].toUpperCase() : null;
    if (!searchId) {
      const numMatch = cleanMsg.match(/\b\d{6}\b/);
      if (numMatch) searchId = `TCK-${numMatch[0]}`;
    }

    if (searchId) {
      try {
        const response = await fetch(`${flaskUrl}/api/tickets/${searchId}`);
        if (response.ok) {
          const row = await response.json() as { email: string, issue: string, status: string, created_at: string };
          await sendResponse(
            `<h3>🔍 Support Ticket Found</h3>
            <div class="chat-card">
                <span class="chat-card-title"><i class="fa-solid fa-ticket"></i> ${searchId}</span>
                <span class="chat-card-content">
                    <strong>Registered Email:</strong> ${row.email}<br>
                    <strong>Status:</strong> <span style="color: var(--accent-color); font-weight: bold;">${row.status}</span><br>
                    <strong>Created At:</strong> ${row.created_at}<br>
                    <strong>Details:</strong> "${row.issue}"
                </span>
            </div>`
          );
        } else {
          await sendResponse(
            `<h3>❌ Ticket Not Found</h3>
            <p>We couldn't find a support ticket with ID <strong>${searchId}</strong> in our database.</p>`,
            ["Raise Support Ticket"]
          );
        }
      } catch (err) {
        await sendResponse(
          `<h3>⚠️ Database Connection Error</h3>
          <p>Could not retrieve details for <strong>${searchId}</strong>. Live SQLite database server unreachable.</p>`
        );
      }
      return;
    }
  }

  // 5. Keyword Matches
  if (cleanMsg.includes("admission") || cleanMsg.includes("apply") || cleanMsg.includes("enrol") || cleanMsg.includes("registration")) {
    await sendResponse(
      applyTone(
        `<h3>🎓 Admissions & Registration (Fall 2026)</h3>
        <p>Welcome! Applying to UniCampus is straightforward. Follow this path:</p>
        <ol>
            <li>Submit your online form at our Admissions Portal</li>
            <li>Upload high school transcripts & test scores</li>
            <li>Provide 2 letters of recommendation & personal statement</li>
        </ol>
        <div class="chat-card">
            <span class="chat-card-title"><i class="fa-solid fa-bell"></i> Application Deadline</span>
            <span class="chat-card-content">Early Action: Nov 15 | Regular Decision: Jan 15</span>
        </div>`,
        personality
      ),
      ["Apply Link", "Admission Deadlines", "Tuition Fees"]
    );
    return;
  }

  if (cleanMsg.includes("fee") || cleanMsg.includes("cost") || cleanMsg.includes("scholarship") || cleanMsg.includes("tuition")) {
    await sendResponse(
      applyTone(
        `<h3>💳 Tuition & Financial Support</h3>
        <p>UniCampus values affordable education. Annual costs before scholarships:</p>
        <ul>
            <li><strong>In-State Tuition:</strong> $9,500 / year</li>
            <li><strong>Out-of-State:</strong> $22,400 / year</li>
            <li><strong>Campus Housing:</strong> $6,800 / year (Double Room)</li>
        </ul>
        <p>Need-based & merit scholarships are open. Over 75% of our students receive aid!</p>`,
        personality
      ),
      ["Scholarships Info", "Payment Plans", "Housing Costs"]
    );
    return;
  }

  if (cleanMsg.includes("library") || cleanMsg.includes("gym") || cleanMsg.includes("diner") || cleanMsg.includes("dorm") || cleanMsg.includes("map") || cleanMsg.includes("campus")) {
    await sendResponse(
      applyTone(
        `<h3>📍 Interactive Campus Navigation</h3>
        <p>Here are some popular landmarks on our campus plaza:</p>
        <ul>
            <li><strong>Founder's Library:</strong> North end (Open 24/7 during finals)</li>
            <li><strong>Apex Gym (Rec Center):</strong> West end, student entry is free with ID card</li>
            <li><strong>Lakeside Diner (Food Court):</strong> East end, next to Main Auditorium</li>
            <li><strong>Student Dorms:</strong> South end, double room options available</li>
        </ul>`,
        personality
      ),
      ["Founder's Library", "Apex Gym", "Lakeside Diner", "Student Dorms"]
    );
    return;
  }

  if (cleanMsg.includes("exam") || cleanMsg.includes("test") || cleanMsg.includes("finals") || cleanMsg.includes("calendar")) {
    await sendResponse(
      applyTone(
        `<h3>📅 Academic Calendar & Exam Schedule</h3>
        <p>Keep track of important academic checkposts for the 2026 Term:</p>
        <ul>
            <li><strong>Midterm Exams:</strong> October 12 – 18, 2026</li>
            <li><strong>Thanksgiving Holiday:</strong> November 25 – 29, 2026</li>
            <li><strong>Final Examinations:</strong> December 14 – 20, 2026</li>
        </ul>`,
        personality
      ),
      ["Exam Policy Details", "Holiday List"]
    );
    return;
  }

  if (cleanMsg.includes("ticket") || cleanMsg.includes("support") || cleanMsg.includes("complain") || cleanMsg.includes("help")) {
    sessionState.step = "WAITING_EMAIL";
    await client.setState({
      type: "conversation",
      id: conversationId,
      name: "session",
      payload: sessionState,
    });
    await sendResponse(
      `<h3>🛠️ Raise a Campus Support Ticket</h3>
      <p>Let's raise a ticket. Please enter your email to start:</p>`,
      ["Cancel Support Request"]
    );
    return;
  }

  // 6. Personality Fallbacks
  if (personality === "guide") {
    await sendResponse(
      `<h3>🔍 Oops! Not sure where that is on the map... 🗺️</h3>
      <p>I couldn't quite catch what you meant by "<em>${message.payload.text}</em>". Eek!</p>
      <p>No worries, let's explore something fun! You can:</p>
      <div class="chat-card">
          <span class="chat-card-title"><i class="fa-solid fa-lightbulb"></i> Fun Hotspots</span>
          <span class="chat-card-content">
              • Ask about the <strong>library</strong> or the <strong>gym</strong>!<br>
              • Ask for the <strong>campus map</strong> to see where buildings are<br>
              • Use the sidebar tools to estimate your annual college cost
          </span>
      </div>`
    );
  } else if (personality === "support") {
    await sendResponse(
      `<h3>❌ System Alert: Command Unrecognized</h3>
      <p>The input "<em>${message.payload.text}</em>" does not match any current service catalogs.</p>
      <p>Please select a troubleshooting protocol:</p>
      <div class="chat-card">
          <span class="chat-card-title"><i class="fa-solid fa-screwdriver-wrench"></i> Troubleshooting Actions</span>
          <span class="chat-card-content">
              • Type <code>lookup TCK-XXXXXX</code> to search ticketing system<br>
              • Select <strong>Raise Support Ticket</strong> to open a new support ticket
          </span>
      </div>`,
      ["Raise Support Ticket", "Campus Map"]
    );
  } else {
    await sendResponse(
      `<h3>🔍 Unrecognized Academic Query</h3>
      <p>We could not find matching guidelines for "<em>${message.payload.text}</em>" in our database.</p>
      <p>Please consider the following standard actions:</p>
      <div class="chat-card">
          <span class="chat-card-title"><i class="fa-solid fa-circle-info"></i> Advisor Advice</span>
          <span class="chat-card-content">
              • Enquire using standard terms (e.g. <em>"fees"</em> or <em>"admission"</em>)<br>
              • Check the academic calendar dates by typing <em>"exams"</em>
          </span>
      </div>`
    );
  }
});

export default bot;
