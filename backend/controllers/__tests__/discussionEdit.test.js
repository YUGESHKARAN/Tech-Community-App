const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Discussion = require("../../models/communityDiscussions/discussionsSchema");
const DiscussionReply = require("../../models/communityDiscussions/discussionsReplySchema");
const CommunityMembership = require("../../models/communityMembershipSchema");
const { CommunityTag } = require("../../models/communityDiscussions/communityTagAndSettingsSchema");
const Community = require("../../models/communitySchema");
const { Author, Post } = require("../../models/blogAuthorSchema");
const Upvote = require("../../models/communityDiscussions/upvoteSchema");
const { DailyEventLog } = require("../../models/performanceTracker/performanceTrackerSchema");
const notificationQueuePath = require.resolve("../../services/notificationQueue");
require.cache[notificationQueuePath] = {
  id: notificationQueuePath,
  filename: notificationQueuePath,
  loaded: true,
  exports: {
    enqueueDiscussionNotification: () => {},
    notifyDiscussionReply: () => {},
    notifyDiscussionAnswer: () => {},
    notifyDiscussionAnswerUnmarked: () => {},
  },
};
const { updateDiscussion, deleteDiscussion, markSolved } = require("../discussions.Controller");

const id = () => new mongoose.Types.ObjectId().toString();
const lean = (value) => ({ lean: async () => value });

test("editing discussion fields validates scope, permissions, and solved state", async (t) => {
  const tenantId = "tenant";
  const communityId = id();
  const discussionId = id();
  const authorId = id();
  const tagId = id();
  const postId = id();
  let discussion = { authorId, category: "qa", isSolved: false, solvedReplyId: null, linkedPostId: null };
  let globalRole = "student";
  let validTags = 1;
  let post = true;
  let result = { _id: discussionId };
  let captured;
  t.mock.method(Discussion, "findOne", async () => discussion);
  t.mock.method(Author, "findOne", (filter) => {
    assert.equal(filter.tenantId, tenantId);
    return lean(globalRole ? { role: globalRole } : null);
  });
  t.mock.method(CommunityTag, "countDocuments", async (filter) => {
    assert.equal(filter.tenantId, tenantId);
    assert.equal(filter.communityId, communityId);
    return validTags;
  });
  t.mock.method(Community, "findOne", () => lean({ name: "Testing", slug: "testing" }));
  t.mock.method(Post, "exists", async (filter) => {
    assert.equal(filter.tenantId, tenantId);
    assert.deepEqual(filter.category.$in, ["Testing", "testing"]);
    return post;
  });
  t.mock.method(Discussion, "findOneAndUpdate", (filter, update) => {
    captured = { filter, update };
    return lean(result);
  });
  const invoke = async (body, user = authorId) => {
    const res = { statusCode: 0, status(code) { this.statusCode = code; return this; }, json(data) { this.data = data; return this; } };
    await updateDiscussion({ params: { communityId, discussionId }, user: { tenantId, authorId: user }, body }, res);
    return res;
  };

  let res = await invoke({ title: " Updated ", body: " Body ", category: "idea", tags: [tagId, tagId], linkedPostId: postId });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(captured.update.$set, { title: "Updated", body: "Body", category: "idea", tags: [tagId], linkedPostId: postId });
  assert.equal(captured.filter.tenantId, tenantId);
  assert.equal(captured.filter.communityId, communityId);
  assert.deepEqual(captured.filter.isSolved, { $ne: true });

  validTags = 0;
  res = await invoke({ tags: [], linkedPostId: null });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(captured.update.$set, { tags: [], linkedPostId: null });
  res = await invoke({ tags: [tagId] });
  assert.equal(res.statusCode, 400);
  res = await invoke({ tags: ["invalid"] });
  assert.equal(res.statusCode, 400);
  res = await invoke({ title: "  " });
  assert.equal(res.statusCode, 400);
  res = await invoke({ body: " " });
  assert.equal(res.statusCode, 400);
  res = await invoke({ category: "invalid" });
  assert.equal(res.statusCode, 400);
  post = false;
  res = await invoke({ linkedPostId: postId });
  assert.equal(res.statusCode, 400);
  discussion = { ...discussion, isSolved: true, solvedReplyId: id() };
  res = await invoke({ category: "idea" });
  assert.equal(res.statusCode, 409);
  res = await invoke({ body: "Allowed" });
  assert.equal(res.statusCode, 200);
  res = await invoke({ body: "Not authorised" }, id());
  assert.equal(res.statusCode, 403);
  globalRole = "coordinator";
  res = await invoke({ body: "Coordinator edit" }, id());
  assert.equal(res.statusCode, 403);
  globalRole = "director";
  res = await invoke({ body: "Director edit" }, id());
  assert.equal(res.statusCode, 403);
  globalRole = "admin";
  res = await invoke({ body: "Admin edit" }, id());
  assert.equal(res.statusCode, 200);
  discussion = { ...discussion, isSolved: false, solvedReplyId: null };
  result = null;
  res = await invoke({ category: "idea" });
  assert.equal(res.statusCode, 409);
});

test("only the discussion author or a same-tenant admin can delete", async (t) => {
  const tenantId = "tenant";
  const communityId = id();
  const discussionId = id();
  const authorId = id();
  let globalRole = "coordinator";
  let discussion = { authorId };
  let deleted = 0;
  const session = {
    withTransaction: async (callback) => callback(),
    endSession: async () => {},
  };
  t.mock.method(Discussion, "findOne", async (filter) => {
    assert.deepEqual(filter, { _id: discussionId, tenantId, communityId });
    return discussion;
  });
  t.mock.method(Author, "findOne", (filter) => {
    assert.equal(filter.tenantId, tenantId);
    return lean(globalRole ? { role: globalRole } : null);
  });
  t.mock.method(DiscussionReply, "find", () => lean([]));
  t.mock.method(mongoose, "startSession", async () => session);
  t.mock.method(Discussion, "deleteOne", async () => { deleted++; });
  t.mock.method(DiscussionReply, "deleteMany", async () => {});
  t.mock.method(Upvote, "deleteMany", async () => {});
  t.mock.method(DailyEventLog, "find", () => ({ session: () => lean([]) }));
  const invoke = async (user) => {
    const res = { statusCode: 0, status(code) { this.statusCode = code; return this; }, json(data) { this.data = data; return this; } };
    await deleteDiscussion({ params: { communityId, discussionId }, user: { tenantId, authorId: user } }, res);
    return res.statusCode;
  };

  assert.equal(await invoke(id()), 403);
  globalRole = "student";
  assert.equal(await invoke(id()), 403);
  globalRole = "director";
  assert.equal(await invoke(id()), 403);
  globalRole = null;
  assert.equal(await invoke(id()), 403);
  assert.equal(deleted, 0);
  assert.equal(await invoke(authorId), 200);
  globalRole = "admin";
  assert.equal(await invoke(id()), 200);
  assert.equal(deleted, 2);
  discussion = null;
  assert.equal(await invoke(id()), 404);
  assert.equal(deleted, 2);
});

test("an accepted answer cannot be marked on a non-Q&A discussion", async (t) => {
  const authorId = id();
  t.mock.method(Discussion, "findOne", async () => ({ authorId, category: "idea" }));
  t.mock.method(CommunityMembership, "findOne", () => lean(null));
  t.mock.method(DiscussionReply, "find", () => { throw new Error("should not query replies"); });
  const res = { statusCode: 0, status(code) { this.statusCode = code; return this; }, json(data) { this.data = data; return this; } };
  await markSolved({ params: { communityId: id(), discussionId: id() }, user: { tenantId: "tenant", authorId }, body: { solvedReplyId: id() } }, res);
  assert.equal(res.statusCode, 400);
});

test("marking and unmarking answers updates flags and guards category races", async (t) => {
  const authorId = id();
  const replyId = id();
  let solved = false;
  let updated = { isSolved: true, solvedReplyId: replyId };
  let filter;
  const flagUpdates = [];
  t.mock.method(Discussion, "findOne", async () => ({
    authorId, category: "qa", isSolved: solved, solvedReplyId: solved ? replyId : null,
  }));
  t.mock.method(CommunityMembership, "findOne", () => lean(null));
  t.mock.method(DiscussionReply, "find", () => lean(solved ? [{ _id: replyId, authorId }] : []));
  t.mock.method(DiscussionReply, "findOne", () => lean({ _id: replyId, authorId }));
  t.mock.method(Discussion, "findOneAndUpdate", (query) => {
    filter = query;
    return lean(updated);
  });
  t.mock.method(DiscussionReply, "updateMany", (...args) => { flagUpdates.push(args); return Promise.resolve(); });
  t.mock.method(DiscussionReply, "updateOne", (...args) => { flagUpdates.push(args); return Promise.resolve(); });
  t.mock.method(Author, "findOne", () => ({ select: () => lean(null) }));
  const invoke = async (value) => {
    const res = { statusCode: 0, status(code) { this.statusCode = code; return this; }, json(data) { this.data = data; return this; } };
    await markSolved({ params: { communityId: id(), discussionId: id() }, user: { tenantId: "tenant", authorId }, body: { solvedReplyId: value } }, res);
    return res;
  };
  let res = await invoke(replyId);
  assert.equal(res.statusCode, 200);
  assert.equal(filter.category, "qa");
  assert.deepEqual(flagUpdates.map((args) => args[1].$set.isAnswer), [false, true]);

  solved = true;
  updated = { isSolved: false, solvedReplyId: null };
  flagUpdates.length = 0;
  res = await invoke(null);
  assert.equal(res.statusCode, 200);
  assert.equal(filter.category, undefined);
  assert.deepEqual(flagUpdates.map((args) => args[1].$set.isAnswer), [false]);

  solved = false;
  updated = null;
  flagUpdates.length = 0;
  res = await invoke(replyId);
  assert.equal(res.statusCode, 409);
  assert.equal(flagUpdates.length, 0);
});
