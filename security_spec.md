# Security Specification — Amaru Fashion Store

## 1. Data Invariants
- Users can only read/write their own `/users/{userId}`, `/users/{userId}/private/info`, and `/users/{userId}/wishlist/{productId}` documents. Non-admins cannot self-assign `role: 'admin'`.
- Admin privileges require `request.auth.token.email_verified == true` AND `request.auth.token.email.lower() == 'bogosimotlhake@gmail.com'`. No other account or client-side record grants admin privileges.
- PII (`email`, `phone`, `address`, `postalCode`) is isolated under `/users/{userId}/private/info`.
- Leads in `/leads/{leadId}` can only be read/listed by admins or the authenticated user who created them (`createdBy == request.auth.uid`). Non-admins creating a lead are forced to `status: 'New'`. Only admins can update or delete leads.
- Catalog `/products/{productId}` and journal `/posts/{postId}` are publicly readable, and writable strictly by verified admins.
- Orders in `/orders/{orderId}` can only be read/listed by the owning user or an admin. Creation forces `status: 'Pending'` and `userId == request.auth.uid`. Only admins can update order status or delete orders.
- Live chat threads `/chats/{chatId}` require `chatId == userId` for customers; messages in `/chats/{chatId}/messages/{messageId}` use the Master Gate (`get(/databases/$(database)/documents/chats/$(chatId))`) to guarantee the parent thread exists and belongs to the customer (or sender is admin).
- All timestamps (`createdAt`, `updatedAt`) on writes must equal `request.time`.
- All document IDs are validated with `isValidId(id)`.

## 2. The Dirty Dozen Adversarial Payloads
1. **Privilege Escalation**: Customer attempts `POST /users/{uid}` with `role: "admin"` -> `PERMISSION_DENIED`.
2. **Email Spoofing**: Unverified token (`email_verified: false`) claims `email: "bogosimotlhake@gmail.com"` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection**: Create lead with extra field `isVipBypass: true` -> `PERMISSION_DENIED`.
4. **PII Leak**: Customer A attempts `GET /users/{customerB}/private/info` -> `PERMISSION_DENIED`.
5. **Query Scraping**: Customer A attempts `LIST /leads` without scoping to `createdBy == uid` -> `PERMISSION_DENIED`.
6. **Status Shortcutting**: Non-admin submits lead with `status: "Converted"` -> `PERMISSION_DENIED`.
7. **Order Spoofing**: Customer submits order with `userId: "otherUser"` or `status: "Delivered"` -> `PERMISSION_DENIED`.
8. **Orphaned Chat Message**: Attacker writes `/chats/nonexistent/messages/m1` -> `PERMISSION_DENIED`.
9. **Chat Impersonation**: Customer writes chat message with `senderRole: "admin"` -> `PERMISSION_DENIED`.
10. **ID Poisoning**: Attacker writes `/leads/../../../bad$id!` or 500-char doc ID -> `PERMISSION_DENIED`.
11. **Value Poisoning**: Admin updates lead `email` to non-string or 1MB string -> `PERMISSION_DENIED`.
12. **Temporal Forgery**: Client creates record with `createdAt: 1999-01-01T00:00:00Z` instead of `request.time` -> `PERMISSION_DENIED`.

## 3. Verification Note
Rules are verified with `@firebase/eslint-plugin-security-rules`, manually red-teamed against all 12 payloads, and deployed via the `DeployRules` RPC.
