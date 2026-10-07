import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_events",
  title: "List events",
  description: "List club events visible to the signed-in user, newest first.",
  inputSchema: { limit: z.number().int().min(1).max(50).default(20).describe("Max events to return.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ limit }, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    const { data, error } = await supabaseForUser(ctx)
      .from("events")
      .select("id,title,event_date,location,status,description")
      .order("event_date", { ascending: false })
      .limit(limit);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const events = (data ?? []).map((e: any) => ({
      id: String(e.id), name: String(e.title ?? ""), event_date: String(e.event_date),
      location: e.location ?? null, status: String(e.status), description: e.description ?? null,
    }));
    return { content: [{ type: "text", text: JSON.stringify(events) }], structuredContent: { events } };
  },
});
