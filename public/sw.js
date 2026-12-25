// Opens the reminders screen when a notification is tapped.
self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(windows =>
      windows.length ? windows[0].focus().then(w => w.navigate('/reminders')) : self.clients.openWindow('/reminders'),
    ),
  )
})
