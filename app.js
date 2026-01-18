/**
 * Voyage Coordinator - App Logic
 * Production Version 2.0 (Firebase)
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import { getFirestore, collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, arrayUnion, arrayRemove, query, orderBy, writeBatch, setDoc, where, limit, serverTimestamp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";

// --- CONFIGURATION ---
// TODO: PASTE YOUR FIREBASE CONFIG KEYS HERE
const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_PROJECT_ID.firebasestorage.app",
    messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
    appId: "YOUR_APP_ID",
    measurementId: "YOUR_MEASUREMENT_ID"
};

// Initialize Firebase
const appInstance = initializeApp(firebaseConfig);
const db = getFirestore(appInstance);

// Global App Namespace (Re-attached to window for HTML accessibility)
window.app = {

    // --- STATE ---

    isAdmin: new URLSearchParams(window.location.search).has('admin'),
    currentUser: new URLSearchParams(window.location.search).get('id') ? parseInt(new URLSearchParams(window.location.search).get('id')) : null,
    currentDay: 1,
    editingId: null,

    // Chat State
    currentChatRoom: 'cruise-main',
    messages: [],
    unreadCount: 0,
    chatIsOpen: false,

    // Static Metadata for each day (could be in DB, but keeping simple for now)
    days: {
        1: { id: 1, label: "Day 1 (M)", type: "sea", title: "Day at Sea", times: "" },
        2: { id: 2, label: "Day 2 (T)", type: "port", title: "Cozumel", times: "08:00 AM - 05:00 PM" },
        3: { id: 3, label: "Day 3 (W)", type: "port", title: "Costa Maya", times: "07:00 AM - 04:00 PM" },
        4: { id: 4, label: "Day 4 (Th)", type: "sea", title: "Cruising", times: "" },
        5: { id: 5, label: "Day 5 (F)", type: "port", title: "George Town", times: "10:00 AM - 06:00 PM" },
        6: { id: 6, label: "Day 6 (Sa)", type: "sea", title: "Cruising", times: "" },
        7: { id: 7, label: "Day 7 (Su)", type: "sea", title: "Return to Port", times: "" },
        8: { id: 8, label: "Day 8 (M)", type: "port", title: "Disembarkation", times: "07:00 AM" }
    },

    // Data Containers (Populated by Listeners)
    families: [],
    agenda: [],

    // --- INITIALIZATION ---

    init() {
        console.log("Initializing Voyage Coordinator...");
        this.setupListeners();

        // Check if we have a user
        if (this.currentUser) {
            this.showApp();
        } else {
            this.showLogin();
        }
    },

    showApp() {
        document.getElementById('loginView').style.display = 'none';
        document.getElementById('appView').style.display = 'block';
        this.render();
    },

    showLogin() {
        document.getElementById('loginView').style.display = 'flex';
        document.getElementById('appView').style.display = 'none';
        // We need families loaded to render login. Listeners will handle it.
    },

    setupListeners() {
        // 1. Listen to Families (Status)
        // Order by ID to keep the grid stable
        const familiesQuery = query(collection(db, "families"), orderBy("id"));
        onSnapshot(familiesQuery, (snapshot) => {
            this.families = [];
            snapshot.forEach((doc) => {
                this.families.push({ ...doc.data(), docId: doc.id });
            });
            this.render();
        });

        // 2. Listen to Agenda
        const agendaQuery = query(collection(db, "agenda"));
        onSnapshot(agendaQuery, (snapshot) => {
            this.agenda = [];
            snapshot.forEach((doc) => {
                this.agenda.push({ ...doc.data(), id: doc.id }); // Use Firestore ID
            });
            this.render();
        });

        // 3. Listen to Days (Metadata)
        const daysQuery = query(collection(db, "days"));
        onSnapshot(daysQuery, (snapshot) => {
            // Merge into existing days object OR replace.
            // Since we have default static data, let's just overwrite.
            snapshot.forEach((doc) => {
                this.days[doc.id] = doc.data();
            });
            this.render(); // Re-render to show updated titles
        });

        // 4. Listen to Messages
        const messagesQuery = query(
            collection(db, "messages"),
            where("roomId", "==", "cruise-main"),
            orderBy("timestamp", "desc"),
            limit(50)
        );
        onSnapshot(messagesQuery, (snapshot) => {
            this.messages = [];
            snapshot.forEach((doc) => {
                this.messages.push({ ...doc.data(), id: doc.id });
            });
            this.messages.reverse(); // Oldest first for display

            // Calculate unread count
            this.calculateUnreadCount();

            this.renderChat();
            this.updateUnreadBadge();
        });
    },

    // --- HELPERS ---

    // --- CONFIGURATION DATA ---
    statusOptions: [
        { id: 'pool', icon: 'fa-swimmer', label: 'At Pool', badgeClass: 'status-pool', priority: true },
        { id: 'food', icon: 'fa-utensils', label: 'Dining', badgeClass: 'status-food', priority: true },
        { id: 'cabin', icon: 'fa-bed', label: 'In Cabin', badgeClass: 'status-cabin', priority: true },
        { id: 'spa', icon: 'fa-spa', label: 'At Spa', badgeClass: 'status-spa' },
        { id: 'gym', icon: 'fa-dumbbell', label: 'At Gym', badgeClass: 'status-gym' },
        { id: 'sports', icon: 'fa-basketball-ball', label: 'Sports Court', badgeClass: 'status-sports' },
        { id: 'movies', icon: 'fa-film', label: 'Movies', badgeClass: 'status-movies' },
        { id: 'arcade', icon: 'fa-gamepad', label: 'Arcade', badgeClass: 'status-arcade' },
        { id: 'casino', icon: 'fa-dice', label: 'Casino', badgeClass: 'status-casino' },
        { id: 'theater', icon: 'fa-masks-theater', label: 'Theater', badgeClass: 'status-theater' },
        { id: 'hiding', icon: 'fa-user-secret', label: 'Hiding', badgeClass: 'status-hiding' },
        { id: 'online', icon: 'fa-ship', label: 'On Board', badgeClass: 'status-online' }
    ],

    // --- HELPERS ---

    getStatusInfo(status) {
        const found = this.statusOptions.find(s => s.id === status);
        if (found) return found;
        return { icon: 'fa-ship', label: 'On Board', badgeClass: 'status-online' };
    },

    getFamilyColor(id) {
        const colors = ['#f472b6', '#34d399', '#60a5fa', '#fcd34d', '#a78bfa'];
        return colors[(id - 1) % colors.length];
    },

    // --- STATUS MODAL ---

    openStatusModal() {
        const grid = document.getElementById('statusModalGrid');
        grid.innerHTML = '';

        this.statusOptions.forEach(opt => {
            if (opt.id === 'online') return; // Skip generic 'online' in picker

            const btn = document.createElement('div');
            btn.className = 'status-picker-item';
            btn.onclick = () => this.setStatus(opt.id);
            btn.innerHTML = `
                <div class="picker-icon ${opt.badgeClass}">
                    <i class="fas ${opt.icon}"></i>
                </div>
                <span>${opt.label}</span>
            `;
            grid.appendChild(btn);
        });

        document.getElementById('statusModalOverlay').classList.add('open');
    },

    closeStatusModal() {
        document.getElementById('statusModalOverlay').classList.remove('open');
    },

    // --- RENDER ---

    render() {
        this.renderDayInfo();

        // 0. Update Control Chips
        const myFam = this.families.find(f => f.id === this.currentUser);
        document.querySelectorAll('.control-chip').forEach(chip => {
            if (myFam && status === myFam.status) {
                chip.classList.add('active');
            } else {
                chip.classList.remove('active');
            }
        });

        // 0.5 Update Header Identity (Merged into Profile Button)
        const profileNameEl = document.getElementById('profileName');
        if (profileNameEl) {
            if (myFam) {
                profileNameEl.innerText = myFam.name;
            } else {
                profileNameEl.innerText = "Profile";
            }
        }

        // 1. Render Status Grid
        const statusGrid = document.getElementById('statusGrid');
        statusGrid.innerHTML = '';

        if (this.families.length === 0) {
            statusGrid.innerHTML = `
                <div style="grid-column:1/-1; text-align:center; padding: 20px;">
                    <div style="margin-bottom:12px; font-size:0.9rem; opacity:0.7;">Database Connected but Empty</div>
                    <button class="join-btn active" style="margin: 0 auto; padding: 12px 24px;" onclick="window.app.seed()">
                        <i class="fas fa-database"></i> Initialize Demo Data
                    </button>
                    <p style="margin-top:8px; font-size:0.7rem; opacity:0.5;">(Writes Families, Events, & Day Schedules)</p>
                </div>`;
        } else {
            // If we are showing login, render that instead
            this.renderLogin();
        }

        this.families.forEach(fam => {
            const info = this.getStatusInfo(fam.status);

            const card = document.createElement('div');
            card.className = `status-card`;
            card.innerHTML = `
                <div class="status-avatar ${fam.status === 'online' ? '' : 'status-' + fam.status}">
                    ${fam.name.charAt(0)}
                    <div class="status-badge">
                        <i class="fas ${info.icon}"></i>
                    </div>
                </div>
                <div class="status-info">
                    <div class="family-name" title="${fam.name}">${fam.name}</div>
                    <div class="status-text" style="color:${fam.status === 'online' ? 'var(--text-dim)' : 'var(--accent-secondary)'}">
                        ${info.label}
                    </div>
                </div>
            `;
            statusGrid.appendChild(card);
        });

        // 2. Render Directory
        const directoryList = document.getElementById('directoryList');
        directoryList.innerHTML = '';

        this.families.forEach(fam => {
            const row = document.createElement('div');
            row.className = 'directory-item';
            row.innerHTML = `
                <span class="family-name" style="font-size: 0.9rem;">${fam.name}</span>
                <div style="display:flex; align-items:center; gap:8px;">
                    <span class="dir-deck">DECK ${fam.deck}</span>
                    <span style="font-family:monospace; font-weight:700; color:var(--text-light);">${fam.cabin}</span>
                </div>
            `;
            directoryList.appendChild(row);
        });

        // 3. Render Agenda
        const agendaList = document.getElementById('agendaList');
        agendaList.innerHTML = '';

        const daysEvents = this.agenda
            .filter(e => e.day === this.currentDay)
            .sort((a, b) => a.time.localeCompare(b.time));

        if (daysEvents.length === 0) {
            agendaList.innerHTML = '<div style="color:var(--text-dim); font-size:0.9rem; padding:20px 0;">No events planned for today.</div>';
        }

        daysEvents.forEach(evt => {
            const card = document.createElement('div');
            card.className = 'event-card';

            const isAttending = evt.attendees && evt.attendees.includes(this.currentUser);

            // Generate Attendee Avatars
            let attendeesHtml = '';
            if (evt.attendees && evt.attendees.length > 0) {
                attendeesHtml = '<div class="attendee-list">';
                evt.attendees.forEach(famId => {
                    const fam = this.families.find(f => f.id === famId);
                    if (fam) {
                        attendeesHtml += `<div class="attendee-dot" title="${fam.name}" style="background: ${this.getFamilyColor(fam.id)}">${fam.name.charAt(0)}</div>`;
                    }
                });
                attendeesHtml += '</div>';
            }

            // Note: onclick is tricky with modules/Quotes. Passing string ID is safe.
            // Using window.app to reference global.
            card.innerHTML = `
                <div class="event-dot"></div>
                
                <div style="display:flex; justify-content:space-between; align-items:start;">
                    <div class="event-time">${evt.time}</div>
                    <div class="event-edit-btn" onclick="window.app.openModal('${evt.id}')">
                        <i class="fas fa-pencil-alt"></i>
                    </div>
                </div>

                <div class="event-title">${evt.title}</div>
                
                <div class="event-meta">
                    <span><i class="fas ${evt.icon || 'fa-map-pin'}"></i> ${evt.loc}</span>
                </div>

                <div class="event-footer">
                    ${attendeesHtml}
                    <button class="join-btn ${isAttending ? 'active' : ''}" onclick="window.app.toggleJoin('${evt.id}')">
                        ${isAttending ? '<i class="fas fa-check"></i> Going' : 'Join'}
                    </button>
                </div>
            `;
            agendaList.appendChild(card);
        });
    },

    renderDayInfo() {
        const info = this.days[this.currentDay];
        const container = document.getElementById('dayInfoContainer');
        const icon = info.type === 'port' ? 'fa-anchor' : 'fa-water';
        const color = info.type === 'port' ? 'var(--status-orange)' : 'var(--status-blue)';

        const adminBtn = this.isAdmin ?
            `<span class="edit-day-btn" onclick="window.app.openDayModal()"><i class="fas fa-pencil-alt"></i></span>` : '';

        container.innerHTML = `
            <div class="day-context">
                <i class="fas ${icon}" style="color:${color}"></i>
                <span style="font-weight:700; color:#fff;">${info.title}</span>
                ${info.times ? `<span style="opacity:0.6; font-size:0.75rem; border-left:1px solid rgba(255,255,255,0.3); padding-left:6px; margin-left:6px;">${info.times}</span>` : ''}
                ${adminBtn}
            </div>
        `;
    },

    // --- ACTIONS (FIRESTORE) ---

    setDay(d) {
        this.currentDay = d;
        document.querySelectorAll('.day-tab').forEach((el, index) => {
            if (index + 1 === d) el.classList.add('active');
            else el.classList.remove('active');
        });
        this.render();
    },

    async setStatus(newStatus) {
        const myFam = this.families.find(f => f.id === this.currentUser);
        if (!myFam) return;

        let statusToSet = newStatus;
        if (myFam.status === newStatus) {
            statusToSet = 'online'; // toggle off
        }

        // Firestore Update
        try {
            const familyRef = doc(db, "families", myFam.docId);
            await updateDoc(familyRef, { status: statusToSet });
            this.closeStatusModal(); // Close if open
        } catch (e) {
            console.error("Error updating status:", e);
        }
    },

    async toggleJoin(evtId) {
        const evt = this.agenda.find(e => e.id === evtId);
        if (!evt) return;

        const isAttending = evt.attendees && evt.attendees.includes(this.currentUser);
        const eventRef = doc(db, "agenda", evtId);

        try {
            if (isAttending) {
                await updateDoc(eventRef, { attendees: arrayRemove(this.currentUser) });
            } else {
                await updateDoc(eventRef, { attendees: arrayUnion(this.currentUser) });
            }
        } catch (e) {
            console.error("Error toggling join:", e);
        }
    },

    // --- MODAL ACTIONS ---

    openModal(editId = null) {
        this.editingId = editId;
        const modalTitle = document.getElementById('modalTitle');
        const deleteBtn = document.getElementById('btnDelete');

        if (editId) {
            const evt = this.agenda.find(e => e.id === editId);
            modalTitle.innerText = "Edit Event";
            document.getElementById('inputTitle').value = evt.title;
            document.getElementById('inputTime').value = "";
            document.getElementById('inputLoc').value = evt.loc;
            deleteBtn.style.display = 'block';
        } else {
            modalTitle.innerText = "Add Event";
            document.getElementById('inputTitle').value = '';
            document.getElementById('inputTime').value = '12:00';
            document.getElementById('inputLoc').value = '';
            deleteBtn.style.display = 'none';
        }

        document.getElementById('modalOverlay').classList.add('open');
    },

    closeModal() {
        document.getElementById('modalOverlay').classList.remove('open');
        this.editingId = null;
    },

    async deleteEvent() {
        if (this.editingId) {
            try {
                await deleteDoc(doc(db, "agenda", this.editingId));
                this.closeModal();
            } catch (e) {
                console.error("Error deleting event:", e);
            }
        }
    },

    async saveEvent() {
        const title = document.getElementById('inputTitle').value;
        const timeRaw = document.getElementById('inputTime').value;
        const loc = document.getElementById('inputLoc').value;

        if (!title) return;

        // Simple time formatting
        let formattedTime = timeRaw;
        if (timeRaw) {
            let [h, m] = timeRaw.split(':');
            const ampm = h >= 12 ? 'PM' : 'AM';
            h = h % 12;
            h = h ? h : 12;
            formattedTime = `${h}:${m} ${ampm}`;
        }

        try {
            if (this.editingId) {
                // Update
                const eventRef = doc(db, "agenda", this.editingId);
                await updateDoc(eventRef, {
                    title: title,
                    time: formattedTime,
                    loc: loc
                });
            } else {
                // Create
                await addDoc(collection(db, "agenda"), {
                    day: this.currentDay,
                    time: formattedTime || "TBD",
                    title: title,
                    loc: loc,
                    icon: 'fa-user-clock',
                    attendees: [this.currentUser]
                });
            }
            this.closeModal();
        } catch (e) {
            console.error("Error saving event:", e);
        }
    },

    // --- PROFILE ACTIONS ---

    openProfileModal() {
        const myFam = this.families.find(f => f.id === this.currentUser);
        if (!myFam) return; // Wait for load

        document.getElementById('profName').value = myFam.name;
        document.getElementById('profDeck').value = myFam.deck;
        document.getElementById('profCabin').value = myFam.cabin;

        document.getElementById('profileModalOverlay').classList.add('open');
    },

    closeProfileModal() {
        document.getElementById('profileModalOverlay').classList.remove('open');
    },

    async saveProfile() {
        const name = document.getElementById('profName').value;
        const deck = document.getElementById('profDeck').value;
        const cabin = document.getElementById('profCabin').value;

        if (!name) return;

        const myFam = this.families.find(f => f.id === this.currentUser);
        if (!myFam) return;

        try {
            const familyRef = doc(db, "families", myFam.docId);
            await updateDoc(familyRef, {
                name: name,
                deck: deck,
                cabin: cabin
            });
            this.closeProfileModal();
        } catch (e) {
            console.error("Error updating profile:", e);
        }
    },

    // --- DAY INFO ACTIONS (ADMIN) ---

    openDayModal() {
        const info = this.days[this.currentDay];
        document.getElementById('dayTitle').value = info.title;
        document.getElementById('dayType').value = info.type;
        document.getElementById('dayTimes').value = info.times;
        document.getElementById('dayModalOverlay').classList.add('open');
    },

    closeDayModal() {
        document.getElementById('dayModalOverlay').classList.remove('open');
    },

    async saveDayInfo() {
        const title = document.getElementById('dayTitle').value;
        const type = document.getElementById('dayType').value;
        const times = document.getElementById('dayTimes').value;

        try {
            // Using setDoc with merge: true to handle both create and update
            await setDoc(doc(db, "days", String(this.currentDay)), {
                id: this.currentDay,
                label: this.days[this.currentDay].label, // Keep label consistent
                title,
                type,
                times
            }, { merge: true });

            this.closeDayModal();
        } catch (e) {
            console.error("Error saving day info:", e);
        }
    },

    renderLogin() {
        const loginGrid = document.getElementById('loginGrid');
        loginGrid.innerHTML = '';

        this.families.forEach(fam => {
            const btn = document.createElement('div');
            btn.className = 'login-card';
            btn.onclick = () => this.login(fam.id);
            btn.innerHTML = `
                <div class="login-avatar" style="background:${this.getFamilyColor(fam.id)}">${fam.name.charAt(0)}</div>
                <div class="login-name">${fam.name}</div>
            `;
            loginGrid.appendChild(btn);
        });

        // Add Help Link to Footer (Clear first to prevent duplicates)
        const footer = document.getElementById('loginFooter');
        if (footer) {
            footer.innerHTML = `
                <div class="login-help-link" onclick="window.location.href='guide.html'">
                    <i class="fas fa-book-open"></i> First time? View User Guide
                </div>
            `;
        }
    },

    // --- NAVIGATION ---

    switchUser() {
        if (confirm("Switch to a different family?")) {
            this.currentUser = null;
            // Clear URL param
            const newUrl = new URL(window.location);
            newUrl.searchParams.delete('id');
            window.history.pushState({}, '', newUrl);
            this.showLogin();
        }
    },

    login(id) {
        this.currentUser = id;

        // Update URL without reload
        const newUrl = new URL(window.location);
        newUrl.searchParams.set('id', id);
        window.history.pushState({}, '', newUrl);

        this.showApp();
    },

    async seed() {
        console.log("Seeding Database...");
        const batch = writeBatch(db);

        // 1. Families
        const families = [
            { id: 1, name: "Family One", cabin: "1001", deck: "10", status: "online" },
            { id: 2, name: "Family Two", cabin: "1002", deck: "10", status: "online" },
            { id: 3, name: "Family Three", cabin: "1003", deck: "10", status: "online" },
            { id: 4, name: "Family Four", cabin: "1004", deck: "10", status: "online" },
            { id: 5, name: "Family Five", cabin: "1005", deck: "10", status: "online" },
            { id: 6, name: "Family Six", cabin: "1006", deck: "10", status: "online" },
            { id: 7, name: "Family Seven", cabin: "1007", deck: "10", status: "online" }
        ];

        families.forEach(fam => {
            // Use specific IDs for documents to match our auth logic (1, 2, 3...)
            // Use setDoc concept via doc ref, or just addDoc. 
            // Since we use custom numeric IDs for auth, let's use them as Doc IDs for simplicity
            // But wait, the previous code used doc(db, "families", myFam.docId).
            // Let's stick to Auto-Generated IDs for Firestore Best Practices, but store 'id' field.
            // Actually, for this seeding, we want "clean" data. 
            // In setupListeners, we map { ...doc.data(), docId: doc.id }.

            const newRef = doc(collection(db, "families"));
            batch.set(newRef, fam);
        });

        // 2. Agenda
        const events = [
            { day: 1, time: "05:00 PM", title: "Sail Away Party", loc: "Pool Deck 11", icon: "fa-ship", attendees: [1, 2, 3, 4, 5] },
            { day: 1, time: "08:00 PM", title: "Welcome Dinner", loc: "Main Dining", icon: "fa-utensils", attendees: [1, 2] },
            { day: 2, time: "10:00 AM", title: "Mayan Ruins", loc: "Gangway Deck 1", icon: "fa-anchor", attendees: [2, 4] },
            { day: 3, time: "09:00 AM", title: "Breakfast", loc: "Windjammer", icon: "fa-coffee", attendees: [] }
        ];

        events.forEach(evt => {
            const newRef = doc(collection(db, "agenda"));
            batch.set(newRef, evt);
        });

        // 3. Days (Metadata)
        // We use the static 'days' object as a template
        Object.values(this.days).forEach(day => {
            const dayRef = doc(db, "days", String(day.id));
            batch.set(dayRef, day);
        });

        await batch.commit();
        alert("Database Seeded! Refreshing...");
        window.location.reload();
    },

    // --- CHAT FUNCTIONS ---

    async openChat() {
        document.getElementById('chatOverlay').classList.add('open');
        this.chatIsOpen = true;

        // Immediately clear badge (don't wait for Firestore)
        this.unreadCount = 0;
        this.updateUnreadBadge();

        // Mark all messages as read by updating lastReadTimestamp
        await this.markMessagesAsRead();

        this.scrollChatToBottom();
    },

    closeChat() {
        document.getElementById('chatOverlay').classList.remove('open');
        this.chatIsOpen = false;
    },

    async sendMessage() {
        const input = document.getElementById('chatInput');
        const text = input.value.trim();
        if (!text) return;

        const myFam = this.families.find(f => f.id === this.currentUser);
        if (!myFam) return;

        try {
            await addDoc(collection(db, "messages"), {
                roomId: this.currentChatRoom,
                senderId: this.currentUser,
                senderName: myFam.name,
                text: text,
                timestamp: serverTimestamp(),
                type: "text"
            });
            input.value = '';
            this.scrollChatToBottom();
        } catch (e) {
            console.error("Error sending message:", e);
            alert("Failed to send message. Please try again.");
        }
    },

    renderChat() {
        const chatList = document.getElementById('chatMessageList');
        if (!chatList) return;

        chatList.innerHTML = '';

        if (this.messages.length === 0) {
            chatList.innerHTML = `
                <div style="text-align:center; padding:40px 20px; color:var(--text-dim);">
                    <i class="fas fa-comments" style="font-size:3rem; opacity:0.3; margin-bottom:12px;"></i>
                    <p>No messages yet. Start the conversation!</p>
                </div>
            `;
            return;
        }

        this.messages.forEach(msg => {
            const isMe = msg.senderId === this.currentUser;
            const bubble = document.createElement('div');
            bubble.className = `chat-message ${isMe ? 'chat-message-me' : 'chat-message-other'}`;

            const time = msg.timestamp ? new Date(msg.timestamp.toDate()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Sending...';

            bubble.innerHTML = `
                ${!isMe ? `<div class="chat-sender">${msg.senderName}</div>` : ''}
                <div class="chat-bubble">
                    <div class="chat-text">${this.escapeHtml(msg.text)}</div>
                    <div class="chat-time">${time}</div>
                </div>
            `;
            chatList.appendChild(bubble);
        });
    },

    scrollChatToBottom() {
        setTimeout(() => {
            const chatList = document.getElementById('chatMessageList');
            if (chatList) {
                chatList.scrollTop = chatList.scrollHeight;
            }
        }, 100);
    },

    updateUnreadBadge() {
        const badge = document.getElementById('chatUnreadBadge');
        if (!badge) return;

        // Don't show unread if chat is open
        if (this.chatIsOpen) {
            badge.style.display = 'none';
            return;
        }

        if (this.unreadCount > 0) {
            badge.innerText = this.unreadCount > 9 ? '9+' : this.unreadCount;
            badge.style.display = 'flex';
        } else {
            badge.style.display = 'none';
        }
    },

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    // --- UNREAD MESSAGE TRACKING ---

    async markMessagesAsRead() {
        const myFam = this.families.find(f => f.id === this.currentUser);
        if (!myFam) return;

        try {
            const familyRef = doc(db, "families", myFam.docId);
            await updateDoc(familyRef, {
                lastReadTimestamp: serverTimestamp()
            });
        } catch (e) {
            console.error("Error marking messages as read:", e);
        }
    },

    calculateUnreadCount() {
        const myFam = this.families.find(f => f.id === this.currentUser);
        if (!myFam) {
            this.unreadCount = 0;
            return;
        }

        // If no lastReadTimestamp, count all messages except our own
        if (!myFam.lastReadTimestamp) {
            this.unreadCount = this.messages.filter(msg => msg.senderId !== this.currentUser).length;
            return;
        }

        // Count messages newer than lastReadTimestamp, excluding our own messages
        const lastRead = myFam.lastReadTimestamp.toDate();
        this.unreadCount = this.messages.filter(msg => {
            if (!msg.timestamp) return false;
            if (msg.senderId === this.currentUser) return false; // Don't count our own messages
            const msgTime = msg.timestamp.toDate();
            return msgTime > lastRead;
        }).length;
    }
};

// Start
window.app.init();
