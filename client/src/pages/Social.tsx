import { useEffect, useMemo, useState } from "react";
import { AppShell, PageIntro } from "@/components/AppShell";
import { usePlayer } from "@/contexts/PlayerContext";
import { canCreateChallenge, challengeParticipantLabel, getChallengeProgressPercent, toggleChallengeInvite } from "@/lib/challenge-data";
import { executionLevels, positionLabels, skillLabels, type ExecutionLevel, type PositionKey, type SkillKey } from "@/lib/player-data";
import { createSocialPost, filterSocialPosts, formatLastActive, prepareSocialMessage, searchFriends, seedPosts, toggleSocialLike, type SocialPost } from "@/lib/social-data";
import { trpc } from "@/lib/trpc";

const leaderboard = [
  ["Inês Costa", "defesa", 760],
  ["Mateo Silva", "avancado", 685],
  ["Rui Martins", "guarda-redes", 590],
  ["Lara Pires", "medio", 525],
] as const;

function loadPosts() {
  try {
    const stored = localStorage.getItem("playerboost-social-posts");
    if (!stored) return seedPosts;
    const saved = JSON.parse(stored) as SocialPost[];
    const missingFeatured = seedPosts.filter((post) => ["Cristiano Ronaldo", "Lionel Messi"].includes(post.author) && !saved.some((savedPost) => savedPost.author === post.author));
    return [...saved, ...missingFeatured];
  } catch { return seedPosts; }
}

export default function Social() {
  const { name, position, xp, level, loggedIn, setToast } = usePlayer();
  const [posts, setPosts] = useState<SocialPost[]>(loadPosts);
  const [draft, setDraft] = useState("");
  const [filter, setFilter] = useState("TODOS");
  const [following, setFollowing] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("playerboost-following") || "[]") as string[]; } catch { return []; }
  });
  const [showComposer, setShowComposer] = useState(false);
  const [friendSearch, setFriendSearch] = useState("");
  const [friends, setFriends] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("playerboost-friends") || "[]") as string[]; } catch { return []; }
  });
  const [pendingFriends, setPendingFriends] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("playerboost-friend-requests") || "[]") as string[]; } catch { return []; }
  });
  const [activeFriendId, setActiveFriendId] = useState<number | null>(null);
  const [messageDraft, setMessageDraft] = useState("");
  const [optimisticSocialMessages, setOptimisticSocialMessages] = useState<{ id: string; body: string; createdAt: string; fromMe: true }[]>([]);
  const [challengeTitleDraft, setChallengeTitleDraft] = useState("");
  const [challengeSkillDraft, setChallengeSkillDraft] = useState<SkillKey>("drible");
  const [challengeLevelDraft, setChallengeLevelDraft] = useState<ExecutionLevel>("Básico");
  const [challengeVisibilityDraft, setChallengeVisibilityDraft] = useState<"public" | "private">("private");
  const [challengeTargetDraft, setChallengeTargetDraft] = useState("3");
  const [challengeUnitDraft, setChallengeUnitDraft] = useState("sessões");
  const [challengeFriendIds, setChallengeFriendIds] = useState<number[]>([]);
  const [challengeProgressDrafts, setChallengeProgressDrafts] = useState<Record<number, string>>({});
  const [showChallengeForm, setShowChallengeForm] = useState(false);
  const searchInput = useMemo(() => ({ query: friendSearch.trim() }), [friendSearch]);
  const remoteSearch = trpc.social.searchUsers.useQuery(searchInput, { enabled: loggedIn && searchInput.query.length > 0, retry: false });
  const remoteFriendships = trpc.social.friendships.useQuery(undefined, { enabled: loggedIn, retry: false });
  const messageInput = useMemo(() => ({ friendId: activeFriendId || 0 }), [activeFriendId]);
  const messagesQuery = trpc.social.messages.useQuery(messageInput, { enabled: loggedIn && activeFriendId !== null, retry: false });
  const challengesQuery = trpc.social.challenges.useQuery(undefined, { enabled: loggedIn, retry: false, refetchInterval: 30_000 });
  const utils = trpc.useUtils();
  const sendRemoteRequest = trpc.social.sendFriendRequest.useMutation({ onSuccess: () => { void remoteFriendships.refetch(); setToast("Pedido de amizade enviado"); }, onError: () => setToast("Não foi possível enviar o pedido agora") });
  const respondRemoteRequest = trpc.social.respondFriendRequest.useMutation({ onSuccess: () => { void remoteFriendships.refetch(); setToast("Pedido atualizado"); }, onError: () => setToast("Não foi possível atualizar o pedido") });
  const sendMessage = trpc.social.sendMessage.useMutation({ onSuccess: () => { setOptimisticSocialMessages((current) => current.slice(0, -1)); void messagesQuery.refetch(); }, onError: () => { setOptimisticSocialMessages([]); setToast("Só podes enviar mensagens a amigos aceites"); } });
  const markRead = trpc.social.markMessagesRead.useMutation({ onSuccess: () => { void utils.social.unreadCount.invalidate(); } });
  const createChallenge = trpc.social.createChallenge.useMutation({ onSuccess: () => { void challengesQuery.refetch(); setChallengeTitleDraft(""); setChallengeSkillDraft("drible"); setChallengeLevelDraft("Básico"); setChallengeVisibilityDraft("private"); setChallengeTargetDraft("3"); setChallengeUnitDraft("sessões"); setChallengeFriendIds([]); setShowChallengeForm(false); setToast("Desafio semanal criado"); }, onError: () => setToast("Preenche o desafio e, se for privado, escolhe pelo menos um amigo") });
  const respondChallenge = trpc.social.respondChallenge.useMutation({ onSuccess: () => { void challengesQuery.refetch(); setToast("Resposta ao desafio atualizada"); }, onError: () => setToast("Não foi possível responder ao desafio") });
  const joinChallenge = trpc.social.joinChallenge.useMutation({ onSuccess: () => { void challengesQuery.refetch(); setToast("Entraste no desafio público"); }, onError: () => setToast("Não foi possível entrar neste desafio") });
  const updateChallengeProgress = trpc.social.updateChallengeProgress.useMutation({ onSuccess: (result) => { void challengesQuery.refetch(); setToast(result?.completed ? "Desafio concluído" : "Progresso do desafio atualizado"); }, onError: () => setToast("Não foi possível guardar o progresso") });

  const savePosts = (next: SocialPost[]) => {
    setPosts(next);
    localStorage.setItem("playerboost-social-posts", JSON.stringify(next));
  };

  const visiblePosts = useMemo(() => filterSocialPosts(posts, filter), [filter, posts]);
  const friendResults = useMemo(() => remoteSearch.data?.map((friend) => ({ name: friend.displayName, position: friend.position as PositionKey, xp: friend.xp, userId: friend.userId })) || searchFriends(friendSearch, name).map((friend) => ({ ...friend, userId: undefined })), [friendSearch, name, remoteSearch.data]);
  const remoteAccepted = useMemo(() => remoteFriendships.data?.filter((friendship) => friendship.status === "accepted") || [], [remoteFriendships.data]);
  const remoteIncoming = useMemo(() => remoteFriendships.data?.filter((friendship) => friendship.status === "pending" && friendship.isIncoming) || [], [remoteFriendships.data]);
  const remoteOutgoing = useMemo(() => remoteFriendships.data?.filter((friendship) => friendship.status === "pending" && !friendship.isIncoming) || [], [remoteFriendships.data]);
  const remoteFriendNames = remoteAccepted.map((friendship) => friendship.displayName);
  const activeFriend = remoteAccepted.find((friendship) => friendship.userId === activeFriendId);

  useEffect(() => {
    if (activeFriendId && remoteAccepted.some((friendship) => friendship.userId === activeFriendId)) return;
    setActiveFriendId(remoteAccepted[0]?.userId || null);
  }, [activeFriendId, remoteAccepted]);

  useEffect(() => {
    if (activeFriendId) markRead.mutate({ friendId: activeFriendId });
  }, [activeFriendId]);

  const publish = () => {
    const body = draft.trim();
    if (!body) return;
    const next = createSocialPost(name, position, body);
    savePosts([next, ...posts]);
    setDraft("");
    setShowComposer(false);
    setToast("Publicação partilhada com a comunidade");
  };

  const toggleLike = (id: string) => savePosts(toggleSocialLike(posts, id));
  const toggleFollow = (author: string) => setFollowing((current) => {
    const next = current.includes(author) ? current.filter((item) => item !== author) : [...current, author];
    localStorage.setItem("playerboost-following", JSON.stringify(next));
    return next;
  });
  const challengeList = useMemo(() => challengesQuery.data || [], [challengesQuery.data]);
  const toggleChallengeFriend = (userId: number) => setChallengeFriendIds((current) => toggleChallengeInvite(current, userId));
  const submitChallenge = () => {
    const title = challengeTitleDraft.trim();
    const target = Number(challengeTargetDraft);
    if (!canCreateChallenge(title, target, challengeFriendIds, challengeVisibilityDraft) || createChallenge.isPending) return;
    createChallenge.mutate({ title, skill: challengeSkillDraft, executionLevel: challengeLevelDraft, visibility: challengeVisibilityDraft, target, unit: challengeUnitDraft, friendIds: challengeFriendIds });
  };
  const saveChallengeProgress = (participantId: number, currentProgress: number) => {
    const draft = challengeProgressDrafts[participantId];
    const progress = draft === undefined ? currentProgress : Number(draft);
    if (!Number.isInteger(progress) || progress < 0) return;
    updateChallengeProgress.mutate({ participantId, progress });
  };
  const updateFriends = (next: string[]) => { setFriends(next); localStorage.setItem("playerboost-friends", JSON.stringify(next)); };
  const updatePendingFriends = (next: string[]) => { setPendingFriends(next); localStorage.setItem("playerboost-friend-requests", JSON.stringify(next)); };
  const sendFriendRequest = (friendName: string) => {
    if (friends.includes(friendName)) return;
    updatePendingFriends([...pendingFriends, friendName]);
    setToast(`Pedido enviado a ${friendName}`);
  };
  const addFriend = (friend: { name: string; userId?: number }) => {
    if (friend.userId) {
      sendRemoteRequest.mutate({ recipientId: friend.userId });
      return;
    }
    sendFriendRequest(friend.name);
  };
  const submitMessage = () => {
    const body = prepareSocialMessage(messageDraft);
    if (!activeFriendId || !body || sendMessage.isPending) return;
    setOptimisticSocialMessages((current) => [...current, { id: `optimistic-${Date.now()}`, body, createdAt: new Date().toISOString(), fromMe: true }]);
    setMessageDraft("");
    sendMessage.mutate({ recipientId: activeFriendId, body });
  };
  const sharePost = async (post: SocialPost) => {
    const shareUrl = `${window.location.origin}/social?post=${encodeURIComponent(post.id)}`;
    const shareData = { title: `PlayerBoost · ${post.author}`, text: post.body, url: shareUrl };
    try {
      if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard) { await navigator.clipboard.writeText(`${post.body}\n${shareUrl}`); setToast("Ligação copiada para partilhar"); }
      else setToast("Copia a ligação da página para partilhar");
    } catch { setToast("Partilha cancelada"); }
  };

  return <AppShell title="Social">
    <section className="page social-page">
      <PageIntro index="06" label="COMUNIDADE" description="Partilha o trabalho, encontra consistência e aprende com outros jogadores." />
      <div className="social-hero">
        <div><span className="eyebrow">PLAYERBOOST / SOCIAL</span><h2>O teu trabalho.<br /><em>A nossa comunidade.</em></h2><p>Um espaço para registar pequenas vitórias, trocar ideias e manter o ritmo sem perder o foco no desenvolvimento.</p></div>
        <div className="social-identity"><span className="social-avatar">{(name.trim() || "PB").slice(0, 2).toUpperCase()}</span><strong>{name.trim() || "Jogador"}</strong><small>NÍVEL {level} · {xp} XP</small><button className="primary-button" onClick={() => setShowComposer((current) => !current)}>{showComposer ? "Fechar" : "Nova publicação"}<span>↗</span></button></div>
      </div>
      <div className="social-layout">
        <main className="social-feed">
          <div className="panel messages-panel"><div className="panel-heading"><div><span className="eyebrow">MENSAGENS PRIVADAS</span><h3>{activeFriend ? `Conversa com ${activeFriend.displayName}` : "Fala com os teus amigos"}</h3></div>{activeFriend && <span className="mono-tag">{formatLastActive(activeFriend.lastActiveAt)}</span>}</div>{remoteAccepted.length === 0 ? <div className="messages-empty"><p>Aceita um pedido de amizade para poderes enviar mensagens privadas.</p><span>As mensagens só ficam disponíveis entre amigos aceites.</span></div> : <><div className="message-friend-tabs">{remoteAccepted.map((friendship) => <button key={friendship.userId} className={activeFriendId === friendship.userId ? "message-friend-tab active" : "message-friend-tab"} onClick={() => setActiveFriendId(friendship.userId)}><span className="post-avatar small">{friendship.displayName.slice(0, 2).toUpperCase()}</span>{friendship.displayName}</button>)}</div><div className="message-list">{messagesQuery.isFetching && optimisticSocialMessages.length === 0 ? <span className="messages-status">A carregar conversa…</span> : [...(messagesQuery.data || []), ...optimisticSocialMessages].length ? [...(messagesQuery.data || []), ...optimisticSocialMessages].map((message) => <div key={message.id} className={message.fromMe ? "message-bubble mine" : "message-bubble"}><p>{message.body}</p><small>{new Date(message.createdAt).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })}</small></div>) : <span className="messages-status">Ainda não há mensagens. Envia a primeira.</span>}</div><div className="message-compose"><input value={messageDraft} onChange={(event) => setMessageDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") submitMessage(); }} placeholder={activeFriend ? `Escrever para ${activeFriend.displayName}...` : "Escolhe um amigo..."} maxLength={500} disabled={!activeFriend} aria-label="Escrever mensagem privada" /><button className="complete-button" onClick={submitMessage} disabled={!activeFriend || !messageDraft.trim() || sendMessage.isPending}>{sendMessage.isPending ? "A enviar…" : "Enviar →"}</button></div></>}</div>
          {showComposer && <div className="panel composer"><span className="eyebrow">PARTILHAR PROGRESSO</span><textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="O que treinaste hoje?" maxLength={240} aria-label="Texto da publicação" /><div className="composer-footer"><span>{draft.length}/240 · visível para a comunidade PlayerBoost</span><button className="complete-button" onClick={publish}>Publicar →</button></div></div>}
          <div className="feed-toolbar"><div><span className="eyebrow">FEED DA COMUNIDADE</span><h3>Em movimento</h3></div><div className="filter-row">{["TODOS", "TREINO", "PROGRESSO", "DESAFIO", "REFLEXÃO"].map((item) => <button key={item} className={filter === item ? "filter-button active" : "filter-button"} onClick={() => setFilter(item)}>{item}</button>)}</div></div>
          {visiblePosts.map((post) => <article className="social-post" key={post.id}><div className="post-avatar">{post.author.slice(0, 2).toUpperCase()}</div><div className="post-content"><div className="post-meta"><div><strong>{post.author}</strong><span>{positionLabels[post.position]} · {post.time}</span></div><button className={following.includes(post.author) ? "follow-button following" : "follow-button"} onClick={() => toggleFollow(post.author)}>{following.includes(post.author) ? "A seguir" : "Seguir"}</button></div><p>{post.body}</p><div className="post-bottom"><span className="mono-tag">{post.tag}</span>{post.xp > 0 && <span className="post-xp">+{post.xp} XP</span>}<button className={post.liked ? "like-button liked" : "like-button"} onClick={() => toggleLike(post.id)} aria-label={`Gostar da publicação de ${post.author}`}>♡ {post.likes}</button><button className="share-button" onClick={() => void sharePost(post)} aria-label={`Partilhar publicação de ${post.author}`}>↗ Partilhar</button></div></div></article>)}
        </main>
        <aside className="social-aside">
          <div className="panel friends-panel"><div className="panel-heading"><div><span className="eyebrow">LIGAÇÕES</span><h3>Adicionar amigos</h3></div><span className="mono-tag">{remoteAccepted.length + friends.length} AMIGOS</span></div><p className="friends-help">Procura pelo nome que o teu amigo colocou no perfil e envia um pedido.</p><input className="friend-search" value={friendSearch} onChange={(event) => setFriendSearch(event.target.value)} placeholder="Pesquisar jogador..." aria-label="Pesquisar jogador" />{friendSearch && <div className="friend-results">{remoteSearch.isFetching && <span className="friends-empty">A procurar contas…</span>}{!remoteSearch.isFetching && (friendResults.length ? friendResults.map((friend) => <div className="friend-row" key={friend.userId || friend.name}><span className="post-avatar small">{friend.name.slice(0, 2).toUpperCase()}</span><div><strong>{friend.name}</strong><small>{positionLabels[friend.position]} · {friend.xp} XP</small></div><button className="friend-action" disabled={remoteFriendNames.includes(friend.name) || friends.includes(friend.name) || pendingFriends.includes(friend.name) || remoteOutgoing.some((request) => request.displayName === friend.name)} onClick={() => addFriend(friend)}>{remoteFriendNames.includes(friend.name) || friends.includes(friend.name) ? "Amigo" : pendingFriends.includes(friend.name) || remoteOutgoing.some((request) => request.displayName === friend.name) ? "Enviado" : "Adicionar"}</button></div>) : <span className="friends-empty">Nenhuma conta encontrada. Confirma o nome do perfil do teu amigo.</span>)}</div>}{remoteIncoming.length > 0 && <div className="friend-requests"><span className="eyebrow">PEDIDOS RECEBIDOS</span>{remoteIncoming.map((request) => <div className="request-row" key={request.id}><div><strong>{request.displayName}</strong><small>quer adicionar-te</small></div><div><button className="friend-action" onClick={() => respondRemoteRequest.mutate({ friendshipId: request.id, status: "accepted" })}>Aceitar</button><button className="request-decline" onClick={() => respondRemoteRequest.mutate({ friendshipId: request.id, status: "declined" })}>×</button></div></div>)}</div>}{(remoteFriendNames.length > 0 || friends.length > 0) && <div className="friends-list"><span className="eyebrow">OS TEUS AMIGOS</span>{[...remoteFriendNames, ...friends].map((friendName) => <span key={friendName} className="friend-chip">{friendName} {friends.includes(friendName) && <button onClick={() => updateFriends(friends.filter((item) => item !== friendName))} aria-label={`Remover ${friendName}`}>×</button>}</span>)}</div>}</div>
          <div className="panel ranking-panel"><div className="panel-heading"><div><span className="eyebrow">RANKING SEMANAL</span><h3>Em destaque</h3></div><span className="mono-tag">XP</span></div><div className="ranking-list">{leaderboard.map(([player, playerPosition, points], index) => <div className="ranking-row" key={player}><span className="ranking-number">0{index + 1}</span><span className="post-avatar small">{player.slice(0, 2).toUpperCase()}</span><div><strong>{player}</strong><small>{positionLabels[playerPosition as PositionKey]}</small></div><b>{points}</b></div>)}</div><button className="outline-button" onClick={() => setToast("O ranking completo estará disponível em breve")}>Ver ranking completo →</button></div>
          <div className="panel challenge-panel"><div className="challenge-heading"><div><span className="eyebrow">DESAFIOS ENTRE AMIGOS</span><h3>Treina em conjunto</h3></div><button className="challenge-edit" onClick={() => setShowChallengeForm((current) => !current)}>{showChallengeForm ? "Fechar" : "Criar desafio"}</button></div>{showChallengeForm && <div className="challenge-form challenge-form-expanded"><input value={challengeTitleDraft} onChange={(event) => setChallengeTitleDraft(event.target.value)} placeholder="Ex.: 3 sessões de finalização" maxLength={120} aria-label="Título do desafio semanal" /><div className="challenge-target-fields"><select value={challengeSkillDraft} onChange={(event) => setChallengeSkillDraft(event.target.value as SkillKey)} aria-label="Habilidade do desafio">{(Object.keys(skillLabels) as SkillKey[]).map((skill) => <option key={skill} value={skill}>{skillLabels[skill]}</option>)}</select><select value={challengeLevelDraft} onChange={(event) => setChallengeLevelDraft(event.target.value as ExecutionLevel)} aria-label="Nível de execução do desafio">{executionLevels.map((levelOption) => <option key={levelOption} value={levelOption}>{levelOption}</option>)}</select><select value={challengeVisibilityDraft} onChange={(event) => setChallengeVisibilityDraft(event.target.value as "public" | "private")} aria-label="Visibilidade do desafio"><option value="private">Privado · só convidados</option><option value="public">Público · comunidade</option></select></div><div className="challenge-target-fields"><input type="number" min="1" max="1000" value={challengeTargetDraft} onChange={(event) => setChallengeTargetDraft(event.target.value)} aria-label="Meta do desafio" /><input value={challengeUnitDraft} onChange={(event) => setChallengeUnitDraft(event.target.value)} placeholder="unidade" maxLength={24} aria-label="Unidade do desafio" /></div><span className="challenge-form-label">CONVIDAR AMIGOS ACEITES</span><div className="challenge-friend-picker">{remoteAccepted.length ? remoteAccepted.map((friendship) => <label key={friendship.userId} className={challengeFriendIds.includes(friendship.userId) ? "challenge-friend-option selected" : "challenge-friend-option"}><input type="checkbox" checked={challengeFriendIds.includes(friendship.userId)} onChange={() => toggleChallengeFriend(friendship.userId)} /><span className="post-avatar small">{friendship.displayName.slice(0, 2).toUpperCase()}</span><strong>{friendship.displayName}</strong></label>) : <span className="challenge-muted">Aceita primeiro um pedido de amizade para poderes convidar alguém.</span>}</div><button className="complete-button" onClick={submitChallenge} disabled={!canCreateChallenge(challengeTitleDraft, Number(challengeTargetDraft), challengeFriendIds, challengeVisibilityDraft) || createChallenge.isPending}>{createChallenge.isPending ? "A enviar…" : "Enviar desafio →"}</button></div>}{challengesQuery.isLoading ? <div className="challenge-empty">A carregar os teus desafios…</div> : challengeList.length ? <div className="challenge-list">{challengeList.slice(0, 3).map((challengeItem) => { const me = challengeItem.participants.find((participant) => participant.isMe); const percent = me ? getChallengeProgressPercent(me.progress, challengeItem.target) : 0; return <article className="challenge-card" key={challengeItem.id}><div className="challenge-card-meta"><span className="mono-tag">{challengeItem.visibility === "public" ? "PÚBLICO" : "PRIVADO"} · 7 DIAS · TERMINA {new Date(challengeItem.endsAt).toLocaleDateString("pt-PT", { day: "2-digit", month: "short" }).toUpperCase()}</span><span className="challenge-status">{me ? challengeParticipantLabel(me.status, true).toUpperCase() : "ATIVO"}</span></div><h4>{challengeItem.title}</h4><p>Por {challengeItem.creatorName} · {skillLabels[challengeItem.skill as SkillKey]} · {challengeItem.executionLevel} · meta de {challengeItem.target} {challengeItem.unit}.</p>{me?.status === "invited" ? <div className="challenge-invite-actions"><button className="complete-button" onClick={() => respondChallenge.mutate({ participantId: me.id, status: "accepted" })}>Aceitar desafio</button><button className="challenge-training" onClick={() => respondChallenge.mutate({ participantId: me.id, status: "declined" })}>Recusar</button></div> : !me && challengeItem.visibility === "public" ? <button className="complete-button" onClick={() => joinChallenge.mutate({ challengeId: challengeItem.id })} disabled={joinChallenge.isPending}>Participar no desafio →</button> : <><div className="challenge-progress"><span><b>{percent}%</b> do teu objetivo</span><i><b style={{ width: `${percent}%` }} /></i></div>{me && (me.status === "accepted" || me.status === "completed") && <div className="challenge-progress-edit"><input type="number" min="0" max={challengeItem.target} value={challengeProgressDrafts[me.id] ?? String(me.progress)} onChange={(event) => setChallengeProgressDrafts((current) => ({ ...current, [me.id]: event.target.value }))} aria-label={`Progresso em ${challengeItem.title}`} /><span>/ {challengeItem.target} {challengeItem.unit}</span><button className="small-action" onClick={() => saveChallengeProgress(me.id, me.progress)} disabled={updateChallengeProgress.isPending}>Guardar</button></div>}<div className="challenge-ranking"><span className="eyebrow">RANKING · PROGRESSO DA META</span>{challengeItem.participants.filter((participant) => participant.status !== "declined").sort((a, b) => b.progress - a.progress).map((participant, rank) => <div className="challenge-ranking-row" key={participant.id}><b>{rank + 1}.</b><span>{participant.displayName}{participant.isMe ? " · tu" : ""}</span><em>{participant.status === "invited" ? "convite" : `${getChallengeProgressPercent(participant.progress, challengeItem.target)}% · ${participant.progress}/${challengeItem.target}`}</em></div>)}</div></>}</article> })}</div> : <div className="challenge-empty"><strong>Ainda não tens desafios.</strong><span>Cria uma meta semanal e convida os teus amigos aceites.</span></div>}</div>
          <div className="social-note"><span>“</span><p>A consistência cresce quando deixa de ser solitária.</p><small>PLAYERBOOST / COMUNIDADE</small></div>
        </aside>
      </div>
    </section>
  </AppShell>;
}
