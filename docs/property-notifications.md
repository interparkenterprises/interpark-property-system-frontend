# Property notifications

## Local demonstration

On the local `baru` checkout, start the frontend with:

```sh
NEXT_PUBLIC_PROPERTY_NOTIFICATIONS_DEMO=1 npm run dev
```

The command enables fixture notifications for the development server. Restart without the flag to disable the header bell. A production build keeps the application-level demo disabled. The shared examples under `/components` are available independently of the flag.

Administrators can open an existing QA property and use the bell in its header. Managers can see demo notifications only if the loaded property record identifies them as the assigned manager. To demonstrate a property with an empty history, set `NEXT_PUBLIC_PROPERTY_NOTIFICATIONS_DEMO_EMPTY_PROPERTIES` to a comma-separated list of local QA property IDs before starting the frontend.

The existing frontend has active property assignments and role-level permission codes. It lacks reliable property-specific document grants for this feature. For an existing managed QA account, the optional development setting below supplies a fixture grant. Use synthetic QA identifiers in public build-time settings. The account must still have an active view assignment for the property, `VIEW_TENANTS`, and the applicable existing document view permission. An omitted or invalid fixture grant produces no notification access.

```dotenv
NEXT_PUBLIC_PROPERTY_NOTIFICATIONS_DEMO_GRANTS='[{"userId":"qa-rent-officer","propertyId":"qa-property","permissions":["VIEW_INVOICES"]}]'
```

A utility-only scenario uses `VIEW_BILL_INVOICES`. Viewing underlying bills, creating invoices and downloading invoices do not grant eligibility. No changes to roles or property assignments are required to inspect the catalogue.

## Frontend behavior

- The property, unit and tenant routes publish the property from the record they already loaded. The shared context matches that registration to the current pathname and requires the requested record ID and related property ID to agree. Unresolved or unsupported routes display no bell. Switching properties also closes the previous popover and preview.
- The mock source returns rent, water and electricity invoice events. Rent frequency uses the existing monthly, quarterly and annual payment policies. Fixture tenants, units and documents use synthetic references. The header and panel count only the current property’s supported, eligible events. The zero-unread bell still opens the inbox when the user has an eligible category.
- Read state is stored in memory under the authenticated user ID and notification ID. A change to one property or user does not change the other user or property’s read state. Navigation within the authenticated shell preserves it. A full reload resets the demonstration session.
- View opens an isolated, labelled demo document in the standard dialog. The fixture has no saved invoice or tenant association, so View uses the existing property context and shows the intended document section inside the dialog. It makes no invoice request and has no payment, download, dispatch or approval controls. The event is marked read after the preview mounts. If validation fails, the notification remains in its original read state and the UI reports the failure.

## Future backend contract proposal

A future notification adapter can consume an event feed for one authenticated user and one saved property. An event carries a stable ID, a supported event type, its saved property, tenant and unit IDs and display labels, a document ID and reference, billing-period start and end, an optional rent frequency, and creation time. User-specific read time belongs to a separate record or response projection. The server should provide an authorized unread count and cursor support. The frontend maps supported event types to trusted invoice destinations and view permissions.

Backend responsibilities for a later phase:

- Create an event only after the corresponding invoice has been saved. Use a durable uniqueness key for the event type and invoice so retries do not duplicate notifications.
- Resolve authorized recipients and enforce saved property assignment, tenant access and document viewing on every list, count, preview and read mutation. The frontend filtering is a presentation safeguard.
- Persist read state per authenticated user. Support authorized single-item read and unread changes and a property-scoped mark-all operation that respects document eligibility.
- Return ordered history with stable cursor pagination and counts. Define visibility for reassigned properties, deleted documents and revoked permissions.
- Coordinate event publication with scheduled monthly, quarterly and annual invoice creation. Decide how the existing invoice preview will authorize saved document reads independently of download and payment actions.

This is a proposed data contract. No notification endpoint, scheduler, delivery service or backend storage is implemented.

## Implementation and review

Baseline `bc04ad84579844e3045c943abcfb859c91600a75` on local `baru`.

| Area | Files |
| --- | --- |
| Data contract, scope rules and fixtures | `src/lib/notifications/model.ts`, `src/lib/notifications/mock.ts` |
| Active property and personal read state | `src/components/notifications/ActivePropertyContext.tsx`, `src/components/notifications/PropertyNotificationBell.tsx` |
| Inbox, item, bell and fixture preview | `src/components/notifications/NotificationInbox.tsx` |
| Header, catalogue and examples | `src/components/layout/AppHeader.tsx`, `src/components/layout/AppShell.tsx`, `src/app/(dashboard)/components/page.tsx`, `src/components/notifications/NotificationShowcase.tsx` |
| Existing property record publishers | `src/app/(dashboard)/properties/[id]/page.tsx`, `src/components/properties/financial/PropertyFinancialWorkspace.tsx`, `src/app/(dashboard)/properties/[id]/unit-details/page.tsx` |
| Existing tenant record publishers | `src/app/(dashboard)/properties/[id]/tenant-details/page.tsx`, `src/app/(dashboard)/properties/[id]/tenant-details/bills/page.tsx`, `src/components/tenant/TenantFinancialPage.tsx` |

The inbox reuses the Button, Badge, Popover, Tabs, Tooltip, Separator, Skeleton, EmptyState, DetailList and Dialog implementations. The list uses native vertical scrolling inside the tabs. No independent UI primitive or library was added.

### Verification

| Check | Evidence |
| --- | --- |
| Header placement and scope | Chrome verified the super-admin session on two demo properties. The bell followed the property through Financial Details, individual unit, Tenant Details, Invoices and Bill Invoices. Dashboard, property listing, global analytics and User Settings showed no bell. |
| Personal read state and preview | Chrome verified opening without marking read, individual read and unread, mark all, Unread and All filters, zero unread, rent and water previews, read on successful preview, Escape dismissal and focus restoration to the bell. Returning to the first property preserved its unread count. |
| Permission and route isolation | Eight isolated fixture checks covered admin, assigned and unassigned manager, rent-only, utility-only, absent or expired property access, missing document grants, tenant view access and separate read state. They also checked rejection of stale route records, incomplete relationships and invalid preview references. No real accounts were changed. |
| Responsive and interactive states | Chrome verified the desktop light and dark theme, constrained scrolling at 768 px and 390 px, long labels, and the empty, loading and error states. |
| Existing workflows | Verified navigation, theme switching, existing invoice and WhatsApp controls, PDF catalogue preview, and available Excel export controls. Download completion and real sends were outside verified Chrome results. No WhatsApp send or financial mutation was performed. |
| Changed-file lint | No new findings. My Bills has eight existing errors and six warnings. Property Financial Workspace has five existing warnings. The same counts were reproduced with only the notification lines removed. |
| TypeScript and production build | TypeScript and the standard Turbopack production build passed. The Turbopack build required the sandbox-approved loopback port. A Webpack build also completed and reported a standalone trace-copy warning. |
