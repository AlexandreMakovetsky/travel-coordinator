# Unread Message Tracking - Implementation Summary

## How It Works

### 1. Data Structure

Each family document in Firestore now tracks:
```javascript
{
  id: 1,
  name: "Antonov",
  cabin: "1201",
  deck: "12",
  status: "online",
  lastReadTimestamp: Timestamp // NEW - tracks when user last opened chat
}
```

### 2. Unread Count Calculation

When messages are loaded, the app:
1. Gets the current user's `lastReadTimestamp`
2. Counts messages with `timestamp > lastReadTimestamp`
3. Displays count in the badge

**Example:**
- User last opened chat at 2:00 PM
- 3 new messages arrived at 2:05 PM, 2:10 PM, 2:15 PM
- Badge shows: **3**

### 3. Marking as Read

When user opens chat:
1. `openChat()` is called
2. Updates Firestore: `lastReadTimestamp = now()`
3. Sets `unreadCount = 0`
4. Badge disappears

### 4. Real-Time Updates

- **New message arrives** → `calculateUnreadCount()` runs → Badge updates
- **User opens chat** → `markMessagesAsRead()` runs → Badge clears
- **User closes chat** → Future messages increment badge again

---

## Code Changes

### app.js

**New Functions:**
1. `calculateUnreadCount()` - Counts messages newer than lastReadTimestamp
2. `markMessagesAsRead()` - Updates lastReadTimestamp when chat opens

**Modified Functions:**
1. `openChat()` - Now async, calls `markMessagesAsRead()`
2. Message listener - Calls `calculateUnreadCount()` on every update

---

## Edge Cases Handled

✅ **First time user (no lastReadTimestamp)**
- All messages count as unread
- Badge shows total message count

✅ **User sends a message**
- Their own message doesn't increment their badge
- Other users see the badge increment

✅ **Chat is open**
- Badge is hidden (even if new messages arrive)
- Timestamp updates continuously

✅ **Multiple devices**
- Each device syncs via Firestore
- Opening chat on one device clears badge on all devices

---

## Testing Steps

1. **Open as Family 1** (`?id=1`)
2. **Send a message** from Family 2 (`?id=2`)
3. **Check Family 1** - badge should show "1"
4. **Open chat on Family 1** - badge disappears
5. **Send another message from Family 2**
6. **Check Family 1** (chat closed) - badge shows "1" again

---

## Deployment Required

After testing locally, deploy:
1. Update cache version to `v=13`
2. Run `firebase deploy --only hosting`
3. Security rules already allow `lastReadTimestamp` updates

---

## Future Enhancements

- **Per-room tracking**: Track lastRead per chat room (for day-specific chats)
- **Read receipts**: Show who has read each message
- **Desktop notifications**: Browser notifications for new messages
- **Sound alerts**: Play sound when new message arrives
