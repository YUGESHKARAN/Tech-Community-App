const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Author } = require("../../models/blogAuthorSchema");

const otpStorePath = require.resolve("../../utils/otpStore");
require.cache[otpStorePath] = {
  id: otpStorePath,
  filename: otpStorePath,
  loaded: true,
  exports: { saveOTP: async () => {}, verifyOTP: async () => {} },
};
const { getAnnouncements } = require("../authorDetail.Controller");

const response = () => ({
  status(code) { this.statusCode = code; return this; },
  json(data) { this.data = data; return this; },
});

test("announcements resolve current sender profiles within the recipient's tenant", async (t) => {
  const announcements = [
    { _id: "1", authorEmail: "sender@example.com", profile: "old.png", message: "first" },
    { _id: "2", authorEmail: "sender@example.com", profile: "old.png", message: "second" },
    { _id: "3", authorEmail: "deleted@example.com", profile: "deleted.png", message: "third" },
    { _id: "4", authorEmail: "empty@example.com", profile: "old.png", message: "fourth" },
  ];
  let profile = "new.png";
  t.mock.method(Author, "findOne", (query) => {
    assert.deepEqual(query, { _id: "recipient", tenantId: "tenant" });
    return { select: (fields) => {
      assert.equal(fields, "announcement");
      return { lean: async () => ({ announcement: announcements }) };
    } };
  });
  t.mock.method(Author, "find", (query) => {
    assert.deepEqual(query, {
      tenantId: "tenant",
      email: { $in: ["sender@example.com", "deleted@example.com", "empty@example.com"] },
    });
    return { select: (fields) => {
      assert.equal(fields, "email profile");
      return { lean: async () => [
        { email: "sender@example.com", profile },
        { email: "empty@example.com", profile: "" },
      ] };
    } };
  });

  const req = { user: { authorId: "recipient", tenantId: "tenant" } };
  let res = response();
  await getAnnouncements(req, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.data.announcements, [
    { ...announcements[0], profile: "new.png" },
    { ...announcements[1], profile: "new.png" },
    { ...announcements[2], profile: "" },
    { ...announcements[3], profile: "" },
  ]);
  profile = "updated.png";
  res = response();
  await getAnnouncements(req, res);
  assert.equal(res.data.announcements[0].profile, "updated.png");
  assert.equal(announcements[0].profile, "old.png");
});

test("announcements handle authentication, missing recipient, empty inbox, and database errors", async (t) => {
  let result = null;
  let shouldFail = false;
  t.mock.method(Author, "findOne", () => ({
    select: () => ({ lean: async () => {
      if (shouldFail) throw new Error("database unavailable");
      return result;
    } }),
  }));
  const find = t.mock.method(Author, "find", () => {
    throw new Error("Unexpected sender lookup");
  });
  const req = { user: { authorId: "recipient", tenantId: "tenant" } };

  let res = response();
  await getAnnouncements({ user: { tenantId: "tenant" } }, res);
  assert.equal(res.statusCode, 401);

  res = response();
  await getAnnouncements(req, res);
  assert.equal(res.statusCode, 404);

  result = { announcement: [] };
  res = response();
  await getAnnouncements(req, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.data, { announcements: [] });
  assert.equal(find.mock.callCount(), 0);

  shouldFail = true;
  res = response();
  await getAnnouncements(req, res);
  assert.equal(res.statusCode, 500);
});
