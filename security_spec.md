# MSK Malligai Kadai — Firestore Security Spec

## 1. Data Invariants
1. **Owner Isolation**: Every `stores/{storeId}`, `products/{productId}`, `bills/{billId}`, and `bills/{billId}/items/{itemId}` document belongs strictly to a single verified `ownerId == request.auth.uid`. For `stores/{storeId}`, `storeId` must equal `request.auth.uid`.
2. **PII Isolation**: Customer phone numbers on `bills/{billId}` and store phone/address on `stores/{storeId}` are readable only by their owning UID (`existing().ownerId == request.auth.uid`). No blanket signed-in reads exist anywhere.
3. **Immutable Audit Fields**: `ownerId` and `createdAt` can never change after creation, and timestamps must match `request.time`.
4. **No Negative Stock / Prices**: `price >= 0`, `stock >= 0`, `lowStockLimit >= 0`, `quantity > 0`, `total >= 0`, `discount <= subtotal`.
5. **Relational Sync (Master Gate)**: `bills/{billId}/items/{itemId}` creation requires `getAfter(/databases/$(database)/documents/bills/$(billId)).data.ownerId == request.auth.uid`. Line items are immutable once created.
6. **Terminal State Locking**: A `bill` starts at `status: "completed"`. It may transition once to `status: "voided"` (owner only). Once `voided`, no further updates or deletes are permitted.
7. **Strict Schema Enforcement**: Every `create` verifies `keys().hasAll(...)` and `keys().hasOnly(...)`; every `update` uses `affectedKeys().hasOnly(...)` inside named action branches wrapped by `isValid[Entity](incoming())`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-tenant Product Create**: Authenticated user A submits `products/p1` with `ownerId: "userB"`.
2. **Shadow Field Injection on Product**: Authenticated user A submits `products/p1` with valid fields plus `"isFeatured": true`.
3. **Negative Stock Deduction**: Authenticated user A updates `products/p1` setting `stock: -5`.
4. **ID Poisoning**: Authenticated user A writes to `products/` with a document ID of length 200 containing spaces or `$`.
5. **Unverified Email Write**: User with `email_verified: false` attempts to create a product or bill.
6. **Client Timestamp Spoofing**: User creates `products/p1` with `createdAt: Timestamp(2020-01-01)`.
7. **Owner Reassignment Update**: User updates `products/p1` changing `ownerId` to another UID.
8. **Cross-tenant Bill Read/List**: User A runs `list` query on `bills` without scoping `where('ownerId', '==', userA.uid)`.
9. **Bill Total Tampering**: User creates `bills/b1` with `subtotal: 100`, `discount: 150`, `total: -50`.
10. **Voided Bill Resurrection**: User attempts to update a `bills/b1` whose existing status is `"voided"` back to `"completed"`.
11. **Orphaned Bill Item**: User creates `bills/nonexistent/items/i1` with no matching parent bill created in the same transaction.
12. **Bill Item Modification / Deletion**: User attempts to `update` or `delete` `bills/b1/items/i1` after creation.
