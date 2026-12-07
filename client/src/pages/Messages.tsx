import { useEffect, useMemo, useState } from "react";
import { AppShell, PageIntro } from "@/components/AppShell";
import { useAuth } from "@/_core/hooks/useAuth";
import { usePlayer } from "@/contexts/PlayerContext";
import { appendUniqueMessage, formatLastActive, getMessageDeliveryLabel, prepareSocialMessage } from "@/lib/social-data";
import { trpc } from "@/lib/trpc";

type ConversationSelection = { type: "direct"; id: number } | { type: "group"; id: number };
type OptimisticMessage = { conversationKey: string; id: string; body: string; createdAt: string; fromMe: true };

export default function Messages() {
  const { loggedIn, setToast } = usePlayer();
  const { user } = useAuth();
  const [active, setActive] = useState<ConversationSelection | null>(null);
  const [draft, setDraft] = useState("");
  const [messageSearch, setMessageSearch] = useState("");
  const [optimisticMessages, setOptimisticMessages] = useState<OptimisticMessage[]>([]);
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupAvatar, setGroupAvatar] = useState("GR");
  const [groupMembers, setGroupMembers] = useState<number[]>([]);
  const friendships = trpc.social.friendships.useQuery(undefined, { enabled: loggedIn, retry: false });
  const groups = trpc.social.groups.useQuery(undefined, { enabled: loggedIn, retry: false });
  const accepted = useMemo(() => friendships.data?.filter((friendship) => friendship.status === "accepted") || [], [friendships.data]);
  const activeFriend = active?.type === "direct" ? accepted.find((friendship) => friendship.userId === active.id) : undefined;
  const activeGroup = active?.type === "group" ? groups.data?.find((group) => group.id === active.id) : undefined;
  const directInput = useMemo(() => ({ friendId: active?.type === "direct" ? active.id : 0 }), [active]);
  const groupInput = useMemo(() => ({ groupId: active?.type === "group" ? active.id : 0 }), [active]);
  const directMessages = trpc.social.messages.useQuery(directInput, { enabled: loggedIn && active?.type === "direct", retry: false, refetchInterval: 5000 });
  const groupMessages = trpc.social.groupMessages.useQuery(groupInput, { enabled: loggedIn && active?.type === "group", retry: false, refetchInterval: 5000 });
  const utils = trpc.useUtils();
  const markRead = trpc.social.markMessagesRead.useMutation();
  const sendDirectMessage = trpc.social.sendMessage.useMutation();
  const sendGroupMessage = trpc.social.sendGroupMessage.useMutation();
  const createGroup = trpc.social.createGroup.useMutation({ onSuccess: () => { setShowGroupForm(false); setGroupName(""); setGroupAvatar("GR"); setGroupMembers([]); void groups.refetch(); setToast("Grupo criado com sucesso"); }, onError: () => setToast("Escolhe até 3 amigos aceites para criar o grupo") });
  const removeMember = trpc.social.removeGroupMember.useMutation({ onSuccess: () => { void groups.refetch(); setToast("Membro removido do grupo"); }, onError: () => setToast("Apenas o criador pode remover membros") });

  useEffect(() => {
    if (active && ((active.type === "direct" && accepted.some((friendship) => friendship.userId === active.id)) || (active.type === "group" && groups.data?.some((group) => group.id === active.id)))) return;
    const first = accepted[0];
    const firstGroup = groups.data?.[0];
    setActive(first ? { type: "direct", id: first.userId } : firstGroup ? { type: "group", id: firstGroup.id } : null);
  }, [accepted, groups.data, active]);

  useEffect(() => {
    if (active?.type === "direct") markRead.mutate({ friendId: active.id });
  }, [active, directMessages.data]);

  const conversationKey = active ? `${active.type}-${active.id}` : "";
  const currentMessages = active?.type === "group" ? groupMessages.data : directMessages.data;
  const conversationLoading = active?.type === "group" ? groupMessages.isFetching : directMessages.isFetching;
  const visibleMessages = [...(currentMessages || []), ...optimisticMessages.filter((message) => message.conversationKey === conversationKey)];
  const filteredMessages = useMemo(() => {
    const query = messageSearch.trim().toLocaleLowerCase("pt-PT");
    return query ? visibleMessages.filter((message) => message.body.toLocaleLowerCase("pt-PT").includes(query)) : visibleMessages;
  }, [messageSearch, visibleMessages]);

  const submit = () => {
    const body = prepareSocialMessage(draft);
    if (!active || !body || sendDirectMessage.isPending || sendGroupMessage.isPending) return;
    const optimistic: OptimisticMessage = { conversationKey, id: `optimistic-${Date.now()}`, body, createdAt: new Date().toISOString(), fromMe: true };
    setOptimisticMessages((current) => [...current, optimistic]);
    setDraft("");
    if (active.type === "direct") {
      sendDirectMessage.mutate({ recipientId: active.id, body }, {
        onSuccess: (created) => {
          setOptimisticMessages((current) => current.filter((message) => message.id !== optimistic.id));
          if (created) utils.social.messages.setData(directInput, (current) => appendUniqueMessage(current, created));
        },
        onError: () => {
          setOptimisticMessages((current) => current.filter((message) => message.id !== optimistic.id));
          setToast("Não foi possível enviar a mensagem");
        },
      });
    } else {
      sendGroupMessage.mutate({ groupId: active.id, body }, {
        onSuccess: (created) => {
          setOptimisticMessages((current) => current.filter((message) => message.id !== optimistic.id));
          if (created) utils.social.groupMessages.setData(groupInput, (current) => appendUniqueMessage(current, created));
        },
        onError: () => {
          setOptimisticMessages((current) => current.filter((message) => message.id !== optimistic.id));
          setToast("Não foi possível enviar a mensagem no grupo");
        },
      });
    }
  };

  const toggleGroupMember = (userId: number) => setGroupMembers((current) => current.includes(userId) ? current.filter((id) => id !== userId) : current.length < 3 ? [...current, userId] : current);
  const createNewGroup = () => { if (groupName.trim() && groupMembers.length > 0) createGroup.mutate({ name: groupName.trim(), avatar: groupAvatar.trim().slice(0, 3) || "GR", memberIds: groupMembers }); };

  return <AppShell title="Mensagens">
    <section className="page messages-page">
      <PageIntro index="07" label="MENSAGENS" description="Mantém o contacto com quem partilha o teu ritmo de evolução." />
      <div className="messages-page-header"><div><span className="eyebrow">PLAYERBOOST / CONVERSAS</span><h2>Fala com a tua equipa.<br /><em>Treina acompanhado.</em></h2></div><span className="mono-tag">{accepted.length + (groups.data?.length || 0)} CONVERSAS</span></div>
      {accepted.length === 0 && !groups.data?.length ? <div className="panel messages-page-empty"><span className="eyebrow">SEM CONVERSAS</span><h3>Ainda não tens amigos aceites.</h3><p>Vai à área Social, procura o teu amigo e aceita o pedido para começares a conversar.</p><a href="/social" className="primary-button">Ir para Social <span>↗</span></a></div> : <div className="messages-workspace"><aside className="panel conversation-list"><div className="panel-heading"><div><span className="eyebrow">CONTACTOS</span><h3>As tuas conversas</h3></div><button className="small-action" onClick={() => setShowGroupForm((current) => !current)}>{showGroupForm ? "Fechar" : "+ Grupo"}</button></div>{showGroupForm && <div className="group-form"><span className="eyebrow">NOVO GRUPO · MÁX. 4 ELEMENTOS</span><input value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="Nome do grupo" maxLength={80} aria-label="Nome do grupo" /><input value={groupAvatar} onChange={(event) => setGroupAvatar(event.target.value.toUpperCase().slice(0, 3))} placeholder="Avatar" maxLength={3} aria-label="Avatar do grupo" /><small>Tu + até 3 amigos aceites</small>{accepted.map((friendship) => <label key={friendship.userId} className="group-member-option"><input type="checkbox" checked={groupMembers.includes(friendship.userId)} onChange={() => toggleGroupMember(friendship.userId)} /><span>{friendship.displayName}</span></label>)}<button className="complete-button" onClick={createNewGroup} disabled={!groupName.trim() || groupMembers.length === 0 || createGroup.isPending}>{createGroup.isPending ? "A criar…" : "Criar grupo →"}</button></div>}{accepted.map((friendship) => <button key={`direct-${friendship.userId}`} className={active?.type === "direct" && active.id === friendship.userId ? "conversation-item active" : "conversation-item"} onClick={() => { setActive({ type: "direct", id: friendship.userId }); setMessageSearch(""); }}><span className="post-avatar small">{friendship.displayName.slice(0, 2).toUpperCase()}</span><span><strong>{friendship.displayName}</strong><small>{formatLastActive(friendship.lastActiveAt)}</small></span></button>)}{groups.data?.map((group) => <button key={`group-${group.id}`} className={active?.type === "group" && active.id === group.id ? "conversation-item active" : "conversation-item"} onClick={() => { setActive({ type: "group", id: group.id }); setMessageSearch(""); }}><span className="post-avatar small">{group.avatar}</span><span><strong>{group.name}</strong><small>{group.memberIds.length} elementos</small></span></button>)}</aside><section className="panel conversation-view">{active && (activeFriend || activeGroup) ? <><div className="conversation-header"><div><span className="eyebrow">{active.type === "group" ? "GRUPO PRIVADO" : "CONVERSA PRIVADA"}</span><h3>{active.type === "group" ? activeGroup?.name : activeFriend?.displayName}</h3><small>{active.type === "group" ? `${activeGroup?.memberIds.length} elementos · máximo 4` : formatLastActive(activeFriend?.lastActiveAt)}</small>{active.type === "group" && activeGroup && <div className="group-members-list">{activeGroup.members.map((member) => <span key={member.userId} className="group-member-chip">{member.displayName}{activeGroup.ownerId === user?.id && member.userId !== user?.id && <button onClick={() => removeMember.mutate({ groupId: activeGroup.id, memberId: member.userId })} aria-label={`Remover ${member.displayName}`}>×</button>}</span>)}</div>}</div><span className="mono-tag">{active.type === "group" ? "GRUPO" : "AMIGO"}</span></div><div className="message-search-row"><input className="message-search" value={messageSearch} onChange={(event) => setMessageSearch(event.target.value)} placeholder="Pesquisar nesta conversa…" aria-label="Pesquisar nesta conversa" />{messageSearch && <span>{filteredMessages.length} resultado{filteredMessages.length === 1 ? "" : "s"}</span>}</div><div className="conversation-messages">{conversationLoading && visibleMessages.length === 0 ? <span className="messages-status">A carregar conversa…</span> : filteredMessages.length ? filteredMessages.map((message) => { const delivery = getMessageDeliveryLabel(message); return <div key={message.id} className={message.fromMe ? "message-bubble mine" : "message-bubble"}><p>{message.body}</p><small>{new Date(message.createdAt).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}{delivery && <> · {delivery}</>}</small></div>; }) : visibleMessages.length ? <span className="messages-status">Sem mensagens para esta pesquisa.</span> : <span className="messages-status">Ainda não há mensagens. Envia a primeira.</span>}</div><div className="message-compose"><input value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") submit(); }} placeholder={`Escrever para ${active.type === "group" ? activeGroup?.name : activeFriend?.displayName}...`} maxLength={500} aria-label="Escrever mensagem" /><button className="complete-button" onClick={submit} disabled={!draft.trim() || sendDirectMessage.isPending || sendGroupMessage.isPending}>{sendDirectMessage.isPending || sendGroupMessage.isPending ? "A enviar…" : "Enviar →"}</button></div></> : <span className="messages-status">Escolhe uma conversa.</span>}</section></div>}
    </section>
  </AppShell>;
}
