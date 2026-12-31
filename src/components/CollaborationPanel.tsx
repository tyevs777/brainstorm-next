"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/lib/supabase";

interface CommentRow {
  id: string;
  storm_id: string;
  user_id: string;
  body: string;
  created_at: string;
  updated_at: string;
}

interface RevisionRow {
  id: string;
  storm_id: string;
  title: string;
  created_at: string;
}

interface InvitationRow {
  id: string;
  invited_email: string;
  role: "editor" | "viewer";
  accepted_at: string | null;
  expires_at: string;
}

interface Props {
  stormId: string;
  onClose: () => void;
}

export default function CollaborationPanel({ stormId, onClose }: Props) {
  const [tab, setTab] = useState<"comments" | "revisions">("comments");
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [revisions, setRevisions] = useState<RevisionRow[]>([]);
  const [body, setBody] = useState("");
  const [userId, setUserId] = useState("");
  const [invitations, setInvitations] = useState<InvitationRow[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"editor" | "viewer">("editor");
  const [presenceCount, setPresenceCount] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let disposed = false;

    async function load() {
      setLoading(true);
      setError("");
      const { data: auth } = await supabase.auth.getUser();
      if (auth.user) setUserId(auth.user.id);

      const [commentResult, revisionResult, invitationResult] = await Promise.all([
        supabase
          .from("brainstorm_comments")
          .select("id,storm_id,user_id,body,created_at,updated_at")
          .eq("storm_id", stormId)
          .order("created_at", { ascending: true }),
        supabase
          .from("brainstorm_revisions")
          .select("id,storm_id,title,created_at")
          .eq("storm_id", stormId)
          .order("created_at", { ascending: false }),
        supabase
          .from("brainstorm_invitations")
          .select("id,invited_email,role,accepted_at,expires_at")
          .eq("storm_id", stormId)
          .order("created_at", { ascending: false }),
      ]);

      if (disposed) return;
      if (commentResult.error) setError("Unable to load comments.");
      else setComments(commentResult.data ?? []);
      if (!revisionResult.error) setRevisions(revisionResult.data ?? []);
      if (!invitationResult.error) setInvitations(invitationResult.data ?? []);
      setLoading(false);

      channel = supabase.channel(`brainstorm:${stormId}`, {
        config: { presence: { key: auth.user?.id ?? "anonymous" } },
      });
      channel
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "brainstorm_comments",
            filter: `storm_id=eq.${stormId}`,
          },
          (payload) => {
            if (payload.eventType === "DELETE") {
              setComments((current) =>
                current.filter((comment) => comment.id !== payload.old.id)
              );
            } else {
              const row = payload.new as CommentRow;
              setComments((current) => {
                const existing = current.findIndex((comment) => comment.id === row.id);
                if (existing >= 0) {
                  return current.map((comment) => (comment.id === row.id ? row : comment));
                }
                return [...current, row].sort((left, right) =>
                  left.created_at.localeCompare(right.created_at)
                );
              });
            }
          }
        )
        .on("presence", { event: "sync" }, () => {
          setPresenceCount(Object.keys(channel?.presenceState() ?? {}).length);
        })
        .subscribe(async (status) => {
          if (status === "SUBSCRIBED" && auth.user) {
            await channel?.track({ userId: auth.user.id, joinedAt: new Date().toISOString() });
          }
        });
    }

    load();
    return () => {
      disposed = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [stormId]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [comments]);

  async function addComment() {
    const text = body.trim();
    if (!text) return;
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setError("Sign in to add a comment.");
      return;
    }
    const { error: insertError } = await supabase
      .from("brainstorm_comments")
      .insert({ storm_id: stormId, user_id: auth.user.id, body: text });
    if (insertError) {
      setError("Unable to add the comment.");
      return;
    }
    setBody("");
  }

  async function deleteComment(commentId: string) {
    const { error: deleteError } = await supabase
      .from("brainstorm_comments")
      .delete()
      .eq("id", commentId);
    if (deleteError) setError("Unable to delete the comment.");
  }

  async function createInvitation() {
    const email = inviteEmail.trim();
    if (!email) return;
    const response = await fetch("/api/invitations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stormId, email, role: inviteRole }),
    });
    if (!response.ok) {
      setError("Unable to create the invitation.");
      return;
    }
    const invitation = await response.json();
    setInvitations((current) => [
      {
        id: invitation.id,
        invited_email: invitation.invited_email,
        role: invitation.role,
        accepted_at: null,
        expires_at: invitation.expires_at,
      },
      ...current,
    ]);
    setInviteEmail("");
  }

  return (
    <motion.aside
      initial={{ x: 420 }}
      animate={{ x: 0 }}
      exit={{ x: 420 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="fixed right-0 top-0 z-40 flex h-full w-full max-w-[420px] flex-col border-l border-[#1e1e3f] bg-[#0a0a18]/95 backdrop-blur-xl"
      aria-label="Collaboration"
    >
      <header className="flex min-h-16 items-center justify-between border-b border-[#1e1e3f] px-5">
        <div>
          <p className="text-xs text-[#8888aa]">
            {presenceCount} {presenceCount === 1 ? "person" : "people"} here
          </p>
          <h2 className="text-lg font-semibold text-white">Collaborate</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close collaboration"
          className="min-h-11 min-w-11 rounded-xl text-xl text-[#8888aa] hover:bg-white/5 hover:text-white"
        >
          ×
        </button>
      </header>

      <div className="grid grid-cols-2 gap-1 px-5 pt-4" role="tablist" aria-label="Collaboration views">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "comments"}
          onClick={() => setTab("comments")}
          className={`min-h-11 rounded-xl text-sm ${tab === "comments" ? "bg-[#7c6fff]/20 text-white" : "text-[#8888aa]"}`}
        >
          Comments
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "revisions"}
          onClick={() => setTab("revisions")}
          className={`min-h-11 rounded-xl text-sm ${tab === "revisions" ? "bg-[#7c6fff]/20 text-white" : "text-[#8888aa]"}`}
        >
          Revisions
        </button>
      </div>

      <div className="flex gap-2 px-5 pt-3">
        <input
          type="email"
          value={inviteEmail}
          onChange={(event) => setInviteEmail(event.target.value)}
          placeholder="Invite by email"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#2a2a4a] bg-[#11112a] px-3 text-sm text-[#e8e8ff]"
        />
        <select
          value={inviteRole}
          onChange={(event) => setInviteRole(event.target.value as "editor" | "viewer")}
          aria-label="Invitation role"
          className="min-h-11 rounded-xl border border-[#2a2a4a] bg-[#11112a] px-2 text-xs text-[#ccccee]"
        >
          <option value="editor">Editor</option>
          <option value="viewer">Viewer</option>
        </select>
        <button
          type="button"
          onClick={createInvitation}
          disabled={!inviteEmail.trim()}
          className="min-h-11 rounded-xl bg-[#7c6fff] px-3 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          Invite
        </button>
      </div>
      {invitations.length > 0 && (
        <div className="px-5 pt-3">
          {invitations.slice(0, 3).map((invitation) => (
            <p key={invitation.id} className="text-xs text-[#8888aa]">
              {invitation.invited_email} · {invitation.role} · {invitation.accepted_at ? "accepted" : "pending"}
            </p>
          ))}
        </div>
      )}

      {tab === "comments" ? (
        <>
          <div ref={listRef} className="flex-1 overflow-y-auto px-5 py-4">
            {loading ? (
              <p className="text-sm text-[#8888aa]">Loading comments…</p>
            ) : comments.length === 0 ? (
              <p className="mt-10 text-center text-sm text-[#8888aa]">No comments yet.</p>
            ) : (
              <div className="space-y-3">
                {comments.map((comment) => (
                  <article
                    key={comment.id}
                    className="rounded-xl border border-[#1e1e3f] bg-[#11112a] px-3 py-3"
                  >
                    <div className="mb-2 flex items-start justify-between gap-3">
                      <p className="text-xs text-[#8888aa]">
                        {comment.user_id === userId ? "You" : `User ${comment.user_id.slice(0, 8)}`}
                        {" · "}
                        {new Date(comment.created_at).toLocaleString()}
                      </p>
                      {comment.user_id === userId && (
                        <button
                          type="button"
                          onClick={() => deleteComment(comment.id)}
                          className="min-h-11 min-w-11 text-xs text-[#8888aa] hover:text-red-400"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                    <p className="text-sm leading-relaxed text-[#ccccee]">{comment.body}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
          {error && <p className="px-5 pb-2 text-xs text-red-400">{error}</p>}
          <div className="flex gap-2 border-t border-[#1e1e3f] px-5 py-4">
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              onKeyDown={(event) => {
                if ((event.ctrlKey || event.metaKey) && event.key === "Enter") addComment();
              }}
              maxLength={2000}
              rows={2}
              placeholder="Add a comment…"
              className="min-h-11 flex-1 resize-none rounded-xl border border-[#2a2a4a] bg-[#11112a] px-3 py-2 text-sm text-[#e8e8ff] outline-none"
            />
            <button
              type="button"
              onClick={addComment}
              disabled={!body.trim()}
              className="min-h-11 min-w-11 rounded-xl bg-[#7c6fff] px-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Send
            </button>
          </div>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {revisions.length === 0 ? (
            <p className="mt-10 text-center text-sm text-[#8888aa]">No saved revisions yet.</p>
          ) : (
            <div className="space-y-2">
              {revisions.map((revision) => (
                <article
                  key={revision.id}
                  className="rounded-xl border border-[#1e1e3f] bg-[#11112a] px-3 py-3"
                >
                  <p className="text-sm font-medium text-white">{revision.title}</p>
                  <p className="mt-1 text-xs text-[#8888aa]">
                    {new Date(revision.created_at).toLocaleString()}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </motion.aside>
  );
}
