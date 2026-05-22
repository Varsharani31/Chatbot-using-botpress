import { BotDefinition, z } from "@botpress/sdk";

export default new BotDefinition({
  name: "uniguide-bot",
  version: "1.0.0",
  description: "UniGuide AI Campus Assistant Chatbot",
  states: {
    session: {
      type: "session",
      schema: z.object({
        step: z.string().nullable().optional(),
        email: z.string().optional(),
        issue: z.string().optional(),
        personality: z.string().optional(),
      }),
    },
  },
});
