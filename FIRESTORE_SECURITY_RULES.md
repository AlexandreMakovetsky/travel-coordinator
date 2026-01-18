# Firestore Security Rules for Chat Feature

## Instructions

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project: **cruise-6b31e**
3. Navigate to **Firestore Database** → **Rules**
4. Replace the existing rules with the rules below
5. Click **Publish**

---

## Security Rules

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    
    // Families Collection
    match /families/{familyId} {
      allow read: if true;
      allow write: if true; // TODO: Add proper auth
      // Allow families to update their own lastReadTimestamp
      allow update: if true;
    }
    
    // Agenda Collection (existing)
    match /agenda/{eventId} {
      allow read: if true;
      allow write: if true; // TODO: Add proper auth
    }
    
    // Days Collection (existing)
    match /days/{dayId} {
      allow read: if true;
      allow write: if true; // TODO: Add proper auth
    }
    
    // Messages Collection (for chat feature)
    match /messages/{messageId} {
      // Anyone can read messages (all families on cruise)
      allow read: if true;
      
      // Only allow creating messages with valid structure
      allow create: if request.resource.data.keys().hasAll(['roomId', 'senderId', 'senderName', 'text', 'timestamp', 'type'])
                    && request.resource.data.senderId is int
                    && request.resource.data.text is string
                    && request.resource.data.text.size() > 0
                    && request.resource.data.text.size() <= 500;
      
      // No updates allowed (messages are immutable)
      allow update: if false;
      
      // No deletes for now (admin will handle via console)
      allow delete: if false;
    }
  }
}
```

---

## What These Rules Do

### Messages Collection
- ✅ **Read**: Anyone can read all messages
- ✅ **Create**: Messages must have all required fields (roomId, senderId, senderName, text, timestamp, type)
- ✅ **Validation**: 
  - `senderId` must be a number
  - `text` must be a string between 1-500 characters
- ❌ **Update**: Messages cannot be edited (immutable)
- ❌ **Delete**: Messages cannot be deleted by users (admin handles cleanup)

---

## Important Notes

> **⚠️ Authentication Warning**
> 
> Your app currently uses URL-based family IDs (`?id=1`) without Firebase Authentication. These rules use `allow read: if true` which means anyone with the URL can read messages.
> 
> For production deployment, consider adding Firebase Authentication to properly secure the chat.

---

## Testing the Rules

After publishing, test in the Firebase Console:

1. Go to **Firestore Database** → **Rules** → **Rules Playground**
2. Test a read operation:
   - Location: `/messages/test123`
   - Operation: `get`
   - Should: **Allow**

3. Test a create operation:
   - Location: `/messages/test123`
   - Operation: `create`
   - Data:
     ```json
     {
       "roomId": "cruise-main",
       "senderId": 1,
       "senderName": "Test",
       "text": "Hello",
       "timestamp": "2024-01-01T00:00:00Z",
       "type": "text"
     }
     ```
   - Should: **Allow**

4. Test an invalid create (missing field):
   - Same as above but remove `"text"` field
   - Should: **Deny**
