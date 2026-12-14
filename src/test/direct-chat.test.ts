import { describe, expect, it } from "vitest";
import { directConversationTitle, findDirectConversation } from "@/lib/direct-chat";

const membership = [
  { conversation_id: "direct", user_id: "aaron" },
  { conversation_id: "direct", user_id: "angie" },
  { conversation_id: "group", user_id: "aaron" },
  { conversation_id: "group", user_id: "angie" },
  { conversation_id: "other", user_id: "angie" },
  { conversation_id: "other", user_id: "isa" },
];

describe("chats individuales", () => {
  it("reutiliza el DM de la pareja y no un grupo de dos personas", () => {
    const conversations = [
      { id: "group", kind: "group" },
      { id: "direct", kind: "direct" },
    ];
    expect(findDirectConversation(conversations, membership, "aaron", "angie")?.id).toBe("direct");
    expect(findDirectConversation(conversations, membership, "aaron", "isa")).toBeUndefined();
  });

  it("muestra siempre el username de la otra persona", () => {
    const profiles = [
      { id: "aaron", username: "aaron" },
      { id: "angie", username: "angie" },
    ];
    const conversation = { id: "direct", kind: "direct" };
    expect(directConversationTitle(conversation, membership, profiles, "aaron", "DM")).toBe(
      "@angie",
    );
    expect(directConversationTitle(conversation, membership, profiles, "angie", "DM")).toBe(
      "@aaron",
    );
  });
});
