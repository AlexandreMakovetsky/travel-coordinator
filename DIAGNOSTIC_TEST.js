// DIAGNOSTIC TEST FOR CHAT MESSAGES
// Copy and paste this into your browser console to diagnose the issue

console.log('=== CHAT DIAGNOSTIC TEST ===');

// 1. Check app state
console.log('1. App State:');
console.log('   Current User:', window.app.currentUser);
console.log('   Current Room:', window.app.currentChatRoom);
console.log('   Messages Count:', window.app.messages.length);
console.log('   Messages Array:', window.app.messages);

// 2. Check DOM elements
console.log('\n2. DOM Elements:');
console.log('   Chat Overlay:', document.getElementById('chatOverlay'));
console.log('   Message List:', document.getElementById('chatMessageList'));
console.log('   Chat Input:', document.getElementById('chatInput'));
console.log('   Unread Badge:', document.getElementById('chatUnreadBadge'));

// 3. Check families loaded
console.log('\n3. Families:');
console.log('   Count:', window.app.families.length);
console.log('   Data:', window.app.families);

// 4. Manually trigger render
console.log('\n4. Triggering manual render...');
window.app.renderChat();

// 5. Test send message function
console.log('\n5. Testing send capability...');
console.log('   sendMessage function exists:', typeof window.app.sendMessage === 'function');

// 6. Check for errors
console.log('\n6. Checking for errors...');
console.log('   Check the Network tab for Firestore requests');
console.log('   Check the Console tab for any red error messages');

console.log('\n=== END DIAGNOSTIC ===');
console.log('Please share the output above!');
