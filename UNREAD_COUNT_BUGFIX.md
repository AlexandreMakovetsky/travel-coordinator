# Unread Count Bug Fixes

## Bug 1: Own Messages Counted as Unread ❌

**Problem:** When Family 7 (Golenson-Mako) sent 3 messages, their own badge showed "3" unread.

**Root Cause:** `calculateUnreadCount()` was counting ALL messages newer than `lastReadTimestamp`, including the user's own messages.

**Fix:** Added filter to exclude messages where `senderId === this.currentUser`

```javascript
// Before
this.unreadCount = this.messages.filter(msg => {
    if (!msg.timestamp) return false;
    const msgTime = msg.timestamp.toDate();
    return msgTime > lastRead;
}).length;

// After
this.unreadCount = this.messages.filter(msg => {
    if (!msg.timestamp) return false;
    if (msg.senderId === this.currentUser) return false; // ✅ NEW
    const msgTime = msg.timestamp.toDate();
    return msgTime > lastRead;
}).length;
```

---

## Bug 2: Race Condition ❌

**Problem:** Badge would briefly show incorrect count when opening chat.

**Root Cause:** We were waiting for Firestore update before clearing the badge, causing a delay.

**Fix:** Clear badge immediately, then update Firestore in background.

```javascript
// Before
await this.markMessagesAsRead();
this.unreadCount = 0;
this.updateUnreadBadge();

// After
this.unreadCount = 0;          // ✅ Clear immediately
this.updateUnreadBadge();       // ✅ Update UI
await this.markMessagesAsRead(); // Then update Firestore
```

---

## Test Again

**Hard refresh:** `Cmd+Shift+R`

**Expected behavior:**
1. Family 1 sends message → Family 2 sees badge "1" ✅
2. Family 2 opens chat → Badge disappears ✅
3. Family 2 sends reply → Family 2 sees NO badge (own message) ✅
4. Family 1 sees badge "1" (Family 2's reply) ✅
