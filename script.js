/* ═══════════════════════════════════════════════════════════
   ToolShare — script.js
   All data is stored in localStorage.
   Keys used:
     - "ts_tools"       : array of tool objects
     - "ts_requests"    : array of borrow request objects
     - "ts_session"     : current logged-in user object
═══════════════════════════════════════════════════════════ */

/* ──────────────────────────────────────
   0. USERS & AUTH
   Hardcoded sample accounts. In a real
   app these would live on a server.
────────────────────────────────────── */

/** Sample user accounts (username → { password, role, displayName }) */
const USERS = {
  owner1:    { password: 'owner123',  role: 'owner',    displayName: 'Alex (Owner)'    },
  owner2:    { password: 'owner456',  role: 'owner',    displayName: 'Jordan (Owner)'  },
  borrower1: { password: 'borrow123', role: 'borrower', displayName: 'Sam (Borrower)'  },
  borrower2: { password: 'borrow456', role: 'borrower', displayName: 'Taylor (Borrower)' },
};

/** Load the current session from localStorage. */
function getSession() {
  return JSON.parse(localStorage.getItem('ts_session') || 'null');
}

/** Save a session object to localStorage. */
function saveSession(user) {
  localStorage.setItem('ts_session', JSON.stringify(user));
}

/** Clear session (logout). */
function clearSession() {
  localStorage.removeItem('ts_session');
}

/**
 * Handle login form submission.
 * Validates credentials, saves session, transitions to app.
 */
function handleLogin(event) {
  event.preventDefault();
  const username = document.getElementById('loginUsername').value.trim().toLowerCase();
  const password = document.getElementById('loginPassword').value;
  const errorEl  = document.getElementById('loginError');

  errorEl.textContent = '';

  // Lookup user
  const user = USERS[username];

  if (!user || user.password !== password) {
    errorEl.textContent = '✖ Incorrect username or password. Please try again.';
    document.getElementById('loginPassword').value = '';
    return;
  }

  // Save session
  saveSession({ username, role: user.role, displayName: user.displayName });

  // Animate out login page, show app
  transitionToApp(user.role, user.displayName);
}

/** Handle logout — clear session, show login page. */
function handleLogout() {
  clearSession();
  showLoginPage();
}

/** Show login page and hide app. */
function showLoginPage() {
  document.getElementById('loginPage').style.display = 'flex';
  document.getElementById('appRoot').className = 'app-hidden';
  document.getElementById('loginUsername').value = '';
  document.getElementById('loginPassword').value = '';
  document.getElementById('loginError').textContent = '';
}

/**
 * Animate login page out and reveal the main app.
 * @param {'owner'|'borrower'} role
 * @param {string} displayName
 */
function transitionToApp(role, displayName) {
  const loginEl = document.getElementById('loginPage');
  loginEl.style.transition = 'opacity .35s ease, transform .35s ease';
  loginEl.style.opacity = '0';
  loginEl.style.transform = 'scale(1.04)';

  setTimeout(() => {
    loginEl.style.display = 'none';
    loginEl.style.opacity = '';
    loginEl.style.transform = '';

    // Show app
    document.getElementById('appRoot').className = 'app-visible';

    // Set role (the role toggle will reflect this)
    switchRole(role);

    // Disable the opposite role toggle button for logged-in user
    enforceRoleAccess(role);

    // Update header user chip
    document.getElementById('headerUser').innerHTML =
      `👤 <strong>${displayName}</strong>`;

    // Seed and render
    seedDemoData();
    renderOwnerTools();
    renderOwnerRequests();
    renderBrowse();
    renderBorrowerHistory();
  }, 350);
}

/**
 * Prevent the user from switching to the opposite role.
 * A borrower should not access owner controls and vice-versa.
 * @param {'owner'|'borrower'} role
 */
function enforceRoleAccess(role) {
  const ownerBtn    = document.getElementById('ownerBtn');
  const borrowerBtn = document.getElementById('borrowerBtn');
  if (role === 'owner') {
    borrowerBtn.disabled = true;
    borrowerBtn.title    = 'You are logged in as Owner';
    borrowerBtn.style.opacity = '.35';
    borrowerBtn.style.cursor  = 'not-allowed';
  } else {
    ownerBtn.disabled = true;
    ownerBtn.title    = 'You are logged in as Borrower';
    ownerBtn.style.opacity = '.35';
    ownerBtn.style.cursor  = 'not-allowed';
  }
}

/** Toggle password field visibility. */
function togglePw() {
  const inp = document.getElementById('loginPassword');
  inp.type = inp.type === 'password' ? 'text' : 'password';
}


/* ──────────────────────────────────────
   1. DATA HELPERS
   Read / write localStorage safely.
────────────────────────────────────── */

/** Load tools array from localStorage (or empty array). */
function getTools() {
  return JSON.parse(localStorage.getItem('ts_tools') || '[]');
}

/** Persist tools array to localStorage. */
function saveTools(tools) {
  localStorage.setItem('ts_tools', JSON.stringify(tools));
}

/** Load requests array from localStorage (or empty array). */
function getRequests() {
  return JSON.parse(localStorage.getItem('ts_requests') || '[]');
}

/** Persist requests array to localStorage. */
function saveRequests(requests) {
  localStorage.setItem('ts_requests', JSON.stringify(requests));
}

/** Generate a simple unique ID (timestamp + random). */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}


/* ──────────────────────────────────────
   2. ROLE SWITCHING
   Toggle between Owner and Borrower views.
────────────────────────────────────── */

let currentRole = 'owner'; // default role on page load

/**
 * Switch the active role panel and update header styling.
 * @param {'owner'|'borrower'} role
 */
function switchRole(role) {
  currentRole = role;

  // Update panel visibility
  document.getElementById('ownerPanel').classList.toggle('active', role === 'owner');
  document.getElementById('borrowerPanel').classList.toggle('active', role === 'borrower');

  // Update role button styles
  document.getElementById('ownerBtn').classList.toggle('active', role === 'owner');
  document.getElementById('borrowerBtn').classList.toggle('active', role === 'borrower');

  // Update header badge text
  document.getElementById('roleBadge').textContent =
    role === 'owner' ? 'Owner Mode' : 'Borrower Mode';

  // Re-render the appropriate views
  if (role === 'owner') {
    renderOwnerTools();
    renderOwnerRequests();
  } else {
    renderBrowse();
    renderBorrowerHistory();
  }
}


/* ──────────────────────────────────────
   3. TAB NAVIGATION
   Show the selected tab within a panel.
────────────────────────────────────── */

/**
 * Activate a tab pane and refresh its content.
 * @param {'owner'|'borrower'} panel  - which panel
 * @param {string} tabId              - tab identifier (e.g. 'addTool')
 */
function showTab(panel, tabId) {
  const panelEl = document.getElementById(panel + 'Panel');

  // Deactivate all tab buttons and panes inside this panel
  panelEl.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  panelEl.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));

  // Activate the clicked button (by index match)
  const panes = panelEl.querySelectorAll('.tab-pane');
  const tabs  = panelEl.querySelectorAll('.tab-btn');
  const paneIds = Array.from(panes).map(p => p.id.split('-')[1]);
  const idx = paneIds.indexOf(tabId);

  if (idx !== -1) {
    panes[idx].classList.add('active');
    tabs[idx].classList.add('active');
  }

  // Refresh the relevant list
  const refreshMap = {
    'myTools':    renderOwnerTools,
    'requests':   renderOwnerRequests,
    'browse':     renderBrowse,
    'myBorrows':  renderBorrowerHistory,
  };
  if (refreshMap[tabId]) refreshMap[tabId]();
}


/* ──────────────────────────────────────
   4. OWNER — ADD TOOL
────────────────────────────────────── */

/**
 * Handle the Add Tool form submission.
 * Creates a new tool object and stores it.
 */
function addTool(event) {
  event.preventDefault();

  const name      = document.getElementById('toolName').value.trim();
  const category  = document.getElementById('toolCategory').value;
  const condition = document.getElementById('toolCondition').value;
  const desc      = document.getElementById('toolDesc').value.trim();

  // Build tool object
  const tool = {
    id:        uid(),
    name,
    category,
    condition,
    desc,
    status:    'Available',   // 'Available' | 'Borrowed'
    createdAt: new Date().toLocaleDateString(),
  };

  const tools = getTools();
  tools.push(tool);
  saveTools(tools);

  document.getElementById('addToolForm').reset();
  showToast(`✅ "${name}" added successfully!`);
  renderOwnerTools();
}


/* ──────────────────────────────────────
   5. OWNER — RENDER MY TOOLS
────────────────────────────────────── */

/** Render the tool cards in the Owner's "My Tools" tab. */
function renderOwnerTools() {
  const tools  = getTools();
  const container = document.getElementById('ownerToolsList');

  if (tools.length === 0) {
    container.innerHTML = emptyState('🔧', 'No tools added yet. Go to Add Tool to list your first tool!');
    return;
  }

  container.innerHTML = tools.map(tool => `
    <div class="tool-card">
      <div class="tool-card-header">
        <span class="tool-name">${escHtml(tool.name)}</span>
        <span class="badge ${tool.status === 'Available' ? 'badge-available' : 'badge-borrowed'}">
          ${tool.status}
        </span>
      </div>
      <div class="tool-meta">
        <span class="pill">📂 ${escHtml(tool.category)}</span>
        <span class="pill">⭐ ${escHtml(tool.condition)}</span>
        <span class="pill">📅 ${tool.createdAt}</span>
      </div>
      <p class="tool-desc">${escHtml(tool.desc)}</p>
    </div>
  `).join('');
}


/* ──────────────────────────────────────
   6. OWNER — RENDER BORROW REQUESTS
────────────────────────────────────── */

/** Render all borrow requests that belong to the owner's tools. */
function renderOwnerRequests() {
  const requests = getRequests();
  const tools    = getTools();
  const container = document.getElementById('ownerRequestsList');

  if (requests.length === 0) {
    container.innerHTML = emptyState('📋', 'No borrow requests yet. Share your tools to receive requests!');
    return;
  }

  // Sort: pending first, then by date descending
  const sorted = [...requests].sort((a, b) => {
    if (a.status === 'Pending' && b.status !== 'Pending') return -1;
    if (b.status === 'Pending' && a.status !== 'Pending') return  1;
    return new Date(b.requestedAt) - new Date(a.requestedAt);
  });

  container.innerHTML = sorted.map(req => {
    const tool = tools.find(t => t.id === req.toolId);
    const toolName = tool ? tool.name : '(deleted tool)';

    // Build action buttons depending on current status
    let actions = '';
    if (req.status === 'Pending') {
      actions = `
        <button class="btn btn-approve" onclick="handleRequest('${req.id}', 'approve')">✔ Approve</button>
        <button class="btn btn-reject"  onclick="handleRequest('${req.id}', 'reject')">✘ Reject</button>
      `;
    }

    return `
      <div class="request-card">
        <div class="request-info">
          <h4>${escHtml(toolName)}</h4>
          <div class="request-meta">
            <span>👤 ${escHtml(req.borrowerName)}</span>
            <span>📅 ${req.startDate} → ${req.endDate}</span>
            <span>🕒 Requested: ${req.requestedAt}</span>
          </div>
        </div>
        <div class="request-actions">
          <span class="status-badge status-${req.status.toLowerCase()}">${req.status}</span>
          ${actions}
        </div>
      </div>
    `;
  }).join('');
}

/**
 * Approve or reject a borrow request.
 * If approved, the tool's status is set to 'Borrowed'.
 * If rejected, no tool status change occurs.
 * @param {string} reqId  - request id
 * @param {'approve'|'reject'} action
 */
function handleRequest(reqId, action) {
  const requests = getRequests();
  const tools    = getTools();

  const req = requests.find(r => r.id === reqId);
  if (!req) return;

  if (action === 'approve') {
    req.status = 'Approved';

    // Mark the tool as Borrowed
    const tool = tools.find(t => t.id === req.toolId);
    if (tool) tool.status = 'Borrowed';

    saveTools(tools);
    showToast(`✅ Request approved for "${req.borrowerName}"`);
  } else {
    req.status = 'Rejected';
    showToast(`❌ Request rejected.`);
  }

  saveRequests(requests);
  renderOwnerRequests();
  renderOwnerTools();
}


/* ──────────────────────────────────────
   7. BORROWER — BROWSE & SEARCH
────────────────────────────────────── */

/** Render the tool grid in the Borrower's Browse tab, applying search/filter. */
function renderBrowse() {
  const tools     = getTools();
  const searchVal = document.getElementById('searchInput').value.toLowerCase();
  const catFilter = document.getElementById('filterCategory').value;
  const stsFilter = document.getElementById('filterStatus').value;

  // Apply filters
  const filtered = tools.filter(tool => {
    const matchSearch = !searchVal ||
      tool.name.toLowerCase().includes(searchVal) ||
      tool.desc.toLowerCase().includes(searchVal);
    const matchCat = !catFilter || tool.category === catFilter;
    const matchSts = !stsFilter || tool.status  === stsFilter;
    return matchSearch && matchCat && matchSts;
  });

  const container = document.getElementById('borrowerToolsList');

  if (filtered.length === 0) {
    container.innerHTML = emptyState('🔍', 'No tools match your search. Try adjusting the filters!');
    return;
  }

  container.innerHTML = filtered.map(tool => `
    <div class="tool-card">
      <div class="tool-card-header">
        <span class="tool-name">${escHtml(tool.name)}</span>
        <span class="badge ${tool.status === 'Available' ? 'badge-available' : 'badge-borrowed'}">
          ${tool.status}
        </span>
      </div>
      <div class="tool-meta">
        <span class="pill">📂 ${escHtml(tool.category)}</span>
        <span class="pill">⭐ ${escHtml(tool.condition)}</span>
      </div>
      <p class="tool-desc">${escHtml(tool.desc)}</p>
      <button
        class="btn btn-request"
        onclick="openRequestModal('${tool.id}', '${escHtml(tool.name)}')"
        ${tool.status === 'Borrowed' ? 'disabled title="This tool is currently borrowed"' : ''}
      >
        ${tool.status === 'Available' ? '📤 Request to Borrow' : '🚫 Currently Borrowed'}
      </button>
    </div>
  `).join('');
}


/* ──────────────────────────────────────
   8. BORROWER — REQUEST MODAL
────────────────────────────────────── */

/** Open the borrow request modal for a specific tool. */
function openRequestModal(toolId, toolName) {
  document.getElementById('requestToolId').value = toolId;
  document.getElementById('modalToolName').textContent = toolName;
  document.getElementById('borrowerName').value = '';
  document.getElementById('startDate').value = '';
  document.getElementById('endDate').value   = '';
  document.getElementById('dateError').textContent = '';

  // Set minimum date to today
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('startDate').min = today;
  document.getElementById('endDate').min   = today;

  document.getElementById('requestModal').classList.add('open');
}

/** Close the modal when clicking the overlay background. */
function closeModal(event) {
  if (event.target === document.getElementById('requestModal')) {
    closeRequestModal();
  }
}

/** Close the borrow request modal. */
function closeRequestModal() {
  document.getElementById('requestModal').classList.remove('open');
}

/**
 * Submit a borrow request.
 * Validates dates and checks for overlapping bookings.
 */
function submitRequest(event) {
  event.preventDefault();

  const toolId    = document.getElementById('requestToolId').value;
  const borrower  = document.getElementById('borrowerName').value.trim();
  const startDate = document.getElementById('startDate').value;
  const endDate   = document.getElementById('endDate').value;
  const errorEl   = document.getElementById('dateError');

  errorEl.textContent = '';

  // ── Validation 1: end date must be after start date
  if (endDate <= startDate) {
    errorEl.textContent = '⚠ End date must be after start date.';
    return;
  }

  // ── Validation 2: check for overlapping approved requests for this tool
  const requests = getRequests();
  const overlap = requests.some(req =>
    req.toolId === toolId &&
    (req.status === 'Pending' || req.status === 'Approved') &&
    !(endDate < req.startDate || startDate > req.endDate) // date ranges overlap
  );

  if (overlap) {
    errorEl.textContent = '⚠ This tool is already booked for the selected dates. Please choose different dates.';
    return;
  }

  // ── Create the request
  const newReq = {
    id:           uid(),
    toolId,
    borrowerName: borrower,
    startDate,
    endDate,
    status:       'Pending',       // 'Pending' | 'Approved' | 'Rejected' | 'Returned'
    requestedAt:  new Date().toLocaleDateString(),
  };

  requests.push(newReq);
  saveRequests(requests);

  closeRequestModal();
  showToast(`📤 Request sent! Waiting for owner approval.`);
  renderBrowse();
  renderBorrowerHistory();
}


/* ──────────────────────────────────────
   9. BORROWER — MY BORROW HISTORY
────────────────────────────────────── */

/** Render the borrower's request history with a Return button for approved items. */
function renderBorrowerHistory() {
  const requests = getRequests();
  const tools    = getTools();
  const container = document.getElementById('borrowerHistory');

  if (requests.length === 0) {
    container.innerHTML = emptyState('📦', 'You have not requested any tools yet.');
    return;
  }

  // Sort by requestedAt descending (most recent first)
  const sorted = [...requests].sort((a, b) =>
    new Date(b.requestedAt) - new Date(a.requestedAt)
  );

  container.innerHTML = sorted.map(req => {
    const tool = tools.find(t => t.id === req.toolId);
    const toolName = tool ? tool.name : '(deleted tool)';

    // Show "Mark as Returned" only for Approved requests
    const returnBtn = req.status === 'Approved'
      ? `<button class="btn btn-return" onclick="markReturned('${req.id}')">↩ Mark as Returned</button>`
      : '';

    return `
      <div class="request-card">
        <div class="request-info">
          <h4>${escHtml(toolName)}</h4>
          <div class="request-meta">
            <span>👤 ${escHtml(req.borrowerName)}</span>
            <span>📅 ${req.startDate} → ${req.endDate}</span>
            <span>🕒 Requested: ${req.requestedAt}</span>
          </div>
        </div>
        <div class="request-actions">
          <span class="status-badge status-${req.status.toLowerCase()}">${req.status}</span>
          ${returnBtn}
        </div>
      </div>
    `;
  }).join('');
}

/**
 * Mark a borrow request as Returned.
 * Also resets the tool's status back to 'Available'.
 * @param {string} reqId - request id
 */
function markReturned(reqId) {
  const requests = getRequests();
  const tools    = getTools();

  const req = requests.find(r => r.id === reqId);
  if (!req) return;

  req.status = 'Returned';

  // Find any remaining active (Approved) requests for same tool
  const stillBorrowed = requests.some(r =>
    r.id !== reqId &&
    r.toolId === req.toolId &&
    r.status === 'Approved'
  );

  // Mark tool Available again if no other active borrow
  if (!stillBorrowed) {
    const tool = tools.find(t => t.id === req.toolId);
    if (tool) tool.status = 'Available';
    saveTools(tools);
  }

  saveRequests(requests);
  showToast('↩ Tool marked as returned. Thank you!');
  renderBorrowerHistory();
  renderBrowse();
}


/* ──────────────────────────────────────
   10. UI UTILITIES
────────────────────────────────────── */

/**
 * Display a temporary toast notification.
 * @param {string} message
 */
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3200);
}

/**
 * Generate an empty-state HTML block.
 * @param {string} icon  - emoji
 * @param {string} msg   - message text
 * @returns {string} HTML string
 */
function emptyState(icon, msg) {
  return `
    <div class="empty-state">
      <div class="empty-icon">${icon}</div>
      <p>${msg}</p>
    </div>
  `;
}

/**
 * Escape HTML special characters to prevent XSS.
 * @param {string} str
 * @returns {string}
 */
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}


/* ──────────────────────────────────────
   11. SEED DEMO DATA
   Adds sample tools on first visit so
   the app doesn't look empty.
────────────────────────────────────── */

function seedDemoData() {
  if (getTools().length > 0) return; // already has data

  const demoTools = [
    {
      id: uid(),
      name: 'Cordless Drill',
      category: 'Power Tools',
      condition: 'Excellent',
      desc: 'Bosch 18V cordless drill with two batteries and a charger. Great for home projects.',
      status: 'Available',
      createdAt: new Date().toLocaleDateString(),
    },
    {
      id: uid(),
      name: 'Extension Ladder',
      category: 'Ladders & Scaffolding',
      condition: 'Good',
      desc: 'Aluminium 6-metre extension ladder. Lightweight and easy to carry.',
      status: 'Available',
      createdAt: new Date().toLocaleDateString(),
    },
    {
      id: uid(),
      name: 'Lawn Mower',
      category: 'Garden Tools',
      condition: 'Good',
      desc: 'Electric lawn mower, 1400W. Comes with the power cable (30m). Suitable for medium gardens.',
      status: 'Available',
      createdAt: new Date().toLocaleDateString(),
    },
  ];

  saveTools(demoTools);
}


/* ──────────────────────────────────────
   12. INITIALISE ON PAGE LOAD
────────────────────────────────────── */

document.addEventListener('DOMContentLoaded', () => {
  // Check if a session already exists (user didn't logout previously)
  const session = getSession();

  if (session) {
    // Resume session — skip login page
    transitionToApp(session.role, session.displayName);
  } else {
    // No session — show login page, keep app hidden
    showLoginPage();
  }
});