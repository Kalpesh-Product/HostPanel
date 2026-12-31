// @ts-nocheck
// Run: npx tsx --test controllers/meetingRoomController.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { MeetingRoom } from "../models/MeetingRoom.js";
import {
  createMeetingRoom,
  deleteMeetingRoom,
  getMeetingRoomById,
  getMeetingRooms,
  updateMeetingRoom,
} from "./meetingRoomController.js";

const MINE = "64b000000000000000000001";
const THEIRS = "64b000000000000000000002";
const MY_ROOM = "64b0000000000000000000a1";
const THEIR_ROOM = "64b0000000000000000000a2";

// Replaces only the database driver, so Mongoose still builds the real queries.
const useDatabase = (t) => {
  const rooms = [
    { _id: MY_ROOM, workspaceId: MINE, name: "Mine", isActive: true },
    { _id: THEIR_ROOM, workspaceId: THEIRS, name: "Theirs", isActive: true },
  ];
  const matches = (filter) => rooms.filter((room) =>
    Object.entries(filter).every(([key, value]) => String(room[key]) === String(value)));
  const { collection } = MeetingRoom;
  t.mock.method(collection, "findOne", async (filter) => matches(filter)[0] || null);
  collection.find = (filter) => ({ toArray: async () => matches(filter) });
  t.mock.method(collection, "insertOne", async (doc) => { rooms.push(doc); return { insertedId: doc._id }; });
  t.mock.method(collection, "findOneAndUpdate", async (filter, update) => {
    const room = matches(filter)[0];
    return room ? Object.assign(room, update.$set) : null;
  });
  return rooms;
};

const call = (handler, { params = {}, body = {} } = {}) =>
  new Promise((resolve, reject) => {
    const req = { params, body, query: {}, user: "user-1", workspaceMembership: { workspace: MINE, role: "founder" } };
    const res = {
      status(code) { this.code = code; return this; },
      json(data) { resolve({ status: this.code, ...data }); },
    };
    handler(req, res, reject);
  });

test("a company still manages its own rooms", async (t) => {
  const rooms = useDatabase(t);
  assert.equal((await call(getMeetingRoomById, { params: { id: MY_ROOM } })).data.room.name, "Mine");
  assert.deepEqual((await call(getMeetingRooms, { params: { workspaceId: MINE } })).data.rooms.map((room) => room.name), ["Mine"]);
  assert.equal((await call(updateMeetingRoom, { params: { id: MY_ROOM }, body: { name: "Renamed" } })).status, 200);
  assert.equal(rooms[0].name, "Renamed");
  assert.equal((await call(createMeetingRoom, { body: { workspaceId: MINE, name: "New", capacity: 4 } })).status, 201);
  assert.equal(String(rooms[2].workspaceId), MINE);
  assert.equal((await call(deleteMeetingRoom, { params: { id: MY_ROOM } })).status, 200);
  assert.equal(rooms[0].isActive, false);
});

test("another company's rooms can't be seen, changed, disabled or added to", async (t) => {
  const rooms = useDatabase(t);
  const before = JSON.stringify(rooms);
  assert.equal((await call(getMeetingRoomById, { params: { id: THEIR_ROOM } })).status, 404);
  assert.equal((await call(updateMeetingRoom, { params: { id: THEIR_ROOM }, body: { name: "Taken" } })).status, 404);
  assert.equal((await call(deleteMeetingRoom, { params: { id: THEIR_ROOM } })).status, 404);
  assert.equal((await call(getMeetingRooms, { params: { workspaceId: THEIRS } })).status, 403);
  assert.equal((await call(createMeetingRoom, { body: { workspaceId: THEIRS, name: "Planted", capacity: 4 } })).status, 403);
  assert.equal(JSON.stringify(rooms), before);
});

test("an edit can't move a room to another company", async (t) => {
  for (const body of [{ workspaceId: THEIRS }, { $set: { workspaceId: THEIRS } }, { $unset: { workspaceId: 1 } }]) {
    const rooms = useDatabase(t);
    await call(updateMeetingRoom, { params: { id: MY_ROOM }, body: { name: "Kept", ...body } }).catch(() => {});
    assert.equal(String(rooms[0].workspaceId), MINE);
    t.mock.restoreAll();
  }
});
