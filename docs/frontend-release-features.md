# Frontend release controls

The public build-time configuration lives in `src/lib/releaseFeatures.ts`. Each flag defaults to disabled. The exact string `true` enables the flag. An unset, empty or other value leaves it disabled. This applies in development, Preview and Production.

| Feature | Environment variable | Default |
|---|---|---|
| Landlord portal | `NEXT_PUBLIC_RELEASE_LANDLORD_PORTAL` | Disabled |
| Tenant portal | `NEXT_PUBLIC_RELEASE_TENANT_PORTAL` | Disabled |
| Service Provider portal | `NEXT_PUBLIC_RELEASE_SERVICE_PROVIDER_PORTAL` | Disabled |
| Staff property notifications | `NEXT_PUBLIC_RELEASE_PROPERTY_NOTIFICATIONS` | Disabled |
| Commercial Head Terms wizard | `NEXT_PUBLIC_RELEASE_COMMERCIAL_HEAD_TERMS` | Disabled |
| Residential Tenancy Agreement wizard | `NEXT_PUBLIC_RELEASE_RESIDENTIAL_TENANCY_AGREEMENT` | Disabled |

For isolated testing, set the required flag to `true` and restart the development server or rebuild the app. For example, run `NEXT_PUBLIC_RELEASE_TENANT_PORTAL=true npm run dev` against an isolated API. The staff notification prototype also requires its existing `NEXT_PUBLIC_PROPERTY_NOTIFICATIONS_DEMO=1` switch to load mock data. See [Property notifications](property-notifications.md) for prototype configuration.

Portal routes have server layout gates. When a portal is disabled, its layout, navigation and pages are outside the rendered tree. Authentication refuses disabled portal identities and distinguishes portal sessions from staff sessions. The linked landlord and tenant account sections follow their portal flags. Existing invitation URLs contain a user ID and token, without a portal discriminator that can be verified before mutation. The shared invitation route and invite/resend controls therefore require all three portal flags. A future single-portal invitation rollout needs a trustworthy pre-acceptance portal lookup or equivalent server contract.

The existing commercial and residential Generate PDF and Download actions remain available. Each opt-in exposes only the matching draft wizard. Legal sign-off remains a prerequisite to production activation.

On Vercel, leave all six flags unset or set to `false` for the intended release in both Production and its acceptance Preview. Keep the existing supported API URL for the destination environment. A flag change requires a new build and deployment because `NEXT_PUBLIC_*` is compiled into client code. Enable a feature first in an isolated configuration, review functionality and authorization with the responsible team, then obtain explicit activation approval. These controls gate the frontend. The backend must enforce its own account, invitation, property and document authorization.

For frontend rollback, redeploy the previously approved build with the same production environment configuration. Verify standard staff login, offer downloads and the disabled route responses after rollback.
