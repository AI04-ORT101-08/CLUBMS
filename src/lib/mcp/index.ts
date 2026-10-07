import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listEventsTool from "./tools/list-events";
import listMyTicketsTool from "./tools/list-my-tickets";

const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "miraijc-management-system",
  title: "MiraiJC Management System",
  version: "0.1.0",
  instructions:
    "Tools for MyMirai (Mirai JC club). Use `list_events` to browse events and `list_my_tickets` to see the signed-in user's tickets.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listEventsTool, listMyTicketsTool],
});
