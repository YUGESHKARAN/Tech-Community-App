const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { S3Client, DeleteObjectCommand } = require("@aws-sdk/client-s3");
const { Author } = require("../../models/blogAuthorSchema");

const otpStorePath = require.resolve("../../utils/otpStore");
require.cache[otpStorePath] = {
  id: otpStorePath,
  filename: otpStorePath,
  loaded: true,
  exports: { saveOTP: async () => {}, verifyOTP: async () => {} },
};
const { updateAuthor } = require("../authorDetail.Controller");

test("profile removal preserves update behavior and handles failures", async (t) => {
  const authorId = new mongoose.Types.ObjectId();
  let profile = "profile-key";
  let failSave = false;
  let failDelete = false;
  let deletes = 0;
  let rollbacks = 0;
  t.mock.method(Author, "findOne", async () => ({
    _id: authorId,
    profile,
    personalLinks: [],
    async save() {
      if (failSave) throw new Error("save failed");
      profile = this.profile;
      return { toObject: () => ({ _id: authorId, profile }) };
    },
  }));
  t.mock.method(Author, "updateOne", async (filter, update) => {
    assert.equal(filter.profile, "");
    profile = update.$set.profile;
    rollbacks++;
    return { modifiedCount: 1 };
  });
  t.mock.method(S3Client.prototype, "send", async (command) => {
    assert.ok(command instanceof DeleteObjectCommand);
    assert.equal(command.input.Key, "profile-key");
    deletes++;
    if (failDelete) throw new Error("S3 unavailable");
  });
  const invoke = async (extra = {}, userId = authorId, file) => {
    const res = { statusCode: 0, status(code) { this.statusCode = code; return this; }, json(data) { this.data = data; return this; } };
    await updateAuthor({
      params: { email: "test@example.invalid" },
      user: { tenantId: "tenant", authorId: userId },
      body: { authorname: "Test", email: "test@example.invalid", bio: "", ...extra },
      file,
    }, res);
    return res;
  };

  let res = await invoke();
  assert.equal(res.statusCode, 201);
  assert.equal(profile, "profile-key");
  assert.equal(deletes, 0);

  res = await invoke({ removeProfile: "true" }, new mongoose.Types.ObjectId());
  assert.equal(res.statusCode, 403);
  res = await invoke({ removeProfile: "true" }, authorId, { originalname: "new.png" });
  assert.equal(res.statusCode, 400);
  assert.equal(deletes, 0);

  failSave = true;
  res = await invoke({ removeProfile: "true" });
  assert.equal(res.statusCode, 500);
  assert.equal(deletes, 0);
  assert.equal(profile, "profile-key");
  failSave = false;

  failDelete = true;
  res = await invoke({ removeProfile: "true" });
  assert.equal(res.statusCode, 500);
  assert.equal(profile, "profile-key");
  assert.equal(rollbacks, 1);
  failDelete = false;

  res = await invoke({ removeProfile: "true" });
  assert.equal(res.statusCode, 201);
  assert.equal(res.data.data.profile, "");
  assert.equal(deletes, 2);
});
