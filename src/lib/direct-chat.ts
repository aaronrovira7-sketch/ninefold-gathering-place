type Conversation = {
  id: string;
  kind: string;
};

type Membership = {
  conversation_id: string;
  user_id: string;
};

export function findDirectConversation<T extends Conversation>(
  conversations: T[],
  membership: Membership[],
  userId: string,
  peerId: string,
) {
  return conversations.find((conversation) => {
    if (conversation.kind !== "direct") return false;
    const members = membership.filter((member) => member.conversation_id === conversation.id);
    return (
      members.length === 2 &&
      members.some((member) => member.user_id === userId) &&
      members.some((member) => member.user_id === peerId)
    );
  });
}

export function directConversationTitle(
  conversation: Conversation | undefined,
  membership: Membership[],
  profiles: Array<{ id: string; username: string }>,
  userId: string,
  fallback = "",
) {
  if (!conversation) return fallback;
  if (conversation.kind !== "direct") return fallback;
  const peerId = membership.find(
    (member) => member.conversation_id === conversation.id && member.user_id !== userId,
  )?.user_id;
  const username = profiles.find((profile) => profile.id === peerId)?.username;
  return username ? `@${username}` : fallback;
}
