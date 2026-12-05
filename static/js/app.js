(() => {
    const API_BASE_URL = (window.location.origin && window.location.origin !== "null" && !window.location.protocol.startsWith("file"))
        ? `${window.location.origin}/api`
        : "http://127.0.0.1:5000/api";

    const SIDEBAR_TABS = ["feed", "directory", "mentorship", "chat", "career", "knowledge", "events", "profile"];

    const ROLE_PREVIEWS = {
        student: {
            title: "For Final-Year & Current Students",
            summary: "Find alumni mentors, prepare with company-specific interview blueprints, and request warm referrals.",
            points: [
                "Book 1:1 mock interviews & SOP reviews with verified seniors",
                "Access company prep notes, DSA blueprints, and webinar takeaways",
                "Request internal job referrals directly from alumni at hiring teams"
            ]
        },
        alumni: {
            title: "For Working Alumni & Founders",
            summary: "Reconnect with batchmates across cities, exchange real-time updates, and discover senior roles.",
            points: [
                "Search classmates by city, batch year, industry, and shared interests",
                "Join topic-based real-time chat lounges and chapter reunions",
                "Control directory visibility anytime with one-click privacy settings"
            ]
        },
        mentor: {
            title: "For Mentors & Knowledge Contributors",
            summary: "Give back a couple of hours a month through structured 1:1 sessions and career playbooks.",
            points: [
                "Publish your mentoring availability and specialty areas",
                "Manage upcoming 1:1 mentorship bookings in your right context panel",
                "Share technical guides and support student scholarship funds"
            ]
        },
        recruiter: {
            title: "For Hiring Managers & Referrers",
            summary: "Post vetted openings directly to trusted graduates and fast-track strong campus talent.",
            points: [
                "Post full-time roles and internships in seconds to the Career Hub",
                "Receive referral notifications from motivated candidates",
                "Host hiring info-sessions and alumni career roundtables"
            ]
        }
    };

    const CHAT_CHANNELS = [
        { id: "alumni-lounge", label: "# alumni-lounge", desc: "Open community discussions & city meetups" },
        { id: "career-referrals", label: "# career-referrals", desc: "Job openings, resume reviews & referral requests" },
        { id: "mentors-desk", label: "# mentors-desk", desc: "Guidance on MS/PhD, startups & interview prep" },
        { id: "sustainability-circle", label: "# sustainability-circle", desc: "CleanTech, Green Computing & campus giving" }
    ];

    const state = {
        user: null,
        activeTab: "feed",
        activeRolePreview: "student",
        activeChatChannel: "alumni-lounge",
        chatTimer: null,
        networking: [],
        jobs: [],
        mentorship: [],
        bookings: [],
        knowledge: [],
        achievements: [],
        events: [],
        giving: [],
        notifications: [],
        chatMessages: [],
        stats: {}
    };

    // ========================================================
    // UTILITIES & API
    // ========================================================
    const escapeHtml = (value = "") => String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

    const getToken = () => localStorage.getItem("alumni_sathi_token");

    function showToast(message, isError = false) {
        const region = document.getElementById("toastRegion");
        if (!region) return;
        const item = document.createElement("div");
        item.className = `toast-item${isError ? " error" : ""}`;
        item.textContent = message;
        region.appendChild(item);
        setTimeout(() => item.remove(), 3600);
    }

    async function apiRequest(path, options = {}) {
        const token = getToken();
        const response = await fetch(`${API_BASE_URL}${path}`, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
                ...(options.headers || {})
            }
        });
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.msg || "Request failed");
        }
        return data;
    }

    // ========================================================
    // THEME (DARK MODE) & LOW-DATA MODE
    // ========================================================
    function initPreferences() {
        const savedTheme = localStorage.getItem("alumni_sathi_theme") || "light";
        applyTheme(savedTheme, false);

        const savedLowData = localStorage.getItem("alumni_sathi_low_data");
        const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        applyLowData(savedLowData !== null ? savedLowData === "true" : prefersReduced, false);
    }

    function applyTheme(theme, notify = true) {
        const isDark = theme === "dark";
        document.body.classList.toggle("dark-mode", isDark);
        localStorage.setItem("alumni_sathi_theme", isDark ? "dark" : "light");

        document.querySelectorAll("[data-theme-toggle]").forEach(btn => {
            btn.textContent = isDark ? "☀️" : "🌙";
            btn.title = isDark ? "Switch to Light Mode" : "Switch to Dark Mode";
        });
        const profileToggle = document.getElementById("profileDarkModeToggle");
        if (profileToggle) profileToggle.checked = isDark;

        if (notify) {
            showToast(isDark ? "Blue & Black dark mode enabled." : "White & Blue light mode enabled.");
        }
    }

    function toggleTheme() {
        const next = document.body.classList.contains("dark-mode") ? "light" : "dark";
        applyTheme(next, true);
    }

    function applyLowData(enabled, notify = true) {
        document.body.classList.toggle("low-data", Boolean(enabled));
        localStorage.setItem("alumni_sathi_low_data", String(Boolean(enabled)));
        const toggle = document.getElementById("profileLowDataToggle");
        if (toggle) toggle.checked = Boolean(enabled);
        if (notify) {
            showToast(enabled ? "Low-Data & Reduced Motion mode enabled." : "Standard visual mode enabled.");
        }
    }

    // ========================================================
    // AUTH & SHELL SWITCHING (Guest vs 3-Column App Shell)
    // ========================================================
    function openAuthModal(tab = "login") {
        switchAuthTab(tab);
        document.getElementById("authModal").classList.add("open");
    }

    function closeAuthModal() {
        document.getElementById("authModal").classList.remove("open");
    }

    function switchAuthTab(tab) {
        const isReg = tab === "register";
        document.getElementById("authTabReg").classList.toggle("active", isReg);
        document.getElementById("authTabLogin").classList.toggle("active", !isReg);
        document.getElementById("authPaneRegister").classList.toggle("hidden", !isReg);
        document.getElementById("authPaneLogin").classList.toggle("hidden", isReg);
    }

    async function checkAuthAndMountShell(forceNavigateFeed = false) {
        const token = getToken();
        const guestShell = document.getElementById("guestShell");
        const appShell = document.getElementById("appShell");

        if (token) {
            try {
                const profile = await apiRequest("/user/profile");
                state.user = profile;
                guestShell.classList.add("hidden");
                appShell.classList.remove("hidden");

                const first = (profile.fullName || "Alumnus").split(" ")[0];
                document.getElementById("topUserName").textContent = first;
                document.getElementById("topUserInitial").textContent = first.charAt(0).toUpperCase();
                document.getElementById("sidebarUserBatch").textContent = `Class of ${profile.graduationYear || "N/A"}`;

                populateProfileForm(profile);
                updateRightContextPanel();

                await loadWorkspaceData();
                const targetTab = forceNavigateFeed ? "feed" : parseInitialTab();
                activateSidebarTab(targetTab);
                return true;
            } catch (err) {
                localStorage.removeItem("alumni_sathi_token");
            }
        }

        state.user = null;
        stopChatPolling();
        appShell.classList.add("hidden");
        guestShell.classList.remove("hidden");
        renderRolePreview(state.activeRolePreview);
        await loadGuestData();
        return false;
    }

    function logoutUser() {
        localStorage.removeItem("alumni_sathi_token");
        state.user = null;
        stopChatPolling();
        closeAllDropdowns();
        window.location.hash = "#/home";
        checkAuthAndMountShell(false);
        showToast("Signed out of Alumni Sathi.");
    }

    // ========================================================
    // GUEST LANDING + ROLE PREVIEW
    // ========================================================
    function renderRolePreview(roleKey) {
        state.activeRolePreview = ROLE_PREVIEWS[roleKey] ? roleKey : "student";
        document.querySelectorAll("[data-role-preview]").forEach(btn => {
            btn.classList.toggle("active", btn.dataset.rolePreview === state.activeRolePreview);
        });
        const data = ROLE_PREVIEWS[state.activeRolePreview];
        const container = document.getElementById("rolePreviewContent");
        if (!container) return;
        container.innerHTML = `
            <h3 style="font-size:1.08rem; margin-bottom:0.35rem;">${escapeHtml(data.title)}</h3>
            <p style="font-size:0.88rem; color:var(--text-muted);">${escapeHtml(data.summary)}</p>
            <ul class="role-detail-list">
                ${data.points.map(pt => `<li><span style="color:var(--accent); font-weight:700;">✓</span><span>${escapeHtml(pt)}</span></li>`).join("")}
            </ul>
        `;
    }

    async function loadGuestData() {
        try {
            const stats = await apiRequest("/stats");
            state.stats = stats;
            document.getElementById("guestStatAlumni").textContent = `${stats.activeAlumni || 120}+`;
            document.getElementById("guestStatJobs").textContent = `${stats.companiesConnected || 3}+`;
            document.getElementById("guestStatEvents").textContent = `${stats.eventsHosted || 2}+`;
        } catch (err) {
            // Keep static defaults
        }
    }

    // ========================================================
    // SIDEBAR NAVIGATION & ROUTE SYNC
    // ========================================================
    function parseInitialTab() {
        const hash = (window.location.hash || "").replace(/^#\/?/, "").toLowerCase();
        if (SIDEBAR_TABS.includes(hash)) return hash;
        const path = (window.location.pathname || "").replace(/^\/+|\/+$/g, "").toLowerCase();
        if (path === "jobs") return "career";
        if (path === "stories" || path === "home" || path === "dashboard") return "feed";
        if (SIDEBAR_TABS.includes(path)) return path;
        return "feed";
    }

    function activateSidebarTab(tabName) {
        const tab = SIDEBAR_TABS.includes(tabName) ? tabName : "feed";
        state.activeTab = tab;

        if (window.location.hash !== `#/${tab}`) {
            window.location.hash = `#/${tab}`;
        }

        document.querySelectorAll(".sidebar-link[data-tab]").forEach(btn => {
            btn.classList.toggle("active", btn.dataset.tab === tab);
        });

        document.querySelectorAll(".tab-view").forEach(view => {
            view.classList.toggle("active", view.id === `tab-${tab}`);
        });

        document.getElementById("leftSidebar").classList.remove("open");

        if (tab === "chat") {
            fetchChatMessages();
            startChatPolling();
        } else {
            stopChatPolling();
        }
    }

    // ========================================================
    // DATA LOADING & 8 INDEPENDENT VIEWS
    // ========================================================
    async function loadWorkspaceData() {
        await Promise.allSettled([
            fetchStats(),
            fetchNetworking(),
            fetchJobs(),
            fetchMentorship(),
            fetchBookings(),
            fetchKnowledge(),
            fetchAchievements(),
            fetchEvents(),
            fetchGiving(),
            fetchNotifications(),
            fetchChatMessages()
        ]);
        renderHomeFeed();
        updateRightContextPanel();
        updateSidebarCounts();
    }

    async function fetchStats() {
        try {
            state.stats = await apiRequest("/stats");
        } catch (e) {}
    }

    async function fetchNetworking() {
        try { state.networking = await apiRequest("/networking"); } catch (e) {}
        renderDirectory(state.networking);
    }

    async function fetchJobs() {
        try { state.jobs = await apiRequest("/jobs"); } catch (e) {}
        renderCareer(state.jobs);
    }

    async function fetchMentorship() {
        try { state.mentorship = await apiRequest("/mentorship"); } catch (e) {}
        renderMentorship(state.mentorship);
    }

    async function fetchBookings() {
        try { state.bookings = await apiRequest("/mentorship/bookings"); } catch (e) {}
        renderBookings();
        updateRightContextPanel();
    }

    async function fetchKnowledge() {
        try { state.knowledge = await apiRequest("/knowledge"); } catch (e) {}
        renderKnowledge(state.knowledge);
    }

    async function fetchAchievements() {
        try { state.achievements = await apiRequest("/achievements"); } catch (e) {}
        renderHomeFeed();
    }

    async function fetchEvents() {
        try { state.events = await apiRequest("/events"); } catch (e) {}
        renderEvents(state.events);
    }

    async function fetchGiving() {
        try { state.giving = await apiRequest("/giving"); } catch (e) {}
        renderGiving();
    }

    async function fetchNotifications() {
        try { state.notifications = await apiRequest("/notifications"); } catch (e) {}
        renderNotificationDropdown();
    }

    async function fetchChatMessages() {
        try {
            state.chatMessages = await apiRequest(`/chat/messages?channel=${encodeURIComponent(state.activeChatChannel)}`);
        } catch (e) {}
        renderChatView();
    }

    function startChatPolling() {
        stopChatPolling();
        state.chatTimer = setInterval(() => {
            if (state.user && state.activeTab === "chat") {
                fetchChatMessages();
            }
        }, 5000);
    }

    function stopChatPolling() {
        if (state.chatTimer) {
            clearInterval(state.chatTimer);
            state.chatTimer = null;
        }
    }

    function updateSidebarCounts() {
        const map = {
            countFeed: state.achievements.length + state.notifications.length,
            countDirectory: state.networking.length,
            countMentorship: state.mentorship.length,
            countCareer: state.jobs.length,
            countKnowledge: state.knowledge.length,
            countEvents: state.events.length
        };
        Object.entries(map).forEach(([id, val]) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        });
    }

    // --- 1. HOME FEED (Updates & Placement Stories) ---
    function renderHomeFeed() {
        const updatesEl = document.getElementById("feedUpdatesList");
        const storiesEl = document.getElementById("feedStoriesList");
        if (updatesEl) {
            const items = state.notifications.slice(0, 6);
            updatesEl.innerHTML = items.length ? items.map(n => `
                <div class="item-card">
                    <div class="item-card-head">
                        <div class="item-card-identity">
                            <div class="avatar-circle">🔔</div>
                            <div>
                                <div class="item-title">${escapeHtml(n.type || "Community Update")}</div>
                                <div class="item-subtitle">${n.createdAt ? new Date(n.createdAt).toLocaleString() : "Recent"}</div>
                            </div>
                        </div>
                        <span class="badge badge-accent">Live</span>
                    </div>
                    <div class="item-body">${escapeHtml(n.message)}</div>
                </div>
            `).join("") : `<div class="empty-box">No recent activity updates yet.</div>`;
        }

        if (storiesEl) {
            const stories = state.achievements;
            storiesEl.innerHTML = stories.length ? stories.map(st => `
                <div class="item-card">
                    <div class="item-card-head">
                        <div class="item-card-identity">
                            <div class="avatar-circle">🏆</div>
                            <div>
                                <div class="item-title">${escapeHtml(st.title)}</div>
                                <div class="item-subtitle">${escapeHtml(st.name)} • Class of ${escapeHtml(st.year)}</div>
                            </div>
                        </div>
                        <span class="badge">Placement / Honor</span>
                    </div>
                    <div class="item-body">${escapeHtml(st.description)}</div>
                </div>
            `).join("") : `<div class="empty-box">No placement or achievement stories yet.</div>`;
        }
    }

    // --- 2. MENTOR & ALUMNI DIRECTORY ---
    function renderDirectory(items) {
        const el = document.getElementById("directoryList");
        if (!el) return;
        if (!items || !items.length) {
            el.innerHTML = `<div class="empty-box">No alumni matched your filter.</div>`;
            return;
        }
        el.innerHTML = items.map(item => {
            const initials = (item.fullName || "AL").split(" ").map(p => p[0]).join("").slice(0, 2).toUpperCase();
            return `
                <div class="item-card">
                    <div class="item-card-head">
                        <div class="item-card-identity">
                            <div class="avatar-circle">${escapeHtml(initials)}</div>
                            <div>
                                <div class="item-title">${escapeHtml(item.fullName)}</div>
                                <div class="item-subtitle">🏢 ${escapeHtml(item.industry || "Not specified")} • 📍 ${escapeHtml(item.location || "Not specified")}</div>
                            </div>
                        </div>
                        <span class="badge badge-accent">Class of ${escapeHtml(item.graduationYear || "N/A")}</span>
                    </div>
                    <div class="item-body">${escapeHtml(item.bio || item.message || "Open to alumni connections and guidance.")}</div>
                    <div class="tag-list">${(item.interests || []).map(t => `<span class="tag">#${escapeHtml(t)}</span>`).join("")}</div>
                    <div class="item-foot">
                        <div style="display:flex; gap:0.5rem;">
                            <button class="btn btn-primary btn-sm" onclick="AlumniApp.connect('${escapeHtml(item.fullName)}')">Connect</button>
                            <button class="btn btn-secondary btn-sm" onclick="AlumniApp.openChatWith('${escapeHtml(item.fullName)}')">Message</button>
                        </div>
                        <span style="font-size:0.78rem; color:var(--text-muted);">Verified Alumni</span>
                    </div>
                </div>
            `;
        }).join("");
    }

    function filterDirectory() {
        const q = (document.getElementById("dirSearchInput").value || "").toLowerCase().trim();
        const industry = (document.getElementById("dirIndustryFilter").value || "").toLowerCase();
        const filtered = state.networking.filter(item => {
            const matchesQ = !q ||
                (item.fullName || "").toLowerCase().includes(q) ||
                (item.industry || "").toLowerCase().includes(q) ||
                (item.location || "").toLowerCase().includes(q) ||
                (item.interests || []).some(t => t.toLowerCase().includes(q));
            const matchesInd = !industry || (item.industry || "").toLowerCase().includes(industry);
            return matchesQ && matchesInd;
        });
        renderDirectory(filtered);
    }

    async function connect(targetName) {
        try {
            const res = await apiRequest("/networking/connect", {
                method: "POST",
                body: JSON.stringify({ targetName })
            });
            showToast(res.msg || `Connection request sent to ${targetName}.`);
            fetchNotifications();
        } catch (err) {
            showToast(err.message || "Could not send connection request.", true);
        }
    }

    // --- 3. 1:1 MENTORSHIP & BOOKINGS ---
    function renderMentorship(items) {
        const el = document.getElementById("mentorshipList");
        if (!el) return;
        if (!items || !items.length) {
            el.innerHTML = `<div class="empty-box">No mentors found matching your search.</div>`;
            return;
        }
        el.innerHTML = items.map(m => {
            const initials = (m.mentorName || "ME").split(" ").map(p => p[0]).join("").slice(0, 2).toUpperCase();
            return `
                <div class="item-card">
                    <div class="item-card-head">
                        <div class="item-card-identity">
                            <div class="avatar-circle">${escapeHtml(initials)}</div>
                            <div>
                                <div class="item-title">${escapeHtml(m.mentorName)}</div>
                                <div class="item-subtitle">🎯 ${escapeHtml(m.expertise)}</div>
                            </div>
                        </div>
                        <span class="badge badge-accent">⏱️ ${escapeHtml(m.availability)}</span>
                    </div>
                    <div class="item-body">${escapeHtml(m.description)}</div>
                    <div class="item-foot">
                        <button class="btn btn-primary btn-sm" onclick="AlumniApp.openBookingModal('${escapeHtml(m.mentorName)}', '${escapeHtml(m.expertise)}')">Book 1:1 Session</button>
                        <span style="font-size:0.78rem; color:var(--text-muted);">30-min Video / Audio</span>
                    </div>
                </div>
            `;
        }).join("");
    }

    function renderBookings() {
        const el = document.getElementById("myBookingsList");
        if (!el) return;
        if (!state.bookings.length) {
            el.innerHTML = `<div class="empty-box">No 1:1 sessions booked yet.</div>`;
            return;
        }
        el.innerHTML = state.bookings.map(b => `
            <div class="item-card">
                <div class="item-card-head">
                    <div>
                        <div class="item-title">${escapeHtml(b.mentorName)}</div>
                        <div class="item-subtitle">${escapeHtml(b.expertise || "Mentorship")} • ${escapeHtml(b.slot || "Scheduled")}</div>
                    </div>
                    <span class="badge badge-accent">${escapeHtml(b.status || "Confirmed")}</span>
                </div>
                <div class="item-body">${escapeHtml(b.topic || "1:1 Career Guidance")}</div>
            </div>
        `).join("");
    }

    function openBookingModal(mentorName, expertise) {
        document.getElementById("bookingMentorName").value = mentorName;
        document.getElementById("bookingExpertise").value = expertise;
        document.getElementById("bookingModalTitle").textContent = `Book 1:1 with ${mentorName}`;
        document.getElementById("bookingModal").classList.add("open");
    }

    function closeBookingModal() {
        document.getElementById("bookingModal").classList.remove("open");
    }

    // --- 4. REAL-TIME CHAT ---
    function renderChatView() {
        const channelListEl = document.getElementById("chatChannelList");
        const messagesEl = document.getElementById("chatMessagesList");
        const headTitle = document.getElementById("chatChannelTitle");
        const headDesc = document.getElementById("chatChannelDesc");

        if (channelListEl) {
            channelListEl.innerHTML = CHAT_CHANNELS.map(ch => `
                <button class="chat-channel-btn ${ch.id === state.activeChatChannel ? "active" : ""}" onclick="AlumniApp.selectChatChannel('${ch.id}')">
                    <span>${escapeHtml(ch.label)}</span>
                </button>
            `).join("");
        }

        const currentCh = CHAT_CHANNELS.find(c => c.id === state.activeChatChannel) || CHAT_CHANNELS[0];
        if (headTitle) headTitle.textContent = currentCh.label;
        if (headDesc) headDesc.textContent = currentCh.desc;

        if (messagesEl) {
            if (!state.chatMessages.length) {
                messagesEl.innerHTML = `<div class="empty-box">No messages in ${escapeHtml(currentCh.label)} yet. Start the conversation!</div>`;
            } else {
                messagesEl.innerHTML = state.chatMessages.map(msg => {
                    const isSelf = state.user && msg.senderName === state.user.fullName;
                    const time = msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Now";
                    return `
                        <div class="chat-bubble ${isSelf ? "self" : ""}">
                            <div class="chat-meta">
                                <strong>${escapeHtml(msg.senderName)}</strong>
                                <span>• ${escapeHtml(msg.senderRole || "Alumni")}</span>
                                <span>• ${escapeHtml(time)}</span>
                            </div>
                            <div style="font-size:0.9rem;">${escapeHtml(msg.message)}</div>
                        </div>
                    `;
                }).join("");
                messagesEl.scrollTop = messagesEl.scrollHeight;
            }
        }
    }

    function selectChatChannel(channelId) {
        state.activeChatChannel = channelId;
        fetchChatMessages();
    }

    function openChatWith(personName) {
        activateSidebarTab("chat");
        const input = document.getElementById("chatMessageInput");
        if (input) {
            input.value = `@${personName} `;
            input.focus();
        }
    }

    // --- 5. CAREER & REFERRAL HUB ---
    function renderCareer(jobs) {
        const el = document.getElementById("careerJobsList");
        if (!el) return;
        if (!jobs || !jobs.length) {
            el.innerHTML = `<div class="empty-box">No job opportunities matched your search.</div>`;
            return;
        }
        el.innerHTML = jobs.map(job => {
            const initials = (job.company || "CO").slice(0, 2).toUpperCase();
            const dateStr = job.postDate ? new Date(job.postDate).toLocaleDateString() : "Recent";
            return `
                <div class="item-card">
                    <div class="item-card-head">
                        <div class="item-card-identity">
                            <div class="avatar-circle">${escapeHtml(initials)}</div>
                            <div>
                                <div class="item-title">${escapeHtml(job.title)}</div>
                                <div class="item-subtitle">🏢 ${escapeHtml(job.company)} • 📍 ${escapeHtml(job.location)}</div>
                            </div>
                        </div>
                        <span class="badge">${escapeHtml(job.employmentType || "Full-time")}</span>
                    </div>
                    <div class="item-body">${escapeHtml(job.description)}</div>
                    <div class="item-foot">
                        <div style="display:flex; gap:0.5rem;">
                            <button class="btn btn-primary btn-sm" onclick="AlumniApp.requestReferral('${escapeHtml(job.title)}', '${escapeHtml(job.company)}', '${escapeHtml(job._id || "")}')">Request Referral</button>
                            <button class="btn btn-secondary btn-sm" onclick="AlumniApp.copyJobLink('${escapeHtml(job.title)}')">Copy Link</button>
                        </div>
                        <span style="font-size:0.78rem; color:var(--text-muted);">Posted ${dateStr}</span>
                    </div>
                </div>
            `;
        }).join("");
    }

    function filterCareer() {
        const q = (document.getElementById("careerSearchInput").value || "").toLowerCase().trim();
        const filtered = state.jobs.filter(j =>
            !q ||
            (j.title || "").toLowerCase().includes(q) ||
            (j.company || "").toLowerCase().includes(q) ||
            (j.location || "").toLowerCase().includes(q)
        );
        renderCareer(filtered);
    }

    async function requestReferral(title, company, jobId) {
        try {
            const res = await apiRequest("/jobs/referral", {
                method: "POST",
                body: JSON.stringify({ title, role: title, company, jobId })
            });
            showToast(res.msg || `Referral requested for ${title}!`);
            fetchNotifications();
        } catch (err) {
            showToast(err.message || "Could not submit referral request.", true);
        }
    }

    function copyJobLink(title) {
        if (navigator.clipboard) {
            navigator.clipboard.writeText(`${window.location.origin}/#/career - ${title}`);
            showToast("Job link copied to clipboard.");
        }
    }

    // --- 6. KNOWLEDGE & COMPANY PREP ---
    function renderKnowledge(items) {
        const el = document.getElementById("knowledgeList");
        if (!el) return;
        if (!items || !items.length) {
            el.innerHTML = `<div class="empty-box">No knowledge guides found.</div>`;
            return;
        }
        el.innerHTML = items.map((post, idx) => {
            const dateStr = post.createdAt ? new Date(post.createdAt).toLocaleDateString() : "Recent";
            return `
                <div class="item-card">
                    <div class="item-card-head">
                        <div class="item-card-identity">
                            <div class="avatar-circle">📚</div>
                            <div>
                                <div class="item-title">${escapeHtml(post.title)}</div>
                                <div class="item-subtitle">🏷️ ${escapeHtml(post.category)} • ✍️ ${escapeHtml(post.author || "Alumni")}</div>
                            </div>
                        </div>
                        <span class="badge">${dateStr}</span>
                    </div>
                    <div class="item-body">${escapeHtml(post.content)}</div>
                    <div class="item-foot">
                        <span class="badge badge-accent">Company &amp; Career Prep</span>
                        <button class="btn btn-secondary btn-sm" onclick="AlumniApp.readGuide(${idx})">Read Note</button>
                    </div>
                </div>
            `;
        }).join("");
    }

    function filterKnowledge() {
        const q = (document.getElementById("knowledgeSearchInput").value || "").toLowerCase().trim();
        const cat = (document.getElementById("knowledgeCatFilter").value || "").toLowerCase();
        const filtered = state.knowledge.filter(p => {
            const matchQ = !q || (p.title || "").toLowerCase().includes(q) || (p.content || "").toLowerCase().includes(q);
            const matchC = !cat || (p.category || "").toLowerCase().includes(cat);
            return matchQ && matchC;
        });
        renderKnowledge(filtered);
    }

    function readGuide(index) {
        const post = state.knowledge[index];
        if (!post) return;
        document.getElementById("guideReaderTitle").textContent = post.title;
        document.getElementById("guideReaderMeta").textContent = `${post.category} • By ${post.author || "Alumni"}`;
        document.getElementById("guideReaderContent").textContent = post.content;
        document.getElementById("guideReaderModal").classList.add("open");
    }

    // --- 7. EVENTS & REUNIONS ---
    function renderEvents(events) {
        const el = document.getElementById("eventsList");
        if (!el) return;
        if (!events || !events.length) {
            el.innerHTML = `<div class="empty-box">No upcoming events scheduled.</div>`;
            return;
        }
        el.innerHTML = events.map(ev => {
            const d = new Date(ev.date);
            const dateStr = isNaN(d.getTime()) ? String(ev.date || "Upcoming") : `${d.toLocaleDateString()} • ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
            return `
                <div class="item-card">
                    <div class="item-card-head">
                        <div class="item-card-identity">
                            <div class="avatar-circle">📅</div>
                            <div>
                                <div class="item-title">${escapeHtml(ev.title)}</div>
                                <div class="item-subtitle">🗓️ ${escapeHtml(dateStr)} • 📍 ${escapeHtml(ev.location)}</div>
                            </div>
                        </div>
                        <span class="badge badge-accent">Upcoming</span>
                    </div>
                    <div class="item-body">${escapeHtml(ev.description)}</div>
                    <div class="item-foot">
                        <button class="btn btn-primary btn-sm" onclick="AlumniApp.rsvpEvent('${escapeHtml(ev.title)}')">Confirm RSVP</button>
                        <span style="font-size:0.78rem; color:var(--text-muted);">Host: ${escapeHtml(ev.postedBy || "Alumni Office")}</span>
                    </div>
                </div>
            `;
        }).join("");
    }

    async function rsvpEvent(title) {
        try {
            const res = await apiRequest("/events/rsvp", {
                method: "POST",
                body: JSON.stringify({ title })
            });
            showToast(res.msg || `RSVP confirmed for ${title}!`);
            fetchNotifications();
        } catch (err) {
            showToast(err.message || "Could not confirm RSVP.", true);
        }
    }

    // --- 8. MY PROFILE, PRIVACY & GIVING ---
    function populateProfileForm(profile) {
        document.getElementById("profFullName").value = profile.fullName || "";
        document.getElementById("profEmail").value = profile.email || "";
        document.getElementById("profGradYear").value = profile.graduationYear || "";
        document.getElementById("profIndustry").value = profile.industry === "Not specified" ? "" : (profile.industry || "");
        document.getElementById("profLocation").value = profile.location === "Not specified" ? "" : (profile.location || "");
        document.getElementById("profInterests").value = (profile.interests || []).join(", ");
        document.getElementById("profVisibility").value = profile.visibility || "public";
    }

    function renderGiving() {
        const el = document.getElementById("givingCampaignsList");
        const select = document.getElementById("givingSelect");
        if (select) {
            select.innerHTML = state.giving.map(g => `<option value="${escapeHtml(g._id || "general")}">${escapeHtml(g.title)}</option>`).join("");
        }
        if (!el) return;
        el.innerHTML = state.giving.map(c => {
            const raised = Number(c.raised || 0);
            const goal = Math.max(Number(c.goal || 1), 1);
            const pct = Math.min(100, Math.round((raised / goal) * 100));
            return `
                <div class="item-card">
                    <div class="item-card-head">
                        <div class="item-title">${escapeHtml(c.title)}</div>
                        <span class="badge badge-accent">${pct}% funded</span>
                    </div>
                    <div class="item-body">${escapeHtml(c.description)}</div>
                    <div>
                        <div style="display:flex; justify-content:space-between; font-size:0.8rem; margin-bottom:0.35rem;">
                            <strong>₹${raised.toLocaleString("en-IN")}</strong>
                            <span style="color:var(--text-muted);">Goal: ₹${goal.toLocaleString("en-IN")}</span>
                        </div>
                        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
                    </div>
                </div>
            `;
        }).join("");
    }

    // ========================================================
    // TOP BAR: GLOBAL SEARCH, NOTIF DROPDOWN, USER MENU
    // ========================================================
    function handleGlobalSearch(query) {
        const dropdown = document.getElementById("globalSearchDropdown");
        const q = (query || "").toLowerCase().trim();
        if (!q) {
            dropdown.classList.add("hidden");
            dropdown.innerHTML = "";
            return;
        }

        const results = [];
        state.networking.forEach(a => {
            if ((a.fullName || "").toLowerCase().includes(q) || (a.industry || "").toLowerCase().includes(q) || (a.location || "").toLowerCase().includes(q)) {
                results.push({ type: "Alumni", label: a.fullName, sub: `${a.industry || ""} • ${a.location || ""}`, tab: "directory" });
            }
        });
        state.jobs.forEach(j => {
            if ((j.title || "").toLowerCase().includes(q) || (j.company || "").toLowerCase().includes(q)) {
                results.push({ type: "Job", label: j.title, sub: `${j.company} • ${j.location}`, tab: "career" });
            }
        });
        state.mentorship.forEach(m => {
            if ((m.mentorName || "").toLowerCase().includes(q) || (m.expertise || "").toLowerCase().includes(q)) {
                results.push({ type: "Mentor", label: m.mentorName, sub: m.expertise, tab: "mentorship" });
            }
        });
        state.knowledge.forEach(k => {
            if ((k.title || "").toLowerCase().includes(q) || (k.category || "").toLowerCase().includes(q)) {
                results.push({ type: "Guide", label: k.title, sub: k.category, tab: "knowledge" });
            }
        });

        if (!results.length) {
            dropdown.innerHTML = `<div style="padding:0.75rem; font-size:0.85rem; color:var(--text-muted);">No matching alumni, companies, or jobs.</div>`;
        } else {
            dropdown.innerHTML = results.slice(0, 8).map(r => `
                <button class="search-result-item" onclick="AlumniApp.jumpToSearchResult('${r.tab}')">
                    <div>
                        <div style="font-size:0.87rem; font-weight:600;">${escapeHtml(r.label)}</div>
                        <div style="font-size:0.76rem; color:var(--text-muted);">${escapeHtml(r.sub)}</div>
                    </div>
                    <span class="badge badge-accent">${escapeHtml(r.type)}</span>
                </button>
            `).join("");
        }
        dropdown.classList.remove("hidden");
    }

    function jumpToSearchResult(tab) {
        document.getElementById("globalSearchDropdown").classList.add("hidden");
        activateSidebarTab(tab);
    }

    function renderNotificationDropdown() {
        const badge = document.getElementById("topNotifBadge");
        const list = document.getElementById("notifDropdownList");
        if (badge) badge.textContent = state.notifications.length;
        if (!list) return;
        list.innerHTML = state.notifications.slice(0, 6).map(n => `
            <div class="notif-dropdown-row">
                <div style="font-weight:600; margin-bottom:0.15rem;">${escapeHtml(n.type || "Update")}</div>
                <div style="color:var(--text-muted);">${escapeHtml(n.message)}</div>
            </div>
        `).join("") || `<div style="padding:0.65rem; font-size:0.84rem; color:var(--text-muted);">All caught up!</div>`;
    }

    function toggleDropdown(id) {
        const target = document.getElementById(id);
        const wasHidden = target.classList.contains("hidden");
        closeAllDropdowns();
        if (wasHidden) target.classList.remove("hidden");
    }

    function closeAllDropdowns() {
        document.getElementById("notifDropdown")?.classList.add("hidden");
        document.getElementById("userMenuDropdown")?.classList.add("hidden");
        document.getElementById("globalSearchDropdown")?.classList.add("hidden");
    }

    // ========================================================
    // RIGHT CONTEXT PANEL
    // ========================================================
    function updateRightContextPanel() {
        if (!state.user) return;
        // 1. Profile Completion Bar
        const checks = [
            Boolean(state.user.fullName),
            Boolean(state.user.graduationYear),
            Boolean(state.user.industry && state.user.industry !== "Not specified"),
            Boolean(state.user.location && state.user.location !== "Not specified"),
            Boolean(state.user.interests && state.user.interests.length > 0)
        ];
        const pct = Math.round((checks.filter(Boolean).length / checks.length) * 100);
        document.getElementById("profileCompletionPct").textContent = `${pct}%`;
        document.getElementById("profileCompletionFill").style.width = `${pct}%`;
        document.getElementById("profileCompletionHint").textContent = pct === 100
            ? "Your profile is fully optimized for alumni matching."
            : "Add industry, city & interests to boost mentor matches.";

        // 2. Upcoming Mentorship Sessions
        const sessionsEl = document.getElementById("rightUpcomingSessions");
        if (sessionsEl) {
            const topSessions = state.bookings.slice(0, 3);
            sessionsEl.innerHTML = topSessions.length ? topSessions.map(s => `
                <div class="session-mini-card">
                    <div style="font-weight:700;">${escapeHtml(s.mentorName)}</div>
                    <div style="color:var(--text-muted);">${escapeHtml(s.slot || "Scheduled")} • ${escapeHtml(s.status || "Confirmed")}</div>
                </div>
            `).join("") : `<div style="font-size:0.82rem; color:var(--text-muted);">No sessions booked yet.</div>`;
        }

        // 3. Alumni Active Now
        const activeEl = document.getElementById("rightActiveAlumni");
        if (activeEl) {
            const activeList = state.networking.slice(0, 4);
            activeEl.innerHTML = activeList.map(a => `
                <div class="active-alumni-row">
                    <div style="display:flex; align-items:center; gap:0.55rem; min-width:0;">
                        <span class="online-dot" title="Active now"></span>
                        <div style="min-width:0;">
                            <div style="font-size:0.84rem; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(a.fullName)}</div>
                            <div style="font-size:0.75rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(a.industry || "Alumni")}</div>
                        </div>
                    </div>
                    <button class="btn btn-secondary btn-sm" onclick="AlumniApp.openChatWith('${escapeHtml(a.fullName)}')">Chat</button>
                </div>
            `).join("");
        }
    }

    // ========================================================
    // FORM SUBMISSIONS
    // ========================================================
    function bindFormHandlers() {
        document.getElementById("registerForm")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            try {
                const res = await fetch(`${API_BASE_URL}/alumni/register`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        fullName: document.getElementById("regName").value,
                        email: document.getElementById("regEmail").value,
                        graduationYear: document.getElementById("regYear").value,
                        password: document.getElementById("regPassword").value,
                        industry: document.getElementById("regIndustry").value || "Not specified",
                        location: document.getElementById("regLocation").value || "Not specified"
                    })
                });
                const data = await res.json();
                if (!res.ok) return showToast(data.msg || "Registration failed", true);
                if (data.token) {
                    localStorage.setItem("alumni_sathi_token", data.token);
                    closeAuthModal();
                    e.target.reset();
                    await checkAuthAndMountShell(true);
                    showToast("Welcome to Alumni Sathi!");
                } else {
                    switchAuthTab("login");
                    showToast("Registered! Please sign in.");
                }
            } catch (err) {
                showToast("Could not connect to server.", true);
            }
        });

        document.getElementById("loginForm")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            try {
                const res = await fetch(`${API_BASE_URL}/alumni/login`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        email: document.getElementById("loginEmail").value,
                        password: document.getElementById("loginPassword").value
                    })
                });
                const data = await res.json();
                if (!res.ok) return showToast(data.msg || "Invalid credentials", true);
                localStorage.setItem("alumni_sathi_token", data.token);
                closeAuthModal();
                e.target.reset();
                await checkAuthAndMountShell(true);
                showToast("Signed in successfully.");
            } catch (err) {
                showToast("Server connection error.", true);
            }
        });

        document.getElementById("feedMilestoneForm")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            try {
                const res = await apiRequest("/achievements", {
                    method: "POST",
                    body: JSON.stringify({
                        name: document.getElementById("achName").value,
                        year: document.getElementById("achYear").value,
                        title: document.getElementById("achTitle").value,
                        description: document.getElementById("achDesc").value
                    })
                });
                showToast(res.msg || "Story published to Home Feed!");
                e.target.reset();
                await Promise.all([fetchAchievements(), fetchNotifications()]);
            } catch (err) {
                showToast(err.message || "Failed to publish story.", true);
            }
        });

        document.getElementById("mentorOfferForm")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            try {
                const res = await apiRequest("/mentorship", {
                    method: "POST",
                    body: JSON.stringify({
                        expertise: document.getElementById("mentorExpertiseInput").value,
                        availability: document.getElementById("mentorAvailInput").value,
                        description: document.getElementById("mentorDescInput").value
                    })
                });
                showToast(res.msg || "Mentor profile published!");
                e.target.reset();
                await Promise.all([fetchMentorship(), fetchNotifications()]);
            } catch (err) {
                showToast(err.message || "Failed to register mentor.", true);
            }
        });

        document.getElementById("bookingConfirmForm")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            try {
                const res = await apiRequest("/mentorship/request", {
                    method: "POST",
                    body: JSON.stringify({
                        mentorName: document.getElementById("bookingMentorName").value,
                        expertise: document.getElementById("bookingExpertise").value,
                        slot: document.getElementById("bookingSlot").value,
                        topic: document.getElementById("bookingTopic").value
                    })
                });
                showToast(res.msg || "1:1 Session booked!");
                closeBookingModal();
                e.target.reset();
                await Promise.all([fetchBookings(), fetchNotifications()]);
            } catch (err) {
                showToast(err.message || "Could not book session.", true);
            }
        });

        document.getElementById("chatForm")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const input = document.getElementById("chatMessageInput");
            const message = (input.value || "").trim();
            if (!message) return;
            try {
                await apiRequest("/chat/messages", {
                    method: "POST",
                    body: JSON.stringify({
                        channel: state.activeChatChannel,
                        message
                    })
                });
                input.value = "";
                await fetchChatMessages();
            } catch (err) {
                showToast(err.message || "Failed to send message.", true);
            }
        });

        document.getElementById("jobPostForm")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            try {
                const res = await apiRequest("/jobs", {
                    method: "POST",
                    body: JSON.stringify({
                        title: document.getElementById("jobTitleInput").value,
                        company: document.getElementById("jobCompanyInput").value,
                        location: document.getElementById("jobLocationInput").value,
                        employmentType: document.getElementById("jobTypeInput").value,
                        description: document.getElementById("jobDescInput").value
                    })
                });
                showToast(res.msg || "Job posted to Career Hub!");
                e.target.reset();
                await Promise.all([fetchJobs(), fetchNotifications()]);
                updateSidebarCounts();
            } catch (err) {
                showToast(err.message || "Failed to post job.", true);
            }
        });

        document.getElementById("knowledgePostForm")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            try {
                const res = await apiRequest("/knowledge", {
                    method: "POST",
                    body: JSON.stringify({
                        title: document.getElementById("knowTitleInput").value,
                        category: document.getElementById("knowCategoryInput").value,
                        content: document.getElementById("knowContentInput").value
                    })
                });
                showToast(res.msg || "Prep guide published!");
                e.target.reset();
                await Promise.all([fetchKnowledge(), fetchNotifications()]);
                updateSidebarCounts();
            } catch (err) {
                showToast(err.message || "Failed to publish guide.", true);
            }
        });

        document.getElementById("eventCreateForm")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            try {
                const res = await apiRequest("/events", {
                    method: "POST",
                    body: JSON.stringify({
                        title: document.getElementById("eventTitleInput").value,
                        date: document.getElementById("eventDateInput").value,
                        location: document.getElementById("eventLocationInput").value,
                        description: document.getElementById("eventDescInput").value
                    })
                });
                showToast(res.msg || "Event published!");
                e.target.reset();
                await Promise.all([fetchEvents(), fetchNotifications()]);
                updateSidebarCounts();
            } catch (err) {
                showToast(err.message || "Failed to publish event.", true);
            }
        });

        document.getElementById("profileUpdateForm")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            try {
                const res = await apiRequest("/user/profile", {
                    method: "PUT",
                    body: JSON.stringify({
                        fullName: document.getElementById("profFullName").value,
                        graduationYear: document.getElementById("profGradYear").value,
                        industry: document.getElementById("profIndustry").value,
                        location: document.getElementById("profLocation").value,
                        interests: document.getElementById("profInterests").value,
                        visibility: document.getElementById("profVisibility").value
                    })
                });
                showToast(res.msg || "Profile & privacy updated.");
                await checkAuthAndMountShell(false);
            } catch (err) {
                showToast(err.message || "Could not update profile.", true);
            }
        });

        document.getElementById("givingDonateForm")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const amount = Number(document.getElementById("givingAmountInput").value || 0);
            const campaignId = document.getElementById("givingSelect").value || "general";
            if (!amount || amount <= 0) return showToast("Enter a valid INR amount.", true);
            try {
                const res = await apiRequest(`/giving/${campaignId}/donate`, {
                    method: "POST",
                    body: JSON.stringify({ amount })
                });
                showToast(res.msg || "Contribution recorded!");
                e.target.reset();
                await Promise.all([fetchGiving(), fetchNotifications()]);
            } catch (err) {
                showToast(err.message || "Contribution failed.", true);
            }
        });
    }

    // Global Event Listeners
    document.addEventListener("click", (e) => {
        if (!e.target.closest(".dropdown-anchor") && !e.target.closest(".global-search-wrap")) {
            closeAllDropdowns();
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            closeAuthModal();
            closeBookingModal();
            document.getElementById("guideReaderModal")?.classList.remove("open");
            closeAllDropdowns();
        }
    });

    window.addEventListener("hashchange", () => {
        if (state.user) {
            activateSidebarTab(parseInitialTab());
        }
    });

    window.addEventListener("load", () => {
        initPreferences();
        bindFormHandlers();
        checkAuthAndMountShell(false);
    });

    window.AlumniApp = {
        toggleTheme,
        applyLowData,
        openAuthModal,
        closeAuthModal,
        switchAuthTab,
        renderRolePreview,
        activateSidebarTab,
        toggleSidebarMobile: () => document.getElementById("leftSidebar").classList.toggle("open"),
        toggleDropdown,
        handleGlobalSearch,
        jumpToSearchResult,
        filterDirectory,
        connect,
        openBookingModal,
        closeBookingModal,
        selectChatChannel,
        openChatWith,
        filterCareer,
        requestReferral,
        copyJobLink,
        filterKnowledge,
        readGuide,
        rsvpEvent,
        logoutUser
    };
})();
