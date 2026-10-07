import { defineTool } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_my_tickets",
  title: "List my tickets",
  description: "List event tickets belonging to the signed-in user and their check-in status.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    const { data, error } = await supabaseForUser(ctx)
      .from("tickets")
      .select("id,ticket_code,event_id,is_checked_in,checked_in_at,created_at")
      .eq("user_id", ctx.getUserId()!)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const tickets = (data ?? []).map((t) => ({
      id: t.id, ticket_code: t.ticket_code, event_id: t.event_id,
      is_checked_in: t.is_checked_in, checked_in_at: t.checked_in_at, created_at: t.created_at,
    }));
    return { content: [{ type: "text", text: JSON.stringify(tickets) }], structuredContent: { tickets } };
  },
});
