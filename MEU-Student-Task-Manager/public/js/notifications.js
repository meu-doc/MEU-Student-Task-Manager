// =============================================================
// notifications.js - Notifications page (Student)
// -------------------------------------------------------------
// GET   /api/notifications            list (the server also creates
//                                      due-soon and overdue alerts here)
// PATCH /api/notifications/:id/read   mark one as read
// PATCH /api/notifications/read-all   mark all as read
// =============================================================

function renderNotifications(notifications) {
  const list = document.getElementById('notifications-list');

  if (notifications.length === 0) {
    list.innerHTML = '<li class="empty-state">You have no notifications.</li>';
    return;
  }

  list.innerHTML = notifications.map(function (n) {
    // Unread items get a teal dot, a blue background and a "Mark as read" button
    const action = n.isRead
      ? '<span class="text-label-md text-muted shrink-0">Read</span>'
      : '<button type="button" class="btn btn-outline btn-small mark-read-btn" data-mark-read="' + n.id + '">Mark as read</button>';

    return '<li class="notification-item' + (n.isRead ? '' : ' unread') + '">' +
      '<div class="notification-body">' +
      '  <span class="notification-dot" aria-label="' + (n.isRead ? 'Read' : 'Unread') + '"></span>' +
      '  <div class="flex-col">' +
      '    <p class="notification-message">' + escapeHtml(n.message) + '</p>' +
      '    <span class="text-body-sm text-muted tabular">' + formatDateTime(n.createdAt) + '</span>' +
      '  </div>' +
      '</div>' + action +
      '</li>';
  }).join('');
}

async function loadNotifications() {
  try {
    const result = await apiRequest('GET', '/api/notifications');
    renderNotifications(result.notifications);
    refreshUnreadDot(); // update the bell in the header
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function markOneAsRead(notificationId) {
  try {
    await apiRequest('PATCH', '/api/notifications/' + notificationId + '/read');
    loadNotifications();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function markAllAsRead() {
  try {
    const result = await apiRequest('PATCH', '/api/notifications/read-all');
    showToast(result.message, 'success');
    loadNotifications();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function startNotificationsPage() {
  // The Stitch design highlights no menu item on this page
  await initPage(['Student'], null);

  document.getElementById('mark-all-read-btn').addEventListener('click', markAllAsRead);
  document.getElementById('notifications-list').addEventListener('click', function (event) {
    const button = event.target.closest('[data-mark-read]');
    if (button) {
      markOneAsRead(Number(button.dataset.markRead));
    }
  });

  loadNotifications();
}

startNotificationsPage();
